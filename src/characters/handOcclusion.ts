import type { ImageSegmenter } from '@mediapipe/tasks-vision'
import type { RaisedHand } from '../tracking/usePoseLandmarker'
import { createPhotoSurface } from '../camera/captureCompositePhoto'

export function createHandOcclusion() {
  const input = createPhotoSurface(384, 216)
  const mask = createPhotoSurface(384, 216)
  const { width, height } = mask.canvas
  let bounds: { x: number; y: number; width: number; height: number } | null = null

  function update(segmenter: ImageSegmenter, video: HTMLVideoElement, hand: RaisedHand) {
    bounds = null
    const scale = Math.min(width / video.videoWidth, height / video.videoHeight)
    const w = video.videoWidth * scale
    const h = video.videoHeight * scale
    input.clearRect(0, 0, width, height)
    input.save()
    input.translate(width, 0)
    input.scale(-1, 1)
    input.drawImage(video, (width - w) / 2, (height - h) / 2, w, h)
    input.restore()

    const cx = hand.x * width
    const cy = hand.y * height
    const radius = Math.max(4, hand.palmRadius * width)
    const reach = radius * 2.65
    const forwardX = Math.sin(hand.angle)
    const forwardY = -Math.cos(hand.angle)

    segmenter.segment(input.canvas, result => {
      const skin = result.confidenceMasks?.[2]
      if (!skin) return
      const pixels = skin.getAsFloat32Array()
      const left = Math.max(0, Math.floor(cx - reach))
      const top = Math.max(0, Math.floor(cy - reach))
      const right = Math.min(width, Math.ceil(cx + reach))
      const bottom = Math.min(height, Math.ceil(cy + reach))
      if (right <= left || bottom <= top) return
      const patch = mask.createImageData(right - left, bottom - top)
      // 손목 주변의 피부 픽셀만 사용해 얼굴이나 팔의 피부가 소품을 가리지 않도록 합니다.
      for (let y = top; y < bottom; y++) {
        const row = Math.floor((y + .5) * skin.height / height) * skin.width
        for (let x = left; x < right; x++) {
          const dx = x + .5 - cx
          const dy = y + .5 - cy
          const along = dx * forwardX + dy * forwardY
          const across = dx * forwardY - dy * forwardX
          const distance = Math.hypot((along - radius * .2) / (radius * 1.85), across / (radius * 1.6))
          const region = Math.max(0, Math.min(1, (1.15 - distance) * 5))
          const confidence = pixels[row + Math.floor((x + .5) * skin.width / width)]
          const alpha = Math.max(0, Math.min(1, (confidence - .32) / .38))
          patch.data[((y - top) * patch.width + x - left) * 4 + 3] = Math.round(alpha * region * 255)
        }
      }
      mask.putImageData(patch, left, top)
      bounds = { x: left, y: top, width: patch.width, height: patch.height }
    })
  }

  function apply(context: CanvasRenderingContext2D) {
    if (!bounds) return
    const scale = context.canvas.width / width
    const { x, y, width: w, height: h } = bounds
    context.save()
    context.globalCompositeOperation = 'destination-out'
    context.drawImage(mask.canvas, x, y, w, h, x * scale, y * scale, w * scale, h * scale)
    context.restore()
  }

  return { update, apply }
}
