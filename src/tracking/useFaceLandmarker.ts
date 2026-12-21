import { publicAsset } from '../publicAsset'
import { useEffect, useState, type RefObject } from 'react'
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'

const MODEL_PATH = publicAsset('/models/face_landmarker.task')
const VISION_WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
const PREVIEW_ASPECT_RATIO = 16 / 9

// 값이 작을수록 더 부드럽고, 값이 클수록 움직임에 더 빠르게 반응합니다.
const SMOOTHING_ALPHA = 0.32
// 추론은 최대 초당 20회로 제한해 일반 노트북에서도 화면 반응성을 유지합니다.
const MIN_INFERENCE_INTERVAL_MS = 50

export type FaceMetrics = {
  centerX: number
  centerY: number
  eyeCenterX: number
  eyeCenterY: number
  left: number
  top: number
  width: number
  height: number
  rotation: number
  mouthOpen: boolean
}

export type FaceTrackingStatus = 'idle' | 'loading' | 'searching' | 'tracking' | 'error'

export type FaceTrackingState = {
  status: FaceTrackingStatus
  message: string
  face: FaceMetrics | null
  engine: 'GPU' | 'CPU' | null
}

const IDLE_STATE: FaceTrackingState = {
  status: 'idle',
  message: '카메라를 켜면 얼굴 위치를 찾을게요.',
  face: null,
  engine: null,
}

function smoothValue(previous: number, next: number) {
  return previous + (next - previous) * SMOOTHING_ALPHA
}

function smoothFace(previous: FaceMetrics | null, next: FaceMetrics): FaceMetrics {
  if (!previous) {
    return next
  }

  return {
    centerX: smoothValue(previous.centerX, next.centerX),
    centerY: smoothValue(previous.centerY, next.centerY),
    eyeCenterX: smoothValue(previous.eyeCenterX, next.eyeCenterX),
    eyeCenterY: smoothValue(previous.eyeCenterY, next.eyeCenterY),
    left: smoothValue(previous.left, next.left),
    top: smoothValue(previous.top, next.top),
    width: smoothValue(previous.width, next.width),
    height: smoothValue(previous.height, next.height),
    rotation: smoothValue(previous.rotation, next.rotation),
    mouthOpen: next.mouthOpen,
  }
}

function getFaceMetrics(
  landmarks: Array<{ x: number; y: number }>,
  videoWidth: number,
  videoHeight: number,
  wasMouthOpen: boolean,
): FaceMetrics | null {
  if (landmarks.length === 0 || videoWidth === 0 || videoHeight === 0) {
    return null
  }

  let minX = 1
  let minY = 1
  let maxX = 0
  let maxY = 0

  for (const landmark of landmarks) {
    minX = Math.min(minX, landmark.x)
    minY = Math.min(minY, landmark.y)
    maxX = Math.max(maxX, landmark.x)
    maxY = Math.max(maxY, landmark.y)
  }

  const sourceWidth = maxX - minX
  const sourceHeight = maxY - minY
  const videoAspectRatio = videoWidth / videoHeight

  // 영상이 16:9 미리보기 안에 여백과 함께 들어갈 때 좌표에도 같은 여백을 반영합니다.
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

  const rawCenterX = (minX + maxX) / 2
  const rawCenterY = (minY + maxY) / 2
  // 눈 바깥·안쪽 모서리의 중간점을 가면의 눈 구멍 기준점으로 씁니다.
  const eyePoints = [33, 133, 362, 263]
    .map((index) => landmarks[index])
    .filter((point): point is { x: number; y: number } => Boolean(point))
  if (eyePoints.length !== 4) {
    return null
  }
  const rawEyeCenterX = eyePoints.reduce((sum, point) => sum + point.x, 0) / eyePoints.length
  const rawEyeCenterY = eyePoints.reduce((sum, point) => sum + point.y, 0) / eyePoints.length
  // 미리보기 영상은 거울 모드이므로 가로 좌표와 기울기 방향을 뒤집습니다.
  const centerX = 1 - (offsetX + rawCenterX * contentScaleX)
  const centerY = offsetY + rawCenterY * contentScaleY
  const eyeCenterX = 1 - (offsetX + rawEyeCenterX * contentScaleX)
  const eyeCenterY = offsetY + rawEyeCenterY * contentScaleY
  const width = sourceWidth * contentScaleX
  const height = sourceHeight * contentScaleY

  // 입술 사이 거리와 입 폭을 비교해 카메라 거리와 고개 기울기의 영향을 줄입니다.
  const [upperLip, lowerLip, leftLip, rightLip] = [13, 14, 61, 291].map((index) => landmarks[index])
  const lipGap = upperLip && lowerLip
    ? Math.hypot((upperLip.x - lowerLip.x) * videoWidth, (upperLip.y - lowerLip.y) * videoHeight)
    : 0
  const lipWidth = leftLip && rightLip
    ? Math.hypot((leftLip.x - rightLip.x) * videoWidth, (leftLip.y - rightLip.y) * videoHeight)
    : 0
  // 벌림과 다물기의 기준을 다르게 두어 경계에서 이미지가 깜빡이지 않게 합니다.
  const mouthOpen = lipWidth > 0 && lipGap / lipWidth > (wasMouthOpen ? 0.10 : 0.16)

  let rotation = 0
  const firstEye = landmarks[33]
  const secondEye = landmarks[263]
  if (firstEye && secondEye) {
    const eyeDeltaX = (secondEye.x - firstEye.x) * videoWidth
    const eyeDeltaY = (secondEye.y - firstEye.y) * videoHeight
    rotation = -Math.atan2(eyeDeltaY, eyeDeltaX) * (180 / Math.PI)
  }

  return {
    centerX,
    centerY,
    eyeCenterX,
    eyeCenterY,
    left: centerX - width / 2,
    top: centerY - height / 2,
    width,
    height,
    rotation,
    mouthOpen,
  }
}

