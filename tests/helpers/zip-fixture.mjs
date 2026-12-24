// Shared minimal-ZIP builder used by tests/e2e/fixtures/generate.mjs and by
// integration tests that need a real in-memory Office file.
import { crc32 } from 'node:zlib'

function zipEntry(entryName, content, localHeaderOffset) {
  const name = Buffer.from(entryName, 'utf8')
  const crc = crc32(content)

  const localHeader = Buffer.alloc(30)
  localHeader.writeUInt32LE(0x04034b50, 0)
  localHeader.writeUInt16LE(20, 4)
  localHeader.writeUInt16LE(0, 6)
  localHeader.writeUInt16LE(0, 8)
  localHeader.writeUInt16LE(0, 10)
  localHeader.writeUInt16LE(0x21, 12)
  localHeader.writeUInt32LE(crc, 14)
  localHeader.writeUInt32LE(content.length, 18)
  localHeader.writeUInt32LE(content.length, 22)
  localHeader.writeUInt16LE(name.length, 26)
  localHeader.writeUInt16LE(0, 28)
  const localEntry = Buffer.concat([localHeader, name, content])

  const centralHeader = Buffer.alloc(46)
  centralHeader.writeUInt32LE(0x02014b50, 0)
  centralHeader.writeUInt16LE(20, 4)
  centralHeader.writeUInt16LE(20, 6)
  centralHeader.writeUInt16LE(0, 8)
  centralHeader.writeUInt16LE(0, 10)
  centralHeader.writeUInt16LE(0, 12)
  centralHeader.writeUInt16LE(0x21, 14)
  centralHeader.writeUInt32LE(crc, 16)
  centralHeader.writeUInt32LE(content.length, 20)
  centralHeader.writeUInt32LE(content.length, 24)
  centralHeader.writeUInt16LE(name.length, 28)
  centralHeader.writeUInt16LE(0, 30)
  centralHeader.writeUInt16LE(0, 32)
  centralHeader.writeUInt16LE(0, 34)
  centralHeader.writeUInt16LE(0, 36)
  centralHeader.writeUInt32LE(0, 38)
  centralHeader.writeUInt32LE(localHeaderOffset, 42)
  const centralEntry = Buffer.concat([centralHeader, name])

  return { localEntry, centralEntry }
}

export function multiEntryZip(entries) {
  let offset = 0
  const built = entries.map(({ name, content }) => {
    const entry = zipEntry(name, content, offset)
    offset += entry.localEntry.length
    return entry
  })

  const localEntries = Buffer.concat(built.map((e) => e.localEntry))
  const centralEntries = Buffer.concat(built.map((e) => e.centralEntry))

  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralEntries.length, 12)
  eocd.writeUInt32LE(localEntries.length, 16)
  eocd.writeUInt16LE(0, 20)

  return Buffer.concat([localEntries, centralEntries, eocd])
}

export function singleEntryZip(entryName, content) {
  return multiEntryZip([{ name: entryName, content }])
}

// A real minimal .docx: both a [Content_Types].xml declaring the
// wordprocessingml part (so file-type's OOXML detector classifies it as
// docx the same way it classifies the content-types-only fixtures) AND a
// real word/document.xml with actual text (so mammoth can genuinely
// extract it — mammoth falls back to "word/document.xml" by path when
// _rels/.rels is absent, but still needs that part to really exist).
export function buildMinimalDocx(text) {
  const contentTypesXml = Buffer.from(
    '<?xml version="1.0" encoding="UTF-8"?><Types><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    'utf8'
  )
  const documentXml = Buffer.from(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p></w:body></w:document>`,
    'utf8'
  )
  return multiEntryZip([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: 'word/document.xml', content: documentXml },
  ])
}
