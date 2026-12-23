// art-src/game/tools/mouth-onto-idle.cjs
// 입 모양 그림(생성본)의 입만 떼어 기본 자세(idle) 얼굴에 붙인다 — 생성본은 몸 위치·아가미가 idle 과 조금씩 달라 통째로 바꾸면 입이 바뀔 때마다 몸이 튄다(7차 판정).
//  1) idle 의 웃는 입(얼굴 창 안 어두운 덩이)을 지운다: 입 바로 위 맨 얼굴 화소로 덮고 가장자리는 부드럽게.
//  2) 생성본의 입(같은 방식으로 찾은 어두운 덩이 + 2화소 테)을 idle 입 중심에 맞춰 붙인다.
//  얼굴 창은 두 눈 사이·아래(눈은 창 밖)로 잡는다. 몸·아가미·꼬리는 idle 그대로라 겹침률은 1.
// 실행: node tools/mouth-onto-idle.cjs <idle.png> <입 생성본.png> <출력.png>
// 알파 0 화소의 RGB 는 0 으로 둔다(확대·축소 때 옛 색이 비치지 않게).
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))

const load = async f => { const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, W: info.width, H: info.height } }
const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]

/** 얼굴 창 안 어두운 화소 중 가장 큰 연결 덩이 — 입 */
function mouthBlob(img, win, fill) {
  const { d, W } = img
  const dark = new Set()
  for (let y = win.y0; y < win.y1; y++) for (let x = win.x0; x < win.x1; x++) {
    const i = (y * W + x) * 4
    if (d[i + 3] > 200 && lum(d, i) < 95) dark.add(y * W + x)
  }
  const seen = new Set(); let best = []
  for (const s of dark) {
    if (seen.has(s)) continue
    const comp = []; const st = [s]; seen.add(s)
    while (st.length) { const p = st.pop(); comp.push(p); for (const q of [p - 1, p + 1, p - W, p + W]) if (dark.has(q) && !seen.has(q)) { seen.add(q); st.push(q) } }
    if (comp.length > best.length) best = comp
  }
  // 벌린 입 속(혀 등)도 입이다 — 혀가 아랫입술에 닿아 구멍이 닫히지 않으므로, 줄마다 덩이의 왼끝~오른끝을 채운다(입은 볼록한 모양)
  if (fill) {
    const rows = new Map()
    for (const p of best) { const x = p % W, y = (p / W) | 0; const r = rows.get(y); if (!r) rows.set(y, [x, x]); else { r[0] = Math.min(r[0], x); r[1] = Math.max(r[1], x) } }
    const inB = new Set(best)
    for (const [y, [l, r]] of rows) for (let x = l; x <= r; x++) { const q = y * W + x; if (!inB.has(q)) { inB.add(q); best.push(q) } }
    // 혀가 어두운 테 아래로 나오면 줄 채움이 못 닿는다 — 덩이에서 얼굴 분홍과 색이 다른 이웃으로 자란다(상자 + 20화소 안)
    let bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1
    for (const p of best) { const x = p % W, y = (p / W) | 0; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y) }
    const ring = []
    for (let y = by0 - 30; y <= by1 + 30; y += 3) for (const x of [bx0 - 30, bx1 + 30]) ring.push((y * W + x) * 4)
    const med = c => { const v = ring.map(i => img.d[i + c]).sort((a, b) => a - b); return v[v.length >> 1] }
    const face = [med(0), med(1), med(2)]
    const far = i => Math.hypot(img.d[i] - face[0], img.d[i + 1] - face[1], img.d[i + 2] - face[2]) > 45
    const st = [...best]
    while (st.length) {
      const p = st.pop(); const x = p % W, y = (p / W) | 0
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < bx0 - 20 || nx > bx1 + 20 || ny < by0 - 20 || ny > by1 + 20) continue
        const q = ny * W + nx
        if (!inB.has(q) && img.d[q * 4 + 3] > 200 && far(q * 4)) { inB.add(q); best.push(q); st.push(q) }
      }
    }
  }
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, sx = 0, sy = 0
  for (const p of best) { const x = p % W, y = (p / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x; sy += y }
  return { px: best, box: { x0, y0, x1, y1 }, cx: sx / best.length, cy: sy / best.length }
}

