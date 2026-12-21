import { publicAsset } from '../publicAsset'
import { useEffect, useState, type RefObject } from 'react'
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { UPPER_BODY_TRACKING_SETTINGS } from './poseSettings'

const MODEL_PATH = publicAsset('/models/pose_landmarker_lite.task')
const VISION_WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
const PREVIEW_ASPECT_RATIO = 16 / 9
export type PreviewPoint = { x: number; y: number }
export type RaisedHand = PreviewPoint & { side: 'left' | 'right'; angle: number; palmRadius: number }

export type UpperBodyMetrics = {
  leftShoulder: PreviewPoint
  rightShoulder: PreviewPoint
  leftWaist: PreviewPoint
  rightWaist: PreviewPoint
  centerX: number
  centerY: number
  shoulderWidth: number
  torsoLength: number
  rotation: number
}

export type PoseTrackingStatus = 'idle' | 'loading' | 'searching' | 'tracking' | 'error'

export type PoseTrackingState = {
  hand?: RaisedHand | null
  status: PoseTrackingStatus
  message: string
  pose: UpperBodyMetrics | null
  engine: 'GPU' | 'CPU' | null
}

const IDLE_STATE: PoseTrackingState = {
  status: 'idle',
  message: '카메라를 켜면 상체 위치를 찾을게요.',
  pose: null,
  engine: null,
}

function smoothValue(previous: number, next: number) {
  return previous + (next - previous) * UPPER_BODY_TRACKING_SETTINGS.smoothingAlpha
}

function smoothPoint(previous: PreviewPoint, next: PreviewPoint): PreviewPoint {
  return {
    x: smoothValue(previous.x, next.x),
    y: smoothValue(previous.y, next.y),
  }
}

function smoothPose(previous: UpperBodyMetrics | null, next: UpperBodyMetrics): UpperBodyMetrics {
  if (!previous) {
    return next
  }

  return {
    leftShoulder: smoothPoint(previous.leftShoulder, next.leftShoulder),
    rightShoulder: smoothPoint(previous.rightShoulder, next.rightShoulder),
    leftWaist: smoothPoint(previous.leftWaist, next.leftWaist),
    rightWaist: smoothPoint(previous.rightWaist, next.rightWaist),
    centerX: smoothValue(previous.centerX, next.centerX),
    centerY: smoothValue(previous.centerY, next.centerY),
    shoulderWidth: smoothValue(previous.shoulderWidth, next.shoulderWidth),
    torsoLength: smoothValue(previous.torsoLength, next.torsoLength),
    rotation: smoothValue(previous.rotation, next.rotation),
  }
}

function mapPointToPreview(
  point: PreviewPoint,
  videoWidth: number,
  videoHeight: number,
): PreviewPoint {
  const videoAspectRatio = videoWidth / videoHeight
  let contentScaleX = 1
  let contentScaleY = 1
  let offsetX = 0
  let offsetY = 0

  if (videoAspectRatio > PREVIEW_ASPECT_RATIO) {
    contentScaleY = PREVIEW_ASPECT_RATIO / videoAspectRatio
    offsetY = (1 - contentScaleY) / 2
  } else if (videoAspectRatio < PREVIEW_ASPECT_RATIO) {
    contentScaleX = videoAspectRatio / PREVIEW_ASPECT_RATIO
    offsetX = (1 - contentScaleX) / 2
  }

  // 좌우 반전된 카메라 미리보기와 영상의 contain 여백을 좌표에 반영합니다.
  return {
    x: 1 - (offsetX + point.x * contentScaleX),
    y: offsetY + point.y * contentScaleY,
  }
}

function getRaisedHand(
  landmarks: Array<PreviewPoint & { visibility: number }>,
  side: RaisedHand['side'], videoWidth: number, videoHeight: number,
  pose: UpperBodyMetrics, wasRaised: boolean,
): RaisedHand | null {
  const offset = side === 'left' ? 0 : 1
  const raw = [landmarks[15 + offset], landmarks[19 + offset], landmarks[17 + offset]]
  if (raw.some(p => !p || p.visibility < 0.45)) return null
  const [wrist, index, pinky] = raw.map(p => mapPointToPreview(p, videoWidth, videoHeight))
  const shoulder = side === 'left' ? pose.leftShoulder : pose.rightShoulder
  // 내릴 때에는 약간 낮은 경계선을 써서 어깨 높이에서 깜빡이지 않게 합니다.
  const margin = wasRaised ? pose.shoulderWidth * PREVIEW_ASPECT_RATIO * 0.18 : 0
  if (wrist.y > shoulder.y + margin) return null
  const dx = (index.x + pinky.x) / 2 - wrist.x
  const dy = ((index.y + pinky.y) / 2 - wrist.y) / PREVIEW_ASPECT_RATIO
  const length = Math.hypot(dx, dy)
  if (length < 0.004) return null
  return {
    side, x: wrist.x + dx * 0.65, y: wrist.y + dy * PREVIEW_ASPECT_RATIO * 0.65,
    angle: Math.atan2(dx, -dy),
    palmRadius: Math.min(length * 0.46, pose.shoulderWidth * 0.09),
  }
}

