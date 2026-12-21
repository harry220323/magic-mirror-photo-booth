import { publicAsset } from '../publicAsset'
import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision'
import type { MPMask } from '@mediapipe/tasks-vision'
import { createPhotoSurface } from '../camera/captureCompositePhoto'

const VISION_WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
const SEGMENTER_MODEL_PATH = publicAsset('/models/selfie_multiclass_256x256.tflite')
const GUIDE_LONG_EDGE = 512

let segmenterPromise: Promise<ImageSegmenter> | null = null

export function getSegmenter() {
  if (!segmenterPromise) {
    segmenterPromise = FilesetResolver.forVisionTasks(VISION_WASM_PATH)
      .then((fileset) => ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SEGMENTER_MODEL_PATH },
        runningMode: 'IMAGE',
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      }))
      .catch((error: unknown) => {
        segmenterPromise = null
        throw error
      })
  }
  return segmenterPromise
}

// 얼굴·피부에서 이어지는 약한 윤곽까지 따라갑니다. 몸통과 떨어져 보이는 손도 시작점입니다.
function removeIsolatedBackground(background: Float32Array, skin: Float32Array, face: Float32Array, width: number) {
  const seen = new Uint8Array(background.length)
  const queue = new Int32Array(background.length)
  let tail = 0
  for (let i = 0; i < background.length; i++) {
    if (skin[i] > 0.55 || face[i] > 0.55) {
      seen[i] = 1
      queue[tail++] = i
    }
  }
  if (tail === 0) return

  const height = background.length / width
  for (let head = 0; head < tail; head++) {
    const i = queue[head]
    const x = i % width
    const y = Math.floor(i / width)
    for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
        const next = ny * width + nx
        if (!seen[next] && background[next] < 0.87) {
          seen[next] = 1
          queue[tail++] = next
        }
      }
    }
  }
  for (let i = 0; i < background.length; i++) {
    if (!seen[i]) background[i] = 1
  }
}

// 경계에서 원본 픽셀과 색이 비슷하고 가까운 이웃의 확률을 더 많이 반영합니다.
function refinePersonAlpha(photo: ImageData, guide: ImageData, background: Float32Array) {
  const colors = guide.data
  const pixels = photo.data
  const scaleX = guide.width / photo.width
  const scaleY = guide.height / photo.height
  for (let y = 0; y < photo.height; y++) {
    const gy = (y + 0.5) * scaleY - 0.5
    const cy = Math.round(gy)
    for (let x = 0; x < photo.width; x++) {
      const gx = (x + 0.5) * scaleX - 0.5
      const cx = Math.round(gx)
      const p = (y * photo.width + x) * 4
      const bg = background[cy * guide.width + cx]
      if (bg < 0.035 || bg > 0.97) {
        pixels[p + 3] = bg < 0.035 ? 255 : 0
        continue
      }

      let totalWeight = 0
      let personSum = 0
      for (let sy = Math.max(0, cy - 3); sy <= Math.min(guide.height - 1, cy + 3); sy++) {
        for (let sx = Math.max(0, cx - 3); sx <= Math.min(guide.width - 1, cx + 3); sx++) {
          const i = sy * guide.width + sx
          const dr = colors[i * 4] - pixels[p]
          const dg = colors[i * 4 + 1] - pixels[p + 1]
          const db = colors[i * 4 + 2] - pixels[p + 2]
          const colorDistance = (dr * dr + dg * dg + db * db) / (3 * 18 ** 2)
          const spatialDistance = ((sx - gx) ** 2 + (sy - gy) ** 2) / 4
          const weight = 1 / ((1 + colorDistance) ** 2 * (1 + spatialDistance))
          totalWeight += weight
          personSum += weight * (1 - background[i])
        }
      }
      const t = Math.max(0, Math.min(1, (personSum / totalWeight - 0.12) / 0.80))
      pixels[p + 3] = Math.round(255 * t * t * (3 - 2 * t))
    }
  }
}

export async function removePhotoBackground(frame: HTMLCanvasElement) {
  const segmenter = await getSegmenter()
  const scale = Math.min(1, GUIDE_LONG_EDGE / Math.max(frame.width, frame.height))
  const guide = createPhotoSurface(
    Math.max(1, Math.round(frame.width * scale)),
    Math.max(1, Math.round(frame.height * scale)),
  )
  const { width, height } = guide.canvas
  guide.drawImage(frame, 0, 0, width, height)
  const guidePixels = guide.getImageData(0, 0, width, height)
  const output = createPhotoSurface(frame.width, frame.height)
  output.drawImage(frame, 0, 0)
  const pixels = output.getImageData(0, 0, frame.width, frame.height)

  // 모델 메타데이터 순서: 배경, 머리카락, 몸 피부, 얼굴 피부, 옷, 소품.
  segmenter.segment(guide.canvas, (result) => {
    const [bg, , skin, face] = result.confidenceMasks ?? []
    const matchesGuide = (mask?: MPMask) => mask?.width === width && mask.height === height
    if (!matchesGuide(bg) || !matchesGuide(skin) || !matchesGuide(face)) {
      throw new Error('인물 마스크를 만들지 못했습니다.')
    }
    const background = bg.getAsFloat32Array().slice()
    removeIsolatedBackground(background, skin.getAsFloat32Array(), face.getAsFloat32Array(), width)
    refinePersonAlpha(pixels, guidePixels, background)
  })
  output.putImageData(pixels, 0, 0)
  return output.canvas
}
