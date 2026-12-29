// PDF work on bytes only, so it runs on the phone and can be tested with Node.
import { PDFDocument, degrees } from '@cantoo/pdf-lib'

const A4 = [595.28, 841.89]
const MARGIN = 24

export async function loadPdf(bytes) {
  try {
    return await PDFDocument.load(bytes)
  } catch (err) {
    if (/encrypt|password/i.test(err.message)) throw new Error('This PDF is already password-protected.')
    throw new Error('This PDF could not be read. It may be damaged.')
  }
}

// "1-3, 5" becomes [[0, 1, 2], [4]].
export function parsePages(text, total) {
  return String(text || '').split(',').map((p) => p.trim()).filter(Boolean).map((part) => {
    const match = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    const first = Number(match?.[1])
    const last = Number(match?.[2] ?? first)
    if (!match || first < 1 || last < first || last > total) {
      throw new Error(`"${part}" is not a valid page or range. This PDF has ${total} page${total === 1 ? '' : 's'}.`)
    }
    return Array.from({ length: last - first + 1 }, (_, i) => first - 1 + i)
  })
}

async function pick(source, indices) {
  const out = await PDFDocument.create()
  const pages = await out.copyPages(source, indices)
  pages.forEach((page) => out.addPage(page))
  return out.save()
}

export async function mergePdfs(files) {
  const merged = await PDFDocument.create()
  for (const bytes of files) {
    const source = await loadPdf(bytes)
    const pages = await merged.copyPages(source, source.getPageIndices())
    pages.forEach((page) => merged.addPage(page))
  }
  return merged.save()
}

// No ranges means one file per page.
export async function splitPdf(bytes, ranges) {
  const source = await loadPdf(bytes)
  let groups = parsePages(ranges, source.getPageCount())
  if (!groups.length) groups = source.getPageIndices().map((i) => [i])
  if (groups.length > 50) throw new Error('This would make more than 50 files. Type page ranges such as 1-10, 11-20.')

  const parts = []
  for (const group of groups) {
    const first = group[0] + 1
    const last = group.at(-1) + 1
    parts.push({ label: first === last ? `page-${first}` : `pages-${first}-${last}`, bytes: await pick(source, group) })
  }
  return parts
}

// Page numbers refer to the original file, for both deleting and rotating.
export async function editPdf(bytes, { remove, rotate, angle }) {
  const pdf = await loadPdf(bytes)
  const total = pdf.getPageCount()
  const removed = new Set(parsePages(remove, total).flat())
  const turned = String(rotate || '').trim().toLowerCase() === 'all'
    ? pdf.getPageIndices()
    : parsePages(rotate, total).flat()

  if (!removed.size && !turned.length) throw new Error('Choose pages to delete or rotate.')
  if (removed.size === total) throw new Error('You cannot delete every page.')

  for (const i of new Set(turned)) {
    const page = pdf.getPage(i)
    page.setRotation(degrees((page.getRotation().angle + Number(angle)) % 360))
  }
  for (const i of [...removed].sort((a, b) => b - a)) pdf.removePage(i)
  return pdf.save()
}

// AES-256, the library's default.
export async function protectPdf(bytes, password) {
  if (!password) throw new Error('Type a password.')
  const pdf = await loadPdf(bytes)
  pdf.encrypt({
    userPassword: password,
    ownerPassword: password,
    // Whoever knows the password may print, copy and edit.
    permissions: { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true },
  })
  return pdf.save()
}

// images: [{ bytes, type: 'jpeg' | 'png' }], one per A4 page.
export async function imagesToPdf(images) {
  const pdf = await PDFDocument.create()
  for (const { bytes, type } of images) {
    const image = type === 'png' ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes)
    const [pageW, pageH] = image.width > image.height ? [A4[1], A4[0]] : A4
    const scale = Math.min((pageW - 2 * MARGIN) / image.width, (pageH - 2 * MARGIN) / image.height, 1)
    const width = image.width * scale
    const height = image.height * scale
    pdf.addPage([pageW, pageH]).drawImage(image, { x: (pageW - width) / 2, y: (pageH - height) / 2, width, height })
  }
  return pdf.save()
}
