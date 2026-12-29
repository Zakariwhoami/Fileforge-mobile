// Image work using the phone's own decoder and canvas.
import UPNG from 'upng-js'

// Phones run out of canvas memory above about 16 million pixels.
const MAX_PIXELS = 16_000_000
const HEIC_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1']
export const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp' }

export async function detectFormat(file) {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const text = String.fromCharCode(...head)
  if (head[0] === 0xff && head[1] === 0xd8) return 'jpeg'
  if (text.slice(1, 4) === 'PNG') return 'png'
  if (text.slice(0, 4) === 'RIFF' && text.slice(8, 12) === 'WEBP') return 'webp'
  if (text.slice(4, 8) === 'ftyp' && HEIC_BRANDS.includes(text.slice(8, 12))) return 'heic'
  throw new Error(`"${file.name}" is not a supported image.`)
}

// Decodes to a bitmap, already turned the right way up.
async function decode(file, format) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    if (format !== 'heic') throw new Error(`"${file.name}" could not be opened. It may be damaged.`)
  }
  // Android cannot read HEIC itself, so a bundled decoder is loaded when needed.
  const { heicTo } = await import('heic-to/csp')
  return heicTo({ blob: file, type: 'bitmap' })
}

function draw(bitmap, width, height, background) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (background) {
    context.fillStyle = background
    context.fillRect(0, 0, width, height)
  }
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, width, height)
  return { canvas, context }
}

const toBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('This image is too large for this phone.'))), type, quality))

async function encode(bitmap, width, height, format, quality, lossyPng) {
  const { canvas, context } = draw(bitmap, width, height, format === 'jpeg' ? '#ffffff' : null)
  try {
    if (format === 'jpeg') return await toBlob(canvas, 'image/jpeg', quality / 100)
    if (format === 'png') {
      if (!lossyPng) return await toBlob(canvas, 'image/png')
      const data = context.getImageData(0, 0, width, height).data
      const colors = quality >= 100 ? 0 : Math.round(16 + (quality / 100) * 240)
      return new Blob([UPNG.encode([data.buffer], width, height, colors)], { type: 'image/png' })
    }
    // iPhones cannot write WebP from a canvas, so a bundled encoder does it everywhere.
    const { default: encodeWebp } = await import('@jsquash/webp/encode')
    const out = await encodeWebp(context.getImageData(0, 0, width, height), { quality })
    return new Blob([out], { type: 'image/webp' })
  } finally {
    canvas.width = canvas.height = 0 // frees memory on iPhone
  }
}

function targetSize(bitmap, { width, height, percent }) {
  const scale = Number(percent) / 100
  const w = Number(width) || 0
  const h = Number(height) || 0
  // A percentage wins. Otherwise fit inside the box without stretching.
  const factor = scale > 0 ? scale : Math.min(w ? w / bitmap.width : Infinity, h ? h / bitmap.height : Infinity)
  if (!Number.isFinite(factor) || factor <= 0) throw new Error('Type a width, a height or a percentage.')
  if (bitmap.width * bitmap.height * factor * factor > MAX_PIXELS) {
    throw new Error('That size is too large. Choose smaller numbers.')
  }
  return factor
}

export async function processImage(file, tool, options = {}) {
  const input = await detectFormat(file)
  const bitmap = await decode(file, input)
  try {
    let format = input === 'heic' ? 'jpeg' : input
    if (tool === 'heic-to-jpg') format = 'jpeg'
    if (tool === 'convert-image') format = options.target

    const limit = Math.min(1, Math.sqrt(MAX_PIXELS / (bitmap.width * bitmap.height)))
    const factor = tool === 'resize-image' ? targetSize(bitmap, options) : limit
    const width = Math.max(1, Math.floor(bitmap.width * factor))
    const height = Math.max(1, Math.floor(bitmap.height * factor))

    const compressing = tool === 'compress-image'
    const quality = compressing ? Number(options.quality) : 92
    let blob = await encode(bitmap, width, height, format, quality, compressing)
    let note = ''
    // Never hand back a "compressed" file that is bigger than the original.
    if (compressing && blob.size >= file.size) {
      blob = file
      note = `${file.name} was already well compressed, so the original was kept.`
    } else if (tool !== 'resize-image' && limit < 1) {
      note = `${file.name} was very large, so it was scaled down to ${width} × ${height}.`
    }
    return { blob, ext: EXT[format], note }
  } finally {
    bitmap.close()
  }
}

// For Images to PDF: PDF files can only hold JPG and PNG.
export async function imageForPdf(file) {
  const input = await detectFormat(file)
  const type = input === 'png' ? 'png' : 'jpeg'
  const bitmap = await decode(file, input)
  try {
    const factor = Math.min(1, Math.sqrt(MAX_PIXELS / (bitmap.width * bitmap.height)))
    const blob = await encode(bitmap, Math.floor(bitmap.width * factor), Math.floor(bitmap.height * factor), type, 88)
    return { type, bytes: await blob.arrayBuffer() }
  } finally {
    bitmap.close()
  }
}
