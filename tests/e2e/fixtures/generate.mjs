// Regenerates the tiny binary fixtures in this folder. Run with:
//   node tests/e2e/fixtures/generate.mjs
//
// example.pdf is a real (if minimal) PDF. example.docx/.xlsx are each a
// single-entry ZIP containing only `[Content_Types].xml` — the `file-type`
// library's OOXML detector reads that one entry's content-type declaration
// to classify docx/xlsx and never requires a real word/document.xml or
// xl/workbook.xml to exist, so this is a genuinely valid thing for it to
// detect, not a trick that happens to pass a looser check.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { singleEntryZip } from '../../helpers/zip-fixture.mjs'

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
  zipWithContentTypes('application/vnd.openxmlformats-officedocument.wordprocessingml.document')
)
writeFileSync(
  join(here, 'example.xlsx'),
  zipWithContentTypes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
)

console.log('wrote example.pdf, example.docx, example.xlsx')
