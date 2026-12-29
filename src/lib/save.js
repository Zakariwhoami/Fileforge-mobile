import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

const CHUNK = 3 * 256 * 1024 // a multiple of 3, so each piece is valid base64 on its own

const toBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1] || '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

// Written in pieces so large files do not crash the app.
async function write(path, directory, blob) {
  await Filesystem.writeFile({ path, directory, data: await toBase64(blob.slice(0, CHUNK)), recursive: true })
  for (let at = CHUNK; at < blob.size; at += CHUNK) {
    await Filesystem.appendFile({ path, directory, data: await toBase64(blob.slice(at, at + CHUNK)) })
  }
  return (await Filesystem.getUri({ path, directory })).uri
}

function browserDownload({ name, blob }) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

export async function shareFiles(outputs) {
  if (!Capacitor.isNativePlatform()) return outputs.forEach(browserDownload)
  // Remove earlier copies so the cache does not grow.
  await Filesystem.rmdir({ path: 'share', directory: Directory.Cache, recursive: true }).catch(() => {})
  const files = []
  for (const o of outputs) files.push(await write(`share/${o.name}`, Directory.Cache, o.blob))
  try {
    await Share.share({ files })
  } catch (err) {
    if (!/cancel/i.test(err.message)) throw err
  }
}

// Android: Documents/FileForge. iPhone: the Files app, under On My iPhone > FileForge.
export async function saveFiles(outputs) {
  if (!Capacitor.isNativePlatform()) return outputs.forEach(browserDownload)
  const permission = await Filesystem.requestPermissions()
  if (permission.publicStorage === 'denied') throw new Error('Allow file access to save, or use Share.')
  const stamp = new Date().toISOString().slice(0, 19).replace(/\D/g, '')
  for (const o of outputs) await write(`FileForge/${stamp}-${o.name}`, Directory.Documents, o.blob)
}
