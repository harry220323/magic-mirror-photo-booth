import { CARD_EXPORT_DPI, CARD_PRINT_SIZE_MM } from './cardPrintSettings'

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])

function loadSvg(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('카드 디자인을 불러오지 못했습니다.'))
    image.src = source
    if (image.complete && image.naturalWidth > 0) {
      resolve(image)
    }
  })
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function createPngChunk(type: string, data: Uint8Array) {
  const chunk = new Uint8Array(data.length + 12)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, data.length, false)

  const typeBytes = new TextEncoder().encode(type)
  chunk.set(typeBytes, 4)
  chunk.set(data, 8)

  const crcInput = new Uint8Array(typeBytes.length + data.length)
  crcInput.set(typeBytes)
  crcInput.set(data, typeBytes.length)
  view.setUint32(8 + data.length, crc32(crcInput), false)
  return chunk
}

async function addPrintResolution(png: Blob) {
  const bytes = new Uint8Array(await png.arrayBuffer())
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    throw new Error('PNG 이미지 형식이 올바르지 않습니다.')
  }

  const pixelsPerMeter = Math.round(CARD_EXPORT_DPI / 0.0254)
  const physicalSize = new Uint8Array(9)
  const physicalSizeView = new DataView(physicalSize.buffer)
  physicalSizeView.setUint32(0, pixelsPerMeter, false)
  physicalSizeView.setUint32(4, pixelsPerMeter, false)
  physicalSize[8] = 1
  const resolutionChunk = createPngChunk('pHYs', physicalSize)

  const chunks: Uint8Array[] = [bytes.slice(0, PNG_SIGNATURE.length)]
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = PNG_SIGNATURE.length
  let addedResolution = false

  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset, false)
    const type = String.fromCharCode(...bytes.slice(offset + 4, offset + 8))
    const end = offset + length + 12
    if (end > bytes.length) {
      throw new Error('PNG 이미지 데이터가 손상되었습니다.')
    }

    if (type !== 'pHYs') {
      chunks.push(bytes.slice(offset, end))
    }
    if (type === 'IHDR') {
      chunks.push(resolutionChunk)
      addedResolution = true
    }
    offset = end
    if (type === 'IEND') {
      break
    }
  }

  if (!addedResolution) {
    throw new Error('PNG 인쇄 해상도 정보를 추가하지 못했습니다.')
  }

  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const output = new Uint8Array(totalLength)
  let outputOffset = 0
  for (const chunk of chunks) {
    output.set(chunk, outputOffset)
    outputOffset += chunk.length
  }

  return new Blob([output.buffer as ArrayBuffer], { type: 'image/png' })
}

export async function renderCardPng(svgMarkup: string) {
  const width = Math.round((CARD_PRINT_SIZE_MM.width / 25.4) * CARD_EXPORT_DPI)
  const height = Math.round((CARD_PRINT_SIZE_MM.height / 25.4) * CARD_EXPORT_DPI)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('카드 이미지를 만들지 못했습니다.')
  }

  const svgUrl = URL.createObjectURL(new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const artwork = await loadSvg(svgUrl)
    context.drawImage(artwork, 0, 0, width, height)
  } finally {
    URL.revokeObjectURL(svgUrl)
  }

  const canvasPng = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob)
      } else {
        reject(new Error('카드 PNG를 만들지 못했습니다.'))
      }
    }, 'image/png')
  })

  return addPrintResolution(canvasPng)
}
