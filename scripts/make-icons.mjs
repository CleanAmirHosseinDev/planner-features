#!/usr/bin/env node
// Generate simple PWA icons (192 & 512) without external deps.
// Writes solid-color PNG with a letter. Run: node scripts/make-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = join(__dirname, '..', 'public')
mkdirSync(outDir, { recursive: true })

// Minimal PNG encoder: solid color square
function makePNG(size, r, g, b) {
  // signature
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  // IHDR
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // color type RGB
  // IDAT: raw image data with filter byte 0 per row
  const raw = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0 // filter none
    for (let x = 0; x < size; x++) {
      const off = y * (size * 3 + 1) + 1 + x * 3
      // simple two-tone: darker border
      const border = x < 4 || y < 4 || x >= size - 4 || y >= size - 4
      raw[off] = border ? 15 : r
      raw[off + 1] = border ? 18 : g
      raw[off + 2] = border ? 24 : b
    }
  }
  const zlib = await_import_zlib()
  const idat = zlib.deflateSync(raw)
  const idatLen = Buffer.alloc(4); idatLen.writeUInt32BE(idat.length, 0)
  const idatType = Buffer.from('IDAT')
  const iend = Buffer.concat([Buffer.from([0,0,0,0]), Buffer.from('IEND'), Buffer.from([0x00,0x02,0x0B,0x0E])])
  const crc = (buf) => {
    let c = 0xFFFFFFFF
    for (const byte of buf) {
      c ^= byte
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1))
    }
    return (c ^ 0xFFFFFFFF) >>> 0
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0)
    const t = Buffer.from(type)
    const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(Buffer.concat([t, data])), 0)
    return Buffer.concat([len, t, data, cr])
  }
  const ihdrData = Buffer.alloc(13)
  ihdrData.writeUInt32BE(size, 0); ihdrData.writeUInt32BE(size, 4)
  ihdrData[8] = 8; ihdrData[9] = 2; ihdrData[10] = 0; ihdrData[11] = 0; ihdrData[12] = 0
  return Buffer.concat([sig, chunk('IHDR', ihdrData), Buffer.concat([idatLen, idatType, idat, crcI(dat())]), iend])
  function dat() { return Buffer.concat([idatType, idat]) }
  function crcI(b) { const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(b), 0); return cr }
}

// we need zlib synchronously available at top
import zlib from 'node:zlib'
function await_import_zlib() { return zlib }

for (const size of [192, 512]) {
  const png = makePNG(size, 45, 212, 191)
  writeFileSync(join(outDir, `pwa-${size}.png`), png)
  console.log(`wrote pwa-${size}.png`)
}
