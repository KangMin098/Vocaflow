// art-src/game/tools/night-grade.cjs
// 투명 섬 그림을 남색 밤빛으로 — 구도·등·나무는 그대로 두고 색만 옮긴다(7차 판정: map-island-6.r2 가 낮처럼 보임).
// relight.cjs 의 night 행렬보다 약하게(바다 지도 위에서 섬이 묻히지 않게) + 등·창문처럼 밝고 따뜻한 화소는 빛나는 채로 남긴다.
// 실행: node tools/night-grade.cjs <입력.png> <출력.png>
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))

const NIGHT = { mul: [0.6, 0.66, 0.95], add: [6, 10, 34], sat: 0.78, top: [52, 62, 140], topA: 0.18 }

;(async () => {
  const [src, out] = process.argv.slice(2)
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const o = Buffer.from(data)
  let glow = 0
  for (let y = 0; y < H; y++) {
    const g = Math.max(0, 1 - y / (H * 0.7)) * NIGHT.topA
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      if (data[i + 3] === 0) { o[i] = o[i + 1] = o[i + 2] = 0; continue }
      const R = data[i], G = data[i + 1], B = data[i + 2]
      const lum = 0.299 * R + 0.587 * G + 0.114 * B
      let r = lum + (R - lum) * NIGHT.sat, gg = lum + (G - lum) * NIGHT.sat, b = lum + (B - lum) * NIGHT.sat
      r = r * NIGHT.mul[0] + NIGHT.add[0]; gg = gg * NIGHT.mul[1] + NIGHT.add[1]; b = b * NIGHT.mul[2] + NIGHT.add[2]
      r = r * (1 - g) + NIGHT.top[0] * g; gg = gg * (1 - g) + NIGHT.top[1] * g; b = b * (1 - g) + NIGHT.top[2] * g
      // 등불·창문: 밝고 따뜻한(노랑·주황) 화소는 원래 빛을 남긴다 — 문턱 근처는 섞는다
      const warm = R - B
      const k = Math.max(0, Math.min(1, (lum - 175) / 40)) * Math.max(0, Math.min(1, (warm - 50) / 40))
      if (k > 0) glow++
      r = r * (1 - k) + Math.min(255, R * 1.04) * k; gg = gg * (1 - k) + G * k; b = b * (1 - k) + B * 0.9 * k
      o[i] = Math.max(0, Math.min(255, r)); o[i + 1] = Math.max(0, Math.min(255, gg)); o[i + 2] = Math.max(0, Math.min(255, b))
    }
  }
  await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out)
  console.log(JSON.stringify({ out, glowPx: glow, total: W * H }))
})()
