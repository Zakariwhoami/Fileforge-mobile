import { FileImage, Image, Layers, Lock, Minimize2, RotateCw, Scaling, Scissors, Smartphone } from 'lucide-react'

const IMAGES = ['jpg', 'jpeg', 'png', 'webp']
const PHOTOS = [...IMAGES, 'heic', 'heif']

// many: several files can be picked. min: fewest files needed.
export const tools = [
  { id: 'convert-image', group: 'Convert', icon: Image, title: 'Convert image', description: 'Switch between JPG, PNG and WebP.', exts: PHOTOS, many: true, action: 'Convert' },
  { id: 'heic-to-jpg', group: 'Convert', icon: Smartphone, title: 'HEIC to JPG', description: 'Turn iPhone photos into JPG.', exts: ['heic', 'heif'], many: true, action: 'Convert to JPG' },
  { id: 'images-to-pdf', group: 'Convert', icon: FileImage, title: 'Images to PDF', description: 'Put several images into one PDF.', exts: PHOTOS, many: true, action: 'Create PDF' },
  { id: 'compress-image', group: 'Compress', icon: Minimize2, title: 'Compress image', description: 'Reduce image file size.', exts: IMAGES, many: true, action: 'Compress' },
  { id: 'resize-image', group: 'Organize', icon: Scaling, title: 'Resize image', description: 'Change the width and height.', exts: PHOTOS, many: true, action: 'Resize' },
  { id: 'merge-pdf', group: 'Organize', icon: Layers, title: 'Merge PDF', description: 'Join PDF files into one.', exts: ['pdf'], many: true, min: 2, action: 'Merge PDFs' },
  { id: 'split-pdf', group: 'Organize', icon: Scissors, title: 'Split PDF', description: 'Cut one PDF into several files.', exts: ['pdf'], action: 'Split PDF' },
  { id: 'edit-pdf', group: 'Organize', icon: RotateCw, title: 'Delete or rotate pages', description: 'Remove pages or turn them.', exts: ['pdf'], action: 'Save changes' },
  { id: 'protect-pdf', group: 'Organize', icon: Lock, title: 'Protect PDF', description: 'Lock a PDF with a password.', exts: ['pdf'], action: 'Protect PDF' },
]
