// art-src/game/W2/key.mjs
// 18회차 덧붙임 — 섬 2 낱말 그림 큰 판(한 변 1024 이상 · 투명 배경).
//   움직임 공장이 낱말 시트(words-NN.webp · 칸 200px)를 오려 장면에 크게 쓰면 흐리다 → 같은 그림을 ChatGPT 웹이 한 장씩 크게 다시 그린다
//   (참조 = 그 낱말의 시트 칸을 512 로 키운 그림 · 바탕 순자홍 #FF00FF). 이 도구가 바탕을 지워 투명 PNG 로 만든다.
//   키: 순자홍까지 색 거리(< 40 투명 · > 100 불투명 · 사이는 비례) · 반투명 화소는 자홍 기운을 걷어 낸다(g 를 올리지 않고 r·b 를 g 쪽으로).
//   출력: 내용 상자에 맞춰 자른 뒤 네 변 6% 여백 · 긴 변이 1024 보다 작으면 거절(원본 해상도가 작으면 키우지 않는다).
// 사용(art-src/game 에서): node W2/key.mjs <원본 png> <출력 png>
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
const [src, out] = process.argv.slice(2)

const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const { width: W, height: H } = info
let x0 = W, y0 = H, x1 = -1, y1 = -1
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4
  const r = data[i], g = data[i + 1], b = data[i + 2]
  const d = Math.hypot(255 - r, g, 255 - b)
  const a = d < 40 ? 0 : d > 100 ? 255 : Math.round(255 * (d - 40) / 60)
  data[i + 3] = a
  if (a === 0) { data[i] = data[i + 1] = data[i + 2] = 0; continue }
  if (a < 255) { const t = g + 30; data[i] = Math.min(r, t); data[i + 2] = Math.min(b, t) }
  if (a > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
}
if (x1 < 0) { console.log(JSON.stringify({ ok: false, error: 'empty' })); process.exit(1) }
const cw = x1 - x0 + 1, ch = y1 - y0 + 1
// 생성기는 정사각 1024 를 주므로 여백을 더하면 한 변이 1024 를 조금 밑돈다 → 1.25 배까지만 키워 1024 에 맞추고, 그보다 작으면 거절(흐려진다)
const side0 = Math.max(cw, ch) * 1.12
const up = Math.max(1, 1024 / side0)
const res = { src, out, source: [W, H], content: [cw, ch], upscale: +up.toFixed(3) }
if (up > 1.25) { console.log(JSON.stringify({ ok: false, error: 'too small', ...res })); process.exit(1) }
const sw = Math.round(cw * up), sh = Math.round(ch * up), side = Math.max(1024, Math.round(side0 * up))
const keyed = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: cw, height: ch }).resize(sw, sh, { kernel: 'lanczos3' }).png().toBuffer()
res.side = side
await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: keyed, left: Math.round((side - sw) / 2), top: Math.round((side - sh) / 2) }]).png().toFile(out)
// 가장자리 검사: 투명 이웃이 있는 불투명 화소 중 자홍 기운(r > g+60 · b > g+60)이 남은 비율
const { data: o, info: oi } = await sharp(out).raw().toBuffer({ resolveWithObject: true })
let edge = 0, mag = 0
for (let y = 1; y < oi.height - 1; y++) for (let x = 1; x < oi.width - 1; x++) {
  const i = (y * oi.width + x) * 4
  if (o[i + 3] < 128) continue
  let e = false
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (o[((y + dy) * oi.width + x + dx) * 4 + 3] < 128) e = true
  if (!e) continue
  edge++
  if (o[i] > o[i + 1] + 60 && o[i + 2] > o[i + 1] + 60) mag++
}
console.log(JSON.stringify({ ok: true, ...res, edge, magenta_edge: mag, magenta_pct: +(100 * mag / Math.max(1, edge)).toFixed(2) }))
