// art-src/game/tools/words-preview.cjs — 잘린 낱말 그림을 줄지어 한 장으로(눈 판정용). node tools/words-preview.cjs <out.png> <낱말...>
const path = require('node:path')
const fs = require('node:fs')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))
const [out, ...words] = process.argv.slice(2)
;(async () => {
  const S = 220, cols = Math.min(6, words.length), rows = Math.ceil(words.length / cols)
  const tiles = []
  for (let i = 0; i < words.length; i++) {
    const f = path.join(__dirname, '..', process.env.WDIR || 'W/words', `${words[i]}.png`)
    if (!fs.existsSync(f)) continue
    const img = await sharp(f).resize(S - 20, S - 40, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    const label = Buffer.from(`<svg width="${S}" height="30"><text x="${S / 2}" y="22" font-size="20" font-family="Arial" text-anchor="middle" fill="#222">${words[i]}</text></svg>`)
    tiles.push({ input: img, left: (i % cols) * S + 10, top: Math.floor(i / cols) * S + 4 }, { input: label, left: (i % cols) * S, top: Math.floor(i / cols) * S + S - 34 })
  }
  await sharp({ create: { width: cols * S, height: rows * S, channels: 3, background: '#cfe3d6' } }).composite(tiles).png().toFile(out)
})()
