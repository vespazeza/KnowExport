// @vitest-environment node
//
// file-type checks `input instanceof Uint8Array` internally. Under the
// project's default jsdom test environment, each test file runs in its
// own VM realm with its own global Uint8Array constructor, so a real Node
// Buffer (built against the outer Node realm's Uint8Array) fails that
// instanceof check even though it's structurally a Buffer. This file does
// no DOM work, so it opts back into the plain Node environment instead.
import { describe, expect, test } from 'vitest'
import { detectFileType } from '@/lib/file-validation'

describe('detectFileType', () => {
  test('detects a real PDF by magic bytes', async () => {
    const pdf = Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n1 0 obj<<>>endobj', 'binary')
    expect(await detectFileType(pdf)).toMatchObject({ itemType: 'PDF', mime: 'application/pdf' })
  })

  test('rejects a file whose content does not match any accepted type, regardless of claimed extension', async () => {
    const fakePdf = Buffer.from('MZ\x90\x00\x03\x00\x00\x00') // PE/EXE header, not a real PDF
    expect(await detectFileType(fakePdf)).toBeNull()
  })

  test('rejects an empty buffer', async () => {
    expect(await detectFileType(Buffer.alloc(0))).toBeNull()
  })

  test('disambiguates a legacy .doc (CFB container with a WordDocument stream)', async () => {
    const buf = cfbWithStream('WordDocument')
    expect(await detectFileType(buf)).toMatchObject({ itemType: 'WORD' })
  })

  test('disambiguates a legacy .xls (CFB container with a Workbook stream)', async () => {
    const buf = cfbWithStream('Workbook')
    expect(await detectFileType(buf)).toMatchObject({ itemType: 'EXCEL' })
  })

  test('rejects a CFB container with neither a WordDocument nor a Workbook stream', async () => {
    const buf = cfbWithStream('SummaryInformation')
    expect(await detectFileType(buf)).toBeNull()
  })
})

// A real CFB (Compound File Binary) parser is overkill for this: CFB
// directory entries store their name as UTF-16LE, so file-type's own CFB
// magic-byte signature followed by that UTF-16LE name string is enough to
// exercise the disambiguation step without hand-building a structurally
// valid OLE file.
function cfbWithStream(name: string): Buffer {
  const magic = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
  const padding = Buffer.alloc(504, 0) // CFB header is 512 bytes total
  const nameUtf16le = Buffer.from(name, 'utf16le')
  return Buffer.concat([magic, padding, nameUtf16le])
}
