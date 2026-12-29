// art-src/game/tools/sea-route-slots.cjs
// 3차 §4 — 빈 물자리(원판) 없는 바다 배경(G/map-sea-bg7.r3.png)에서 섬 자리 일곱을 잰다.
// 원판이 없으므로 그림에 그려진 크림색 점선 길을 따라간다: 작고 둥근 크림 점(물마루 흰 조각은 길쭉해서 뺀다)을 찾아
// 왼쪽 끝에서부터 가까운 점을 이어 길 차례를 만들고, 길 길이를 여섯 등분한 일곱 점(양 끝 포함)을 자리로 쓴다.
// 출력: apps/web/src/components/kids/papercut/game-art/sea7-slots.ts(생성물) + art-src/game/G/map-sea-bg7.r3-check.png
// 실행: node art-src/game/tools/sea-route-slots.cjs [원본=G/map-sea-bg7.r3.png] [반지름% = 6.75]
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(ROOT, 'apps/web')] }))
const REL = process.argv[2] || 'G/map-sea-bg7.r3.png'
const R = Number(process.argv[3] || 6.75)
const SRC = path.join(ROOT, 'art-src/game', REL)
const OUT_TS = path.join(ROOT, 'apps/web/src/components/kids/papercut/game-art/sea7-slots.ts')
const OUT_PNG = path.join(ROOT, 'art-src/game', REL.replace(/\.png$/, '-check.png'))

;(async () => {
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const cream = (i) => data[i] > 215 && data[i + 1] > 210 && data[i + 2] > 170 && data[i] - data[i + 2] < 70
  // 바다 면만(하늘·책 가장자리 제외): 세로 20%~85%, 가로 3%~97%
  const y0 = Math.round(H * 0.2), y1 = Math.round(H * 0.85), x0 = Math.round(W * 0.03), x1 = Math.round(W * 0.97)
  const seen = new Uint8Array(W * H)
  const dots = []
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const p = y * W + x
    if (seen[p] || !cream(p * 3)) continue
    const stack = [p]; seen[p] = 1
    let n = 0, sx = 0, sy = 0, mnx = x, mxx = x, mny = y, mxy = y
    while (stack.length) {
      const q = stack.pop(), qx = q % W, qy = (q - qx) / W
      n++; sx += qx; sy += qy
      if (qx < mnx) mnx = qx; if (qx > mxx) mxx = qx; if (qy < mny) mny = qy; if (qy > mxy) mxy = qy
      for (const d of [-1, 1, -W, W]) {
        const r = q + d, rx = r % W, ry = (r - rx) / W
        if (rx < x0 || rx >= x1 || ry < y0 || ry >= y1 || seen[r] || !cream(r * 3)) continue
        seen[r] = 1; stack.push(r)
      }
    }
    const bw = mxx - mnx + 1, bh = mxy - mny + 1
    // 둥근 작은 점: 넓이 15~220, 가로세로 비 ≤ 1.6, 상자 채움 ≥ 0.5
    if (n >= 15 && n <= 220 && Math.max(bw, bh) / Math.min(bw, bh) <= 1.6 && n / (bw * bh) >= 0.5) dots.push({ x: sx / n, y: sy / n })
  }
  if (dots.length < 20) throw new Error(`route dots too few: ${dots.length}`)
  // 길 차례: 가장 왼쪽 점에서 가까운 점을 차례로(한 번에 너무 멀면 끊긴 것 — 그 점은 버린다)
  const left = dots.reduce((a, b) => (b.x < a.x ? b : a))
  const route = [left], rest = new Set(dots.filter((d) => d !== left))
  const gap = []
  while (rest.size) {
    const c = route[route.length - 1]
    let best = null, bd = Infinity
    for (const d of rest) { const dd = Math.hypot(d.x - c.x, d.y - c.y); if (dd < bd) { bd = dd; best = d } }
    if (bd > W * 0.06) break
    gap.push(bd); route.push(best); rest.delete(best)
  }
  const cum = [0]
  for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y))
  const L = cum[cum.length - 1]
  const slots = []
  for (let k = 0; k < 7; k++) {
    const s = (L * k) / 6
    let i = cum.findIndex((c) => c >= s); if (i <= 0) i = Math.max(1, i)
    const t = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1])
    const x = route[i - 1].x + (route[i].x - route[i - 1].x) * t, y = route[i - 1].y + (route[i].y - route[i - 1].y) * t
    slots.push({ x: +((x / W) * 100).toFixed(2), y: +((y / H) * 100).toFixed(2), r: R, fill: 1 })
  }
  const ts = `// apps/web/src/components/kids/papercut/game-art/sea7-slots.ts
// 생성물 — art-src/game/tools/sea-route-slots.cjs 가 바다 지도 배경(${path.basename(REL)}, ${W}×${H})의 점선 길을 따라 잰 섬 자리 일곱. 손으로 고치지 않는다.
// 3차 §4: 배경에 빈 물자리(원판)가 없다 — 길 길이를 여섯 등분한 일곱 점(양 끝 포함). x·y: 가운데(그림 %) · r: 섬 반지름(그림 너비 %, 2차 실측값 유지) · fill: 1.
// 차례 = 그림의 점선 길 차례(섬 1 → 섬 6 → 열린 바다).
export const SEA7_ASPECT = ${W} / ${H}
export const SEA7_SLOTS: readonly { x: number; y: number; r: number; fill: number }[] = ${JSON.stringify(slots)}
`
  fs.writeFileSync(OUT_TS, ts)
  // 확인 그림: 점(노랑) · 자리 원(빨강)
  let svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">`
  for (const d of route) svg += `<circle cx="${d.x}" cy="${d.y}" r="5" fill="#ff0"/>`
  for (const s of slots) svg += `<circle cx="${(s.x / 100) * W}" cy="${(s.y / 100) * H}" r="${(s.r / 100) * W}" fill="none" stroke="#f00" stroke-width="5"/>`
  svg += '</svg>'
  await sharp(SRC).composite([{ input: Buffer.from(svg) }]).png().toFile(OUT_PNG)
  console.log(JSON.stringify({ dots: dots.length, routeDots: route.length, dropped: rest.size, routeLen: Math.round(L), maxGap: Math.round(Math.max(...gap)), slots }))
})()
