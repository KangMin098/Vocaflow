// art-src/game/tools/relight.cjs
// 빛 다시 비추기 시범(모션 지시 §2-1 · 정본 §8.4) — 같은 그림 한 장을 새벽·한낮·노을·밤으로.
// 깊이·노멀 추정 도구는 설치 승인 전이라 쓰지 않았다: 화소 색 행렬(색온도·채도·밝기) + 하늘 쪽(위)에서 내려오는 빛 그라데이션 + 밤의 물빛 반사 줄이기.
// 장면에서도 같은 값을 Pixi ColorMatrixFilter 로 쓸 수 있게 행렬을 relight.json 으로 함께 남긴다.
// 실행: node art-src/game/tools/relight.cjs [그림 경로(art-src/game 기준)]
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(ROOT, 'apps/web')] }))
const GAME = path.join(ROOT, 'art-src/game')
const SRC = path.join(GAME, process.argv[2] || 'G/island1-path-map.r3.png')
const OUT = path.join(GAME, 'relight')

// [곱 r,g,b] · 더함 · 채도 · 위쪽 빛 색과 세기
const LOOKS = {
  dawn: { mul: [1.04, 0.97, 0.92], add: [10, 4, 0], sat: 0.95, top: [255, 190, 160], topA: 0.22 },
  noon: { mul: [1.02, 1.02, 1.0], add: [0, 0, 0], sat: 1.08, top: [255, 255, 240], topA: 0.06 },
  sunset: { mul: [1.1, 0.88, 0.74], add: [12, 0, 0], sat: 1.05, top: [255, 140, 90], topA: 0.3 },
  night: { mul: [0.42, 0.5, 0.78], add: [4, 8, 26], sat: 0.7, top: [40, 50, 120], topA: 0.25 },
}

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const tiles = []
  for (const [name, L] of Object.entries(LOOKS)) {
    const out = Buffer.alloc(W * H * 3)
    for (let y = 0; y < H; y++) {
      const g = Math.max(0, 1 - y / (H * 0.7)) * L.topA
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 3
        let r = data[i], gg = data[i + 1], b = data[i + 2]
        const lum = 0.299 * r + 0.587 * gg + 0.114 * b
        r = lum + (r - lum) * L.sat; gg = lum + (gg - lum) * L.sat; b = lum + (b - lum) * L.sat
        r = r * L.mul[0] + L.add[0]; gg = gg * L.mul[1] + L.add[1]; b = b * L.mul[2] + L.add[2]
        // 밤: 밝은 크림 길은 달빛처럼 조금 남긴다(길이 밤에도 보인다)
        if (name === 'night' && lum > 200) { const k = (lum - 200) / 55; r += 40 * k; gg += 42 * k; b += 30 * k }
        r = r * (1 - g) + L.top[0] * g; gg = gg * (1 - g) + L.top[1] * g; b = b * (1 - g) + L.top[2] * g
        out[i] = Math.max(0, Math.min(255, r)); out[i + 1] = Math.max(0, Math.min(255, gg)); out[i + 2] = Math.max(0, Math.min(255, b))
      }
    }
    const file = path.join(OUT, `island1-${name}.png`)
    await sharp(out, { raw: { width: W, height: H, channels: 3 } }).png().toFile(file)
    tiles.push(await sharp(out, { raw: { width: W, height: H, channels: 3 } }).resize(768).png().toBuffer())
  }
  const th = Math.round((768 * H) / W)
  await sharp({ create: { width: 768 * 2, height: th * 2, channels: 3, background: '#ffffff' } })
    .composite(tiles.map((t, i) => ({ input: t, left: (i % 2) * 768, top: Math.floor(i / 2) * th })))
    .jpeg({ quality: 86 }).toFile(path.join(OUT, 'island1-relight-4up.jpg'))
  fs.writeFileSync(path.join(OUT, 'relight.json'), JSON.stringify({ source: path.relative(GAME, SRC).replace(/\\/g, '/'), method: 'color-matrix + top light gradient (no depth/normal tool)', looks: LOOKS }, null, 1))
  console.log('ok', Object.keys(LOOKS))
})()