function getUpperBodyMetrics(
  landmarks: Array<{ x: number; y: number; visibility: number }>,
  videoWidth: number,
  videoHeight: number,
): UpperBodyMetrics | null {
  // MediaPipe Pose Landmarker: 11/12는 왼쪽·오른쪽 어깨입니다.
  const leftShoulder = landmarks[11]
  const rightShoulder = landmarks[12]

  if (
    !leftShoulder ||
    !rightShoulder ||
    leftShoulder.visibility < UPPER_BODY_TRACKING_SETTINGS.minShoulderVisibility ||
    rightShoulder.visibility < UPPER_BODY_TRACKING_SETTINGS.minShoulderVisibility
  ) {
    return null
  }

  const previewLeftShoulder = mapPointToPreview(leftShoulder, videoWidth, videoHeight)
  const previewRightShoulder = mapPointToPreview(rightShoulder, videoWidth, videoHeight)
  const shoulderCenter = {
    x: (previewLeftShoulder.x + previewRightShoulder.x) / 2,
    y: (previewLeftShoulder.y + previewRightShoulder.y) / 2,
  }

  // 거리 계산을 16:9 미리보기 픽셀 비율에 맞춰 정규화합니다.
  const shoulderDeltaX = previewRightShoulder.x - previewLeftShoulder.x
  const shoulderDeltaY = (previewRightShoulder.y - previewLeftShoulder.y) / PREVIEW_ASPECT_RATIO
  const shoulderWidth = Math.hypot(shoulderDeltaX, shoulderDeltaY)
  if (shoulderWidth < 0.04) {
    return null
  }

  const shoulderAxisX = shoulderDeltaX / shoulderWidth
  const shoulderAxisY = shoulderDeltaY / shoulderWidth
  // 허리 위 구도에서는 엉덩이가 화면 밖일 수 있어 어깨 아래에 허리선을 비례 추정합니다.
  const downAxisX = -shoulderAxisY
  const downAxisY = shoulderAxisX
  const torsoLengthInPreviewWidth =
    shoulderWidth * UPPER_BODY_TRACKING_SETTINGS.torsoHeightToShoulderWidth
  const waistCenter = {
    x: shoulderCenter.x + downAxisX * torsoLengthInPreviewWidth,
    y: shoulderCenter.y + downAxisY * torsoLengthInPreviewWidth * PREVIEW_ASPECT_RATIO,
  }
  const waistHalfWidth =
    (shoulderWidth * UPPER_BODY_TRACKING_SETTINGS.waistWidthToShoulderWidth) / 2
  const leftWaist = {
    x: waistCenter.x - shoulderAxisX * waistHalfWidth,
    y: waistCenter.y - shoulderAxisY * waistHalfWidth * PREVIEW_ASPECT_RATIO,
  }
  const rightWaist = {
    x: waistCenter.x + shoulderAxisX * waistHalfWidth,
    y: waistCenter.y + shoulderAxisY * waistHalfWidth * PREVIEW_ASPECT_RATIO,
  }

  const shoulderAngle = Math.atan2(shoulderDeltaY, shoulderDeltaX) * (180 / Math.PI)
  // 어깨 선을 -90°~90°로 정규화해 거울 화면에서도 기울기 방향을 안정화합니다.
  const rotation = shoulderAngle > 90 ? shoulderAngle - 180 : shoulderAngle < -90 ? shoulderAngle + 180 : shoulderAngle

  return {
    leftShoulder: previewLeftShoulder,
    rightShoulder: previewRightShoulder,
    leftWaist,
    rightWaist,
    centerX: (shoulderCenter.x + waistCenter.x) / 2,
    centerY: (shoulderCenter.y + waistCenter.y) / 2,
    shoulderWidth,
    torsoLength: torsoLengthInPreviewWidth * PREVIEW_ASPECT_RATIO,
    rotation,
  }
}

