// art-src/game/tools/sea-nodisc.cjs
// 3차 지시 §4 — 바다 지도 배경(G/map-sea-bg7.png)의 민트색 빈 섬 자리 일곱을 둘레 바다 결로 메운다 → G/map-sea-bg7.r2.png.
// 자리마다 같은 크기의 바다 조각을 근처(가로 ±3.2r · 세로 ±6% 안)에서 고른다: 조각 안에 다른 자리(1.15r 까지)·점선 길(크림색 점)·책 가장자리가
// 가장 적게 들어가는 곳. 붙일 때 가장자리 8% 를 부드럽게 섞는다. 점선 길·물결·하늘·책은 그대로 — 섬 그림이 앉을 자리 좌표(sea7-slots)도 그대로다.
// 실행: node tools/sea-nodisc.cjs
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))
const GAME = path.resolve(__dirname, '..')
const fs = require('node:fs')
const src = fs.readFileSync(path.resolve(__dirname, '../../../apps/web/src/components/kids/papercut/game-art/sea7-slots.ts'), 'utf8')
const SLOTS = JSON.parse(src.slice(src.indexOf('= [') + 2).trim().replace(/;?\s*$/, ''))
;(async () => {
  const { data, info } = await sharp(path.join(GAME, 'G/map-sea-bg7.png')).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const px = (x, y) => (y * W + x) * 3
  // 피할 것: 자리(1.15r) · 크림색 점(밝고 노란 기) · 바다 밖(청록이 아닌 화소)
  const avoid = new Uint8Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = px(x, y), r = data[i], g = data[i + 1], b = data[i + 2]
    const cream = r > 200 && g > 190 && b < 200
    const notSea = !(g > r + 20 && b > r + 10)
    let inSlot = false
    for (const s of SLOTS) { const cx = (s.x / 100) * W, cy = (s.y / 100) * H, R = (s.r / 100) * W * 1.15; if ((x - cx) ** 2 + (y - cy) ** 2 < R * R) { inSlot = true; break } }
    avoid[y * W + x] = cream || notSea || inSlot ? 1 : 0
  }
  const out = Buffer.from(data)
  const report = []
  const R0 = (s) => Math.round((s.r / 100) * W * 1.13)
  const search = (s) => {
    const cx = Math.round((s.x / 100) * W), cy = Math.round((s.y / 100) * H), R = R0(s)
    let best = null
    for (let dy = -Math.round(H * 0.14); dy <= Math.round(H * 0.14); dy += 6) for (let dx = -Math.round(R * 5); dx <= Math.round(R * 5); dx += 6) {
      if (Math.abs(dx) < R * 1.9 && Math.abs(dy) < R * 1.9) continue
      const ox = cx + dx, oy = cy + dy
      if (ox - R < 0 || oy - R < 0 || ox + R >= W || oy + R >= H) continue
      let bad = 0
      for (let y = -R; y <= R; y += 3) for (let x = -R; x <= R; x += 3) if (x * x + y * y <= R * R && avoid[(oy + y) * W + (ox + x)]) bad++
      const score = bad * 10 + Math.abs(dy) * 0.8 + Math.abs(dx) * 0.05
      if (!best || score < best.score) best = { dx, dy, bad, score }
    }
    return { cx, cy, R, best }
  }
  const todo = [...SLOTS]
  // 쉬운 자리부터 메우고, 메운 자리는 다음 자리의 재료가 될 수 있게 피할 곳에서 뺀다
  while (todo.length) {
    const tries = todo.map((s) => ({ s, ...search(s) })).sort((a, b) => a.best.score - b.best.score)
    const { s, cx, cy, R, best } = tries[0]
    const feather = R * 0.12
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.sqrt(x * x + y * y)
      if (d > R) continue
      const k = d < R - feather ? 1 : (R - d) / feather
      const t = px(cx + x, cy + y), f = px(cx + best.dx + x, cy + best.dy + y)
      for (let c = 0; c < 3; c++) out[t + c] = Math.round(out[f + c] * k + out[t + c] * (1 - k))
    }
    const Rin = R * 0.97
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y < Rin * Rin) avoid[(cy + y) * W + (cx + x)] = 0
    report.push({ slot: s, donor: [best.dx, best.dy], badSamples: best.bad })
    todo.splice(todo.indexOf(s), 1)
  }
  await sharp(out, { raw: { width: W, height: H, channels: 3 } }).png().toFile(path.join(GAME, 'G/map-sea-bg7.r2.png'))
  console.log(JSON.stringify(report.map((r) => ({ x: r.slot.x, y: r.slot.y, donor: r.donor, bad: r.badSamples }))))
})()
