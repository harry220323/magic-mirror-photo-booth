import type { CSSProperties } from 'react'

const PREVIEW_ASPECT_RATIO = 16 / 9

type OverlayLayout = Pick<CSSProperties, 'left' | 'top' | 'width' | 'transform' | 'transformOrigin'>

export type CapturedPhoto = {
  takenAt: Date
  cameraFrame: HTMLCanvasElement
  characters: HTMLCanvasElement
}

export function createPhotoSurface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('사진 합성 화면을 만들지 못했습니다.')
  return context
}

export function composePhoto(frame: HTMLCanvasElement, characters: HTMLCanvasElement) {
  const { width, height } = characters
  const context = createPhotoSurface(width, height)
  const scale = Math.min(width / frame.width, height / frame.height)
  const w = frame.width * scale
  const h = frame.height * scale
  context.drawImage(frame, (width - w) / 2, (height - h) / 2, w, h)
  context.drawImage(characters, 0, 0)
  return context.canvas.toDataURL('image/png')
}

type CaptureCompositePhotoOptions = {
  video: HTMLVideoElement
  headImage: HTMLImageElement | null
  headLayout: OverlayLayout | undefined
  costumeImage: HTMLImageElement | null
  costumeLayout: OverlayLayout | undefined
  foregroundImage?: HTMLImageElement | null
  foregroundLayout?: OverlayLayout
  propCanvas?: HTMLCanvasElement | null
}

function readPercent(value: string | number | undefined) {
  return Number.parseFloat(String(value ?? '0')) / 100
}

function readRotation(value: string | undefined) {
  const match = value?.match(/rotate\((-?[\d.]+)deg\)/)
  return match ? (Number.parseFloat(match[1]) * Math.PI) / 180 : 0
}

function readTransformOrigin(value: string | number | undefined) {
  const [x = '50%', y = '50%'] = String(value ?? '50% 50%').split(/\s+/)
  return [readPercent(x), readPercent(y)] as const
}

async function ensureImageIsReady(image: HTMLImageElement) {
  if (image.naturalWidth === 0) {
    await image.decode()
  }

  if (image.naturalWidth === 0 || image.naturalHeight === 0) {
    throw new Error('캐릭터 이미지를 불러오지 못했습니다.')
  }
}

function drawOverlay(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  layout: OverlayLayout | undefined,
  canvasWidth: number,
  canvasHeight: number,
) {
  if (!layout || image.naturalWidth === 0 || image.naturalHeight === 0) {
    throw new Error('캐릭터 추적 정보가 준비되지 않았습니다.')
  }

  const left = readPercent(layout.left) * canvasWidth
  const top = readPercent(layout.top) * canvasHeight
  const width = readPercent(layout.width) * canvasWidth
  const height = (width * image.naturalHeight) / image.naturalWidth
  const [originX, originY] = readTransformOrigin(layout.transformOrigin)

  context.save()
  context.translate(left + width * originX, top + height * originY)
  context.rotate(readRotation(layout.transform))
  context.drawImage(image, -width * originX, -height * originY, width, height)
  context.restore()
}

export async function captureCompositePhoto({
  video,
  headImage,
  headLayout,
  costumeImage,
  costumeLayout,
  foregroundImage,
  foregroundLayout,
  propCanvas,
}: CaptureCompositePhotoOptions) {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0) {
    throw new Error('카메라 화면이 준비되지 않았습니다.')
  }

  const takenAt = new Date()
  const frame = createPhotoSurface(video.videoWidth, video.videoHeight)
  frame.translate(video.videoWidth, 0)
  frame.scale(-1, 1)
  frame.drawImage(video, 0, 0)

  // 셔터 시점의 장식 위치를 보관해 인물 분리가 끝난 뒤 카드에 합성합니다.
  const width = video.videoWidth
  const height = Math.round(width / PREVIEW_ASPECT_RATIO)
  const overlays = createPhotoSurface(width, height)
  const propSnapshot = propCanvas ? createPhotoSurface(width, height) : null
  if (propSnapshot && propCanvas) propSnapshot.drawImage(propCanvas, 0, 0, width, height)
  await Promise.all([
    headImage && ensureImageIsReady(headImage),
    costumeImage && ensureImageIsReady(costumeImage),
    foregroundImage && ensureImageIsReady(foregroundImage),
  ])
  if (costumeImage) drawOverlay(overlays, costumeImage, costumeLayout, width, height)
  if (headImage) drawOverlay(overlays, headImage, headLayout, width, height)
  if (foregroundImage) drawOverlay(overlays, foregroundImage, foregroundLayout, width, height)
  if (propSnapshot) overlays.drawImage(propSnapshot.canvas, 0, 0)
  return {
    takenAt,
    cameraFrame: frame.canvas,
    characters: overlays.canvas,
  } satisfies CapturedPhoto
}
