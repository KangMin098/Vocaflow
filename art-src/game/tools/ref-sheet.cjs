// art-src/game/tools/ref-sheet.cjs
// 기준 그림 석 장을 한 장짜리 모아 보기(ref/ref-sheet.png)로 붙인다.
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))
const REF = path.resolve(__dirname, '../ref')
;(async () => {
  const H = 700
  const parts = []
  let x = 24
  for (const f of ['ref-pip.png', 'ref-island1.png', 'ref-props.png']) {
    const buf = await sharp(path.join(REF, f)).resize({ height: H }).png().toBuffer()
    const { width } = await sharp(buf).metadata()
    parts.push({ input: buf, left: x, top: 24 })
    x += width + 24
  }
  await sharp({ create: { width: x, height: H + 48, channels: 3, background: '#f4ead8' } })
    .composite(parts)
    .png()
    .toFile(path.join(REF, 'ref-sheet.png'))
  console.log('ref-sheet', x, H + 48)
})()
