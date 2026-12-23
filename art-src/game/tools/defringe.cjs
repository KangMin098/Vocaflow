// art-src/game/tools/defringe.cjs
// 투명 그림 가장자리의 색 번짐(빛 테) 걷어 내기 — 반투명 화소를 강한 문턱으로 자르고, 남은 가장자리 1화소는 안쪽 불투명 이웃 색으로 바꾼다.
// 실행: node tools/defringe.cjs <입력.png> <출력.png> [문턱 0..255, 기본 200]
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))
;(async () => {
  const [src, out, thr = '200'] = process.argv.slice(2)
  const T = Number(thr)
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const a = new Uint8Array(W * H)
  let semi0 = 0
  for (let i = 0; i < W * H; i++) { const v = data[i * 4 + 3]; if (v > 8 && v < 247) semi0++; a[i] = v >= T ? 255 : 0 }
  // 1화소 깎기(가장자리 테 제거) 후, 가장자리 화소는 안쪽 이웃(깎인 뒤에도 불투명) 색 평균으로
  const keep = new Uint8Array(W * H)
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x
    keep[i] = a[i] && a[i - 1] && a[i + 1] && a[i - W] && a[i + W] ? 255 : 0
  }
  const outBuf = Buffer.from(data)
  let semi1 = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    outBuf[i * 4 + 3] = keep[i]
    if (!keep[i]) continue
    const edge = !(keep[i - 1] && keep[i + 1] && keep[i - W] && keep[i + W])
    if (edge) {
      // 안쪽 두 칸 이웃 색으로(번진 빛 대신 종이 색)
      let r = 0, g = 0, b = 0, n = 0
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const j = (y + dy) * W + (x + dx)
        if (j < 0 || j >= W * H || !keep[j]) continue
        const inner = keep[j - 1] && keep[j + 1] && keep[j - W] && keep[j + W]
        if (inner) { r += data[j * 4]; g += data[j * 4 + 1]; b += data[j * 4 + 2]; n++ }
      }
      if (n) { outBuf[i * 4] = r / n; outBuf[i * 4 + 1] = g / n; outBuf[i * 4 + 2] = b / n }
      // 부드러운 가장자리 한 겹
      outBuf[i * 4 + 3] = 200; semi1++
    }
  }
  await sharp(outBuf, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out)
  console.log(JSON.stringify({ src, out, threshold: T, semiBeforePct: +(semi0 / (W * H) * 100).toFixed(1), semiAfterPct: +(semi1 / (W * H) * 100).toFixed(1) }))
})()