export function usePoseLandmarker(videoRef: RefObject<HTMLVideoElement | null>, enabled: boolean) {
  const [state, setState] = useState<PoseTrackingState>(IDLE_STATE)

  useEffect(() => {
    if (!enabled) {
      setState(IDLE_STATE)
      return
    }

    let cancelled = false
    let animationFrameId = 0
    let landmarker: PoseLandmarker | null = null
    let lastVideoTime = -1
    let lastInferenceTime = 0
    let lastValidPoseTime = 0
    let smoothedPose: UpperBodyMetrics | null = null
    let hand: RaisedHand | null = null
    let handSeenAt = 0
    let engine: 'GPU' | 'CPU' = 'GPU'

    setState({
      status: 'loading',
      message: '상체 추적 모델을 불러오고 있어요.',
      pose: null,
      engine: null,
    })

    function processFrame() {
      if (cancelled) {
        return
      }

      const video = videoRef.current
      const now = performance.now()
      if (
        landmarker &&
        video &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.currentTime !== lastVideoTime &&
        now - lastInferenceTime >= UPPER_BODY_TRACKING_SETTINGS.minInferenceIntervalMs
      ) {
        lastVideoTime = video.currentTime
        lastInferenceTime = now

        try {
          const result = landmarker.detectForVideo(video, now)
          const landmarks = result.landmarks[0]
          const nextPose = landmarks
            ? getUpperBodyMetrics(landmarks, video.videoWidth, video.videoHeight)
            : null

          if (nextPose) {
            smoothedPose = smoothPose(smoothedPose, nextPose)
            const firstSide = hand?.side ?? 'right'
            let nextHand = getRaisedHand(landmarks, firstSide, video.videoWidth, video.videoHeight, nextPose, Boolean(hand))
            if (!nextHand && (!hand || now - handSeenAt > 220)) {
              nextHand = getRaisedHand(landmarks, firstSide === 'left' ? 'right' : 'left', video.videoWidth, video.videoHeight, nextPose, false)
            }
            if (nextHand) {
              handSeenAt = now
              if (hand && hand.side === nextHand.side) {
                const delta = nextHand.angle - hand.angle
                nextHand.angle = hand.angle + Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.65
                nextHand.x = hand.x + (nextHand.x - hand.x) * 0.7
                nextHand.y = hand.y + (nextHand.y - hand.y) * 0.7
              }
              hand = nextHand
            } else if (now - handSeenAt > 220) {
              hand = null
            }
            lastValidPoseTime = now
            setState({
              status: 'tracking',
              message: engine === 'CPU' ? '상체를 따라가고 있어요. 호환 모드로 실행 중이에요.' : '상체를 따라가고 있어요.',
              pose: smoothedPose,
              hand,
              engine,
            })
          } else if (smoothedPose && now - lastValidPoseTime > UPPER_BODY_TRACKING_SETTINGS.poseLossGraceMs) {
            smoothedPose = null
            hand = null
            setState({
              status: 'searching',
              message: '양쪽 어깨가 화면에 들어오도록 서 주세요.',
              pose: null,
              engine,
            })
          }
        } catch {
          cancelled = true
          landmarker.close()
          landmarker = null
          setState({
            status: 'error',
            message: '상체 추적 중 문제가 생겼어요. 카메라를 껐다가 다시 켜 주세요.',
            pose: null,
            engine: null,
          })
          return
        }
      }

      animationFrameId = requestAnimationFrame(processFrame)
    }

    async function startTracking() {
      try {
        const vision = await FilesetResolver.forVisionTasks(VISION_WASM_PATH)
        try {
          landmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numPoses: 1,
            minPoseDetectionConfidence: 0.3,
            minPosePresenceConfidence: 0.3,
            minTrackingConfidence: 0.3,
          })
        } catch {
          engine = 'CPU'
          landmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numPoses: 1,
            minPoseDetectionConfidence: 0.3,
            minPosePresenceConfidence: 0.3,
            minTrackingConfidence: 0.3,
          })
        }

        if (cancelled) {
          landmarker.close()
          landmarker = null
          return
        }

        setState({
          status: 'searching',
          message: '양쪽 어깨가 화면에 들어오도록 서 주세요.',
          pose: null,
          engine,
        })
        animationFrameId = requestAnimationFrame(processFrame)
      } catch {
        if (!cancelled) {
          setState({
            status: 'error',
            message: '상체 추적 모델을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.',
            pose: null,
            engine: null,
          })
        }
      }
    }

    void startTracking()

    return () => {
      cancelled = true
      cancelAnimationFrame(animationFrameId)
      landmarker?.close()
      landmarker = null
    }
  }, [enabled, videoRef])

  return state
}
