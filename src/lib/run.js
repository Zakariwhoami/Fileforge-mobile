import * as pdf from './pdf'
import { processImage, imageForPdf } from './image'

const base = (name) => name.replace(/\.[^.]+$/, '')
const asPdf = (name, bytes) => ({ name, blob: new Blob([bytes], { type: 'application/pdf' }) })
const read = async (file) => new Uint8Array(await file.arrayBuffer())

// Returns { outputs: [{ name, blob }], notes: [] }
export async function runTool(tool, files, options) {
  const notes = []
  const first = files[0]

  if (tool === 'merge-pdf') {
    const all = []
    for (const f of files) all.push(await read(f))
    return { outputs: [asPdf('merged.pdf', await pdf.mergePdfs(all))], notes }
  }
  if (tool === 'images-to-pdf') {
    const images = []
    for (const f of files) images.push(await imageForPdf(f))
    return { outputs: [asPdf('images.pdf', await pdf.imagesToPdf(images))], notes }
  }
  if (tool === 'split-pdf') {
    const parts = await pdf.splitPdf(await read(first), options.ranges)
    return { outputs: parts.map((p) => asPdf(`${base(first.name)}-${p.label}.pdf`, p.bytes)), notes }
  }
  if (tool === 'edit-pdf') {
    return { outputs: [asPdf(`${base(first.name)}-edited.pdf`, await pdf.editPdf(await read(first), options))], notes }
  }
  if (tool === 'protect-pdf') {
    return { outputs: [asPdf(`${base(first.name)}-protected.pdf`, await pdf.protectPdf(await read(first), options.password))], notes }
  }

  const suffix = { 'compress-image': '-compressed', 'resize-image': '-resized' }[tool] || ''
  const outputs = []
  const used = new Set()
  for (const file of files) {
    const { blob, ext, note } = await processImage(file, tool, options)
    let name = `${base(file.name)}${suffix}.${ext}`
    for (let n = 2; used.has(name); n++) name = `${base(file.name)}${suffix}-${n}.${ext}`
    used.add(name)
    outputs.push({ name, blob })
    if (note) notes.push(note)
  }
  return { outputs, notes }
}
