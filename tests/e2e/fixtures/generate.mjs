// Regenerates the tiny binary fixtures in this folder. Run with:
//   node tests/e2e/fixtures/generate.mjs
//
// example.pdf is a real (if minimal) PDF. example.docx/.xlsx are each a
// single-entry ZIP containing only `[Content_Types].xml` — the `file-type`
// library's OOXML detector reads that one entry's content-type declaration
// to classify docx/xlsx and never requires a real word/document.xml or
// xl/workbook.xml to exist, so this is a genuinely valid thing for it to
// detect, not a trick that happens to pass a looser check.
import { crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))

function zipWithContentTypes(contentType) {
  const xml = Buffer.from(
    `<?xml version="1.0" encoding="UTF-8"?><Types><Override PartName="/x" ContentType="${contentType}.main+xml"/></Types>`,
    'utf8'
  )
  const name = Buffer.from('[Content_Types].xml', 'utf8')
  const crc = crc32(xml)

  const localHeader = Buffer.alloc(30)
  localHeader.writeUInt32LE(0x04034b50, 0)
  localHeader.writeUInt16LE(20, 4)
  localHeader.writeUInt16LE(0, 6)
  localHeader.writeUInt16LE(0, 8)
  localHeader.writeUInt16LE(0, 10)
  localHeader.writeUInt16LE(0x21, 12)
  localHeader.writeUInt32LE(crc, 14)
  localHeader.writeUInt32LE(xml.length, 18)
  localHeader.writeUInt32LE(xml.length, 22)
  localHeader.writeUInt16LE(name.length, 26)
  localHeader.writeUInt16LE(0, 28)

  const localEntry = Buffer.concat([localHeader, name, xml])

  const centralHeader = Buffer.alloc(46)
  centralHeader.writeUInt32LE(0x02014b50, 0)
  centralHeader.writeUInt16LE(20, 4)
  centralHeader.writeUInt16LE(20, 6)
  centralHeader.writeUInt16LE(0, 8)
  centralHeader.writeUInt16LE(0, 10)
  centralHeader.writeUInt16LE(0, 12)
  centralHeader.writeUInt16LE(0x21, 14)
  centralHeader.writeUInt32LE(crc, 16)
  centralHeader.writeUInt32LE(xml.length, 20)
  centralHeader.writeUInt32LE(xml.length, 24)
  centralHeader.writeUInt16LE(name.length, 28)
  centralHeader.writeUInt16LE(0, 30)
  centralHeader.writeUInt16LE(0, 32)
  centralHeader.writeUInt16LE(0, 34)
  centralHeader.writeUInt16LE(0, 36)
  centralHeader.writeUInt32LE(0, 38)
  centralHeader.writeUInt32LE(0, 42)

  const centralEntry = Buffer.concat([centralHeader, name])

  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(1, 8)
  eocd.writeUInt16LE(1, 10)
  eocd.writeUInt32LE(centralEntry.length, 12)
  eocd.writeUInt32LE(localEntry.length, 16)
  eocd.writeUInt16LE(0, 20)

  return Buffer.concat([localEntry, centralEntry, eocd])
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
