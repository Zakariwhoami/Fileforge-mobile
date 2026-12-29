import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { PDFDocument } from '@cantoo/pdf-lib'
import * as p from '../src/lib/pdf.js'

const doc = await PDFDocument.create()
for (let i = 0; i < 5; i++) doc.addPage([200, 200]).drawText(`Page ${i + 1}`)
const five = await doc.save()
const count = async (b) => (await PDFDocument.load(b)).getPageCount()

assert.equal(await count(await p.mergePdfs([five, five])), 10)
const parts = await p.splitPdf(five, '1-3, 5')
assert.deepEqual(parts.map((x) => x.label), ['pages-1-3', 'page-5'])
assert.equal((await p.splitPdf(five, '')).length, 5)
assert.equal(await count(await p.editPdf(five, { remove: '2', rotate: 'all', angle: 90 })), 4)
await assert.rejects(p.editPdf(five, { remove: '1-5', rotate: '', angle: 90 }))
await assert.rejects(p.splitPdf(five, '9'))
const locked = await p.protectPdf(five, 'secret123')
writeFileSync('/tmp/locked.pdf', locked)
await assert.rejects(p.mergePdfs([locked, five]), /password/)
console.log('PDF tests passed')
