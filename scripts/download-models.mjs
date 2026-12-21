import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const modelDirectory = new URL('../public/models/', import.meta.url)
const modelOrigin = 'https://storage.googleapis.com/mediapipe-models/'
const models = [
  ['face_landmarker/face_landmarker/float16/1/face_landmarker.task', '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff'],
  ['pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'],
  ['image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite', 'c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0'],
]

const checksum = bytes => createHash('sha256').update(bytes).digest('hex')

await mkdir(modelDirectory, { recursive: true })
for (const [remotePath, expectedChecksum] of models) {
  const name = remotePath.split('/').at(-1)
  const target = new URL(name, modelDirectory)
  const existing = await readFile(target).catch(error => {
    if (error.code !== 'ENOENT') throw error
    return null
  })

  if (existing && checksum(existing) === expectedChecksum) {
    console.log(`Already available: ${name}`)
    continue
  }
  if (existing) throw new Error(`Unexpected checksum for local file: ${name}`)

  const response = await fetch(new URL(remotePath, modelOrigin))
  if (!response.ok) throw new Error(`Model download failed: ${name} (HTTP ${response.status})`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (checksum(bytes) !== expectedChecksum) throw new Error(`Unexpected download checksum: ${name}`)
  await writeFile(target, bytes, { flag: 'wx' })
  console.log(`Downloaded: ${name}`)
}