/** 덩이에서 r 화소까지의 거리 지도(체비쇼프) — 부드러운 테용 */
function distMap(px, W, H, r) {
  const dist = new Float32Array(W * H).fill(Infinity)
  for (const p of px) { const x = p % W, y = (p / W) | 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const q = (y + dy) * W + (x + dx); const dd = Math.hypot(dx, dy); if (dd < dist[q]) dist[q] = dd } }
  return dist
}

;(async () => {
  const [idleF, mouthF, outF] = process.argv.slice(2)
  const idle = await load(idleF), src = await load(mouthF)
  const { W, H } = idle
  const sc = W / 1254
  const win = { x0: Math.round(560 * sc), x1: Math.round(735 * sc), y0: Math.round(480 * sc), y1: Math.round(610 * sc) }
  const sm = mouthBlob(idle, win)
  const srcScale = src.W / W
  const winS = { x0: Math.round(win.x0 * srcScale), x1: Math.round(win.x1 * srcScale), y0: Math.round(win.y0 * srcScale), y1: Math.round(win.y1 * srcScale) }
  const mo = mouthBlob(src, winS, true)
  if (sm.px.length < 50 || mo.px.length < 30) throw new Error(`입을 못 찾음 idle=${sm.px.length} src=${mo.px.length}`)
  const out = Buffer.from(idle.d)

  // 1) 웃는 입 지우기 — 위쪽 맨 얼굴(입 높이 + 여유만큼 위)에서 화소를 빌려 온다
  const lift = Math.round((sm.box.y1 - sm.box.y0) + 22 * sc)
  const eraseR = Math.round(6 * sc)
  const de = distMap(sm.px, W, H, eraseR)
  for (let i = 0; i < W * H; i++) {
    if (!(de[i] <= eraseR)) continue
    const a = de[i] <= eraseR - 2 ? 1 : (eraseR - de[i]) / 2
    const j = i - lift * W
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(out[i * 4 + c] * (1 - a) + idle.d[j * 4 + c] * a)
  }

  // 2) 생성본 입을 idle 입 중심에 — 웃는 입은 아래로 휜 선이라 중심을 덩이 상자 가운데로 잡는다
  const tcx = (sm.box.x0 + sm.box.x1) / 2, tcy = (sm.box.y0 + sm.box.y1) / 2
  const scx = (mo.box.x0 + mo.box.x1) / 2, scy = (mo.box.y0 + mo.box.y1) / 2
  const pasteR = Math.round(2 * sc) + 1
  const dm = distMap(mo.px, src.W, src.H, pasteR)
  for (let y = 0; y < src.H; y++) for (let x = 0; x < src.W; x++) {
    const i = y * src.W + x
    if (!(dm[i] <= pasteR)) continue
    const a = dm[i] <= 0.5 ? 1 : Math.max(0, 1 - dm[i] / pasteR)
    const tx = Math.round(tcx + (x - scx) / srcScale), ty = Math.round(tcy + (y - scy) / srcScale)
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue
    const t = (ty * W + tx) * 4
    for (let c = 0; c < 3; c++) out[t + c] = Math.round(out[t + c] * (1 - a) + src.d[i * 4 + c] * a)
  }
  for (let i = 0; i < W * H; i++) if (out[i * 4 + 3] === 0) out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 0
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(outF)
  console.log(JSON.stringify({ out: outF, idleMouth: { n: sm.px.length, box: sm.box }, srcMouth: { n: mo.px.length, box: mo.box }, lift }))
})().catch(e => { console.error(e.message); process.exit(1) })
