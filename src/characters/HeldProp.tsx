import { publicAsset } from '../publicAsset'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import type { RaisedHand } from '../tracking/usePoseLandmarker'
import type { ImageSegmenter } from '@mediapipe/tasks-vision'
import { createHandOcclusion } from './handOcclusion'
import { getSegmenter } from './removePhotoBackground'

// 소품 PNG 전체에 대한 손잡이 중심 좌표와 어깨 폭 대비 표시 너비입니다.
export const NINJA_PROPS = {
  tigerNinja: { src: publicAsset('/assets/characters/tiger-ninja/selection-prop.png'), gripX: .26, gripY: .79, scale: 1.352 },
  hawkNinja: { src: publicAsset('/assets/characters/hawk-ninja/selection-prop.png'), gripX: .49, gripY: .51, scale: .819 },
  rhinoNinja: { src: publicAsset('/assets/characters/rhino-ninja/selection-prop.png'), gripX: .22, gripY: .71, scale: 1.209 },
}

type PropArt = (typeof NINJA_PROPS)[keyof typeof NINJA_PROPS]

export function HeldProp({ art, hand, shoulderWidth, canvasRef, videoRef }: {
  art: PropArt
  hand?: RaisedHand | null
  shoulderWidth: number
  canvasRef: RefObject<HTMLCanvasElement | null>
  videoRef: RefObject<HTMLVideoElement | null>
}) {
  const current = useRef({ hand, shoulderWidth })
  useLayoutEffect(() => { current.current = { hand, shoulderWidth } }, [hand, shoulderWidth])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const { width, height } = canvas
    const image = new Image()
    let frame = 0
    let opacity = 0
    let lastTime = 0
    let appeared = 0
    let lastHand: RaisedHand | null = null
    let lastWidth = 0
    let wasRaised = false
    let lastInput = current.current
    const occlusion = createHandOcclusion()
    let segmenter: ImageSegmenter | null = null
    let maskTime = -Infinity
    let cancelled = false
    void getSegmenter().then(model => { if (!cancelled) segmenter = model }).catch(() => {})
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    function paint(now: number) {
      if (!ctx) return
      const input = current.current
      const elapsed = Math.min(50, now - lastTime)
      lastTime = now
      const video = videoRef.current
      const refreshMask = segmenter && input.hand && video && video.videoWidth > 0 &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && now - maskTime >= 110
      // 정지한 소품은 다음 추적 결과까지 기존 픽셀을 그대로 씁니다.
      if (!refreshMask && input === lastInput && ((!lastHand && !input.hand) || (wasRaised && opacity === 1 && now - appeared > 360))) {
        frame = requestAnimationFrame(paint)
        return
      }
      lastInput = input
      if (refreshMask && segmenter && video && input.hand) {
        maskTime = now
        try { occlusion.update(segmenter, video, input.hand) }
        catch { segmenter = null }
      }
      if (input.hand && input.shoulderWidth > 0) {
        if (!wasRaised || lastHand?.side !== input.hand.side) appeared = now
        lastHand = input.hand
        lastWidth = input.shoulderWidth
        opacity = Math.min(1, opacity + elapsed / 160)
        wasRaised = true
      } else {
        wasRaised = false
        opacity = Math.max(0, opacity - elapsed / 180)
      }
      if (lastHand) {
        ctx.clearRect(0, 0, width, height)
        if (opacity === 0) {
          lastHand = null
        } else {
          const w = lastWidth * width * art.scale
          const h = w * image.naturalHeight / image.naturalWidth
          ctx.save()
          ctx.translate(lastHand.x * width, lastHand.y * height)
          ctx.rotate(lastHand.angle)
          ctx.globalAlpha = opacity
          ctx.drawImage(image, -art.gripX * w, -art.gripY * h, w, h)
          ctx.restore()
          if (now - maskTime < 180) occlusion.apply(ctx)
          const glow = 1 - (now - appeared) / 340
          if (glow > 0 && !reducedMotion) {
            ctx.save()
            ctx.translate(lastHand.x * width, lastHand.y * height)
            const reach = Math.max(2, w * .32)
            const light = ctx.createRadialGradient(0, 0, 0, 0, 0, reach)
            light.addColorStop(0, '#fff7cf')
            light.addColorStop(.35, '#ffd98199')
            light.addColorStop(1, 'transparent')
            ctx.fillStyle = light
            ctx.globalAlpha = glow * .8
            ctx.fillRect(-reach, -reach, reach * 2, reach * 2)
            ctx.restore()
          }
        }
      }
      frame = requestAnimationFrame(paint)
    }
    image.onload = () => { frame = requestAnimationFrame(paint) }
    image.src = art.src
    return () => {
      cancelled = true
      image.onload = null
      cancelAnimationFrame(frame)
      ctx.clearRect(0, 0, width, height)
    }
  }, [art, canvasRef, videoRef])

  return <canvas ref={canvasRef} className="held-prop" width={1280} height={720} aria-hidden="true" />
}