export function useFaceLandmarker(videoRef: RefObject<HTMLVideoElement | null>, enabled: boolean) {
  const [state, setState] = useState<FaceTrackingState>(IDLE_STATE)

  useEffect(() => {
    if (!enabled) {
      setState(IDLE_STATE)
      return
    }

    let cancelled = false
    let animationFrameId = 0
    let landmarker: FaceLandmarker | null = null
    let lastVideoTime = -1
    let lastInferenceTime = 0
    let smoothedFace: FaceMetrics | null = null
    let engine: 'GPU' | 'CPU' = 'GPU'

    setState({
      status: 'loading',
      message: '얼굴 추적 모델을 불러오고 있어요.',
      face: null,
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
        now - lastInferenceTime >= MIN_INFERENCE_INTERVAL_MS
      ) {
        lastVideoTime = video.currentTime
        lastInferenceTime = now

        try {
          const result = landmarker.detectForVideo(video, now)
          const landmarks = result.faceLandmarks[0]
          const nextFace = landmarks
            ? getFaceMetrics(landmarks, video.videoWidth, video.videoHeight, smoothedFace?.mouthOpen ?? false)
            : null

          if (nextFace) {
            smoothedFace = smoothFace(smoothedFace, nextFace)
            setState({
              status: 'tracking',
              message: engine === 'CPU' ? '얼굴을 따라가고 있어요. 호환 모드로 실행 중이에요.' : '얼굴을 따라가고 있어요.',
              face: smoothedFace,
              engine,
            })
          } else {
            if (smoothedFace) {
              smoothedFace = null
              setState({
                status: 'searching',
                message: '얼굴을 화면 안에 맞춰 주세요.',
                face: null,
                engine,
              })
            }
          }
        } catch {
          cancelled = true
          landmarker.close()
          landmarker = null
          setState({
            status: 'error',
            message: '얼굴 추적 중 문제가 생겼어요. 카메라를 껐다가 다시 켜 주세요.',
            face: null,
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
          landmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numFaces: 1,
            minFaceDetectionConfidence: 0.5,
            minFacePresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          })
        } catch {
          engine = 'CPU'
          landmarker = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numFaces: 1,
            minFaceDetectionConfidence: 0.5,
            minFacePresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          })
        }

        if (cancelled) {
          landmarker.close()
          landmarker = null
          return
        }

        setState({
          status: 'searching',
          message: engine === 'CPU' ? '얼굴을 찾고 있어요. 호환 모드로 실행 중이에요.' : '얼굴을 화면 안에 맞춰 주세요.',
          face: null,
          engine,
        })
        animationFrameId = requestAnimationFrame(processFrame)
      } catch {
        if (!cancelled) {
          setState({
            status: 'error',
            message: '얼굴 추적을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.',
            face: null,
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
