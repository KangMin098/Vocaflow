// art-src/game/tools/sea-slots.cjs
// 바다 지도 배경(G/map-sea-bg7.png)의 빈 섬 자리 일곱을 잰다(ROUND2 §3) — 자리 하나의 가운데 색을 기준으로 평평한 밝은 물빛 면을 가려내고,
// 이어진 덩어리 중 큰 일곱의 중심·반지름을 쓴다. 차례는 그림의 점선 길 차례(왼쪽 → 오른쪽).
// 출력: apps/web/src/components/kids/papercut/game-art/sea7-slots.ts(생성물) + art-src/game/G/map-sea-bg7-check.png
// 실행: node art-src/game/tools/sea-slots.cjs [기준점 x,y]
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(ROOT, 'apps/web')] }))
const SRC = path.join(ROOT, 'art-src/game/G/map-sea-bg7.png')
const OUT_TS = path.join(ROOT, 'apps/web/src/components/kids/papercut/game-art/sea7-slots.ts')
const OUT_PNG = path.join(ROOT, 'art-src/game/G/map-sea-bg7-check.png')
const [sx, sy] = (process.argv[2] || '229,650').split(',').map(Number)

;(async () => {
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const at = (x, y) => (y * W + x) * 3
  // 기준색 = 기준점 둘레 9×9 평균
  let ref = [0, 0, 0]
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const i = at(sx + dx, sy + dy); ref = ref.map((v, k) => v + data[i + k] / 81) }
  const tol = 22
  const mask = new Uint8Array(W * H)
  for (let p = 0; p < W * H; p++) { const i = p * 3; if (Math.hypot(data[i] - ref[0], data[i + 1] - ref[1], data[i + 2] - ref[2]) < tol) mask[p] = 1 }
  // 이어진 덩어리(4-이웃)
  const label = new Int32Array(W * H)
  const blobs = []
  let next = 1
  for (let p = 0; p < W * H; p++) {
    if (!mask[p] || label[p]) continue
    const stack = [p]; label[p] = next
    let n = 0, sxs = 0, sys = 0, minx = W, maxx = 0, miny = H, maxy = 0
    while (stack.length) {
      const q = stack.pop(); const x = q % W, y = (q / W) | 0
      n++; sxs += x; sys += y; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y)
      for (const r of [q - 1, q + 1, q - W, q + W]) if (r >= 0 && r < W * H && mask[r] && !label[r] && Math.abs((r % W) - x) <= 1) { label[r] = next; stack.push(r) }
    }
    blobs.push({ n, cx: sxs / n, cy: sys / n, w: maxx - minx, h: maxy - miny })
    next++
  }
  const slots = blobs.sort((a, b) => b.n - a.n).slice(0, 7).sort((a, b) => a.cx - b.cx)
  const eighth = blobs.sort((a, b) => b.n - a.n)[7]
  const r = (b) => Math.sqrt(b.n / Math.PI)
  const pct = (b) => ({ x: +((b.cx / W) * 100).toFixed(2), y: +((b.cy / H) * 100).toFixed(2), r: +((r(b) / W) * 100).toFixed(2), fill: +(b.n / (Math.PI * (b.w / 2) * (b.h / 2))).toFixed(2) })
  fs.writeFileSync(OUT_TS, `// apps/web/src/components/kids/papercut/game-art/sea7-slots.ts
// 생성물 — art-src/game/tools/sea-slots.cjs 가 바다 지도 배경(map-sea-bg7, ${W}×${H})의 빈 섬 자리 일곱에서 잰 값. 손으로 고치지 않는다.
// x·y: 가운데(그림 %) · r: 같은 넓이 원의 반지름(그림 너비 %) · fill: 둘레 타원 대비 채움(원에 가까울수록 1).
// 차례 = 그림의 점선 길 차례(섬 1 → 섬 6 → 열린 바다).
export const SEA7_ASPECT = ${W} / ${H}
export const SEA7_SLOTS: readonly { x: number; y: number; r: number; fill: number }[] = ${JSON.stringify(slots.map(pct))}
`)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${slots.map((b, i) => `<circle cx="${b.cx}" cy="${b.cy}" r="${r(b)}" fill="none" stroke="#e0483a" stroke-width="5"/><text x="${b.cx}" y="${b.cy + 18}" font-size="56" text-anchor="middle" fill="#2a2340">${i + 1}</text>`).join('')}</svg>`
  await sharp(SRC).composite([{ input: Buffer.from(svg) }]).png().toFile(OUT_PNG)
  console.log(JSON.stringify({ ref: ref.map(Math.round), slots: slots.map(pct), eighthBlobPx: eighth?.n ?? 0, smallestSlotPx: Math.min(...slots.map(s => s.n)) }))
})()
