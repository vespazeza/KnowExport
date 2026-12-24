// Regenerates the tiny binary fixtures in this folder. Run with:
//   node tests/e2e/fixtures/generate.mjs
//
// example.pdf is a real (if minimal) PDF. example.xlsx is a single-entry
// ZIP containing only `[Content_Types].xml` — the `file-type` library's
// OOXML detector reads that one entry's content-type declaration to
// classify it, and never requires a real xl/workbook.xml to exist, so
// this is a genuinely valid thing for it to detect, not a trick that
// happens to pass a looser check.
//
// example.docx is a real minimal .docx (word/document.xml with actual
// text) via buildMinimalDocx, not just a file-type-detectable shell —
// Phase 3's e2e review flow runs it through mammoth for real, which
// needs an actual document part to extract. file-type still classifies
// it correctly from this alone: with no [Content_Types].xml entry at
// all, its OOXML detector falls back to the "word/" directory-name
// heuristic (see node_modules/file-type/source/detectors/zip.js).
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { singleEntryZip, buildMinimalDocx } from '../../helpers/zip-fixture.mjs'

const here = dirname(fileURLToPath(import.meta.url))

function zipWithContentTypes(contentType) {
  const xml = Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?><Types><Override PartName="/x" ContentType="${contentType}.main+xml"/></Types>`,
    'utf8'
  )
  return singleEntryZip('[Content_Types].xml', xml)
}

writeFileSync(
  join(here, 'example.pdf'),
  Buffer.from('%PDF-1.4\n%âãÏÓ\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF', 'binary')
)
writeFileSync(
  join(here, 'example.docx'),
  buildMinimalDocx(
    'ประกาศ เรื่อง หลักเกณฑ์การขอหนังสือรับรองถิ่นกำเนิดสินค้าทางอิเล็กทรอนิกส์ ข้อ 1 ผู้ส่งออกต้องขึ้นทะเบียนก่อนยื่นคำขอผ่านระบบอิเล็กทรอนิกส์ ข้อ 2 ให้ยื่นเอกสารประกอบภายใน 7 วันทำการ'
  )
)
writeFileSync(
  join(here, 'example.xlsx'),
  zipWithContentTypes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
)

console.log('wrote example.pdf, example.docx, example.xlsx')
