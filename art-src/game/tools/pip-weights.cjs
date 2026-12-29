// art-src/game/tools/pip-weights.cjs
// 핍 자세 그림마다 무게 지도(정본 §8.3 나 · 모션 지시 §2)를 색으로 나눠 만든다 — 손으로 다각형을 찍는 대신 같은 규칙을 모든 자세에 똑같이 쓴다.
//   머리(비니·방울·얼굴) · 깃(진한 산호색 깃 여섯) · 몸(노란 조끼·남색 바지) · 팔 · 꼬리 · 다리 · 눈 · 입.
//   피부 분홍은 목 줄(조끼 윗선) 위면 머리, 아래는 이어진 덩어리로 나눠 몸 옆으로 크게 뻗은 것 = 꼬리, 바지 아래 = 다리, 나머지 = 팔.
// 출력: art-src/game/rig/weights/<자세>.json(라벨 격자 48×48 + 기준점) · <자세>.check.png(겹쳐 보기)
//       apps/web/src/components/kids/papercut/motion/pip-weights.ts(생성물 — 장면이 쓰는 라벨 격자·기준점)
// 실행: node art-src/game/tools/pip-weights.cjs
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(ROOT, 'apps/web')] }))
const SRC = path.join(ROOT, 'art-src/game/B')
const OUT = path.join(ROOT, 'art-src/game/rig/weights')
const OUT_TS = path.join(ROOT, 'apps/web/src/components/kids/papercut/motion/pip-weights.ts')
const N = 48 // 라벨 격자
const POSES = fs.readdirSync(SRC).filter(f => /^pip-(pose-[a-z-]+|eyes-closed|mouth-[a-z])\.png$/.test(f)).map(f => f.replace('.png', ''))
const COLORS = { h: '#3a7bd5', g: '#e0483a', b: '#f2b705', a: '#8e44ad', t: '#16a085', l: '#7f8c8d', e: '#000000', m: '#ff00ff' }

function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  let h = 0
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  return [h, mx ? d / mx : 0, mx / 255]
}

async function one(pose) {
  const S = 384
  const { data } = await sharp(path.join(SRC, pose + '.png')).ensureAlpha().resize(S, S).raw().toBuffer({ resolveWithObject: true })
  const lab = new Array(S * S).fill('.')
  const kind = new Array(S * S).fill(null)
  for (let p = 0; p < S * S; p++) {
    const i = p * 4
    if (data[i + 3] < 128) continue
    const [h, s, v] = hsv(data[i], data[i + 1], data[i + 2])
    const y = Math.floor(p / S) / S
    if (v < 0.32 && s > 0.2 && h < 60) kind[p] = 'dark' // 눈·입(진한 밤색)
    else if (h >= 80 && h <= 170 && s > 0.3) kind[p] = 'green'
    else if (h >= 30 && h <= 62 && s > 0.45 && v > 0.6) kind[p] = y < 0.18 ? 'pom' : 'yellow'
    else if (h >= 200 && h <= 260 && v < 0.6) kind[p] = 'navy'
    else if ((h >= 330 || h <= 20) && s > 0.56 && v > 0.55) kind[p] = 'frill'
    else if ((h >= 330 || h <= 30) && v > 0.45) kind[p] = 'skin'
    else kind[p] = 'other'
  }
  const rows = (k) => { let a = S, b = -1, l = S, r = -1; for (let p = 0; p < S * S; p++) if (kind[p] === k) { const x = p % S, y = (p / S) | 0; a = Math.min(a, y); b = Math.max(b, y); l = Math.min(l, x); r = Math.max(r, x) } return { top: a, bottom: b, left: l, right: r } }
  const vest = rows('yellow'), shorts = rows('navy'), hat = rows('green')
  // 목 줄 = 노란 조끼가 그림 폭의 10% 넘게 처음 깔린 줄(목걸이 끈·볼 반사의 작은 노랑은 빼고)
  let neckY = vest.top
  for (let y = hat.bottom; y < S; y++) { let n = 0; for (let x = 0; x < S; x++) if (kind[y * S + x] === 'yellow') n++; if (n > S * 0.1) { neckY = y; break } }
  vest.top = neckY
  // 머리 = 목 줄 위의 피부·모자·방울·밤색 + 테두리 기타
  for (let p = 0; p < S * S; p++) {
    const y = (p / S) | 0
    const k = kind[p]
    if (!k) continue
    if (k === 'green' || k === 'pom') lab[p] = 'h'
    else if (k === 'frill') lab[p] = y < neckY + 10 ? 'g' : 'a'
    else if (k === 'yellow' || k === 'navy') lab[p] = 'b'
    else if (y < neckY) lab[p] = k === 'dark' ? 'e' : 'h'
  }
  // 목 줄 아래의 피부·기타 = 이어진 덩어리로 꼬리·다리·팔
  const seen = new Uint8Array(S * S)
  const blobs = []
  for (let p = 0; p < S * S; p++) {
    if (seen[p] || !kind[p] || lab[p] !== '.') continue
    const st = [p]; seen[p] = 1; const px = []
    while (st.length) {
      const q = st.pop(); px.push(q)
      const x = q % S
      for (const r of [q - 1, q + 1, q - S, q + S]) if (r >= 0 && r < S * S && !seen[r] && kind[r] && lab[r] === '.' && Math.abs((r % S) - x) <= 1) { seen[r] = 1; st.push(r) }
    }
    let sx = 0, sy = 0, l = S, rr = 0
    for (const q of px) { sx += q % S; sy += (q / S) | 0; l = Math.min(l, q % S); rr = Math.max(rr, q % S) }
    blobs.push({ px, cx: sx / px.length, cy: sy / px.length, l, r: rr })
  }
  const bodyMid = (vest.left + vest.right) / 2
  const halfVest = (vest.right - vest.left) / 2
  // 꼬리: 몸 옆으로 가장 멀리 뻗은 큰 덩어리(넓이 상위)
  const big = blobs.filter(b => b.px.length > 300)
  const tail = big.filter(b => b.cy < shorts.bottom).sort((a, b) => Math.abs(b.cx - bodyMid) * b.px.length - Math.abs(a.cx - bodyMid) * a.px.length)[0]
  for (const b of blobs) {
    const L = b === tail && Math.abs(b.cx - bodyMid) > halfVest * 0.9 ? 't' : b.cy > shorts.bottom - 4 ? 'l' : b.px.length < 40 ? 'b' : 'a'
    for (const q of b.px) lab[q] = L
  }
  // 눈·입: 머리 안 밤색 덩어리 — 둥근 둘 = 눈, 가로로 긴 하나 = 입
  const dark = []
  const seen2 = new Uint8Array(S * S)
  for (let p = 0; p < S * S; p++) {
    if (lab[p] !== 'e' || seen2[p]) continue
    const st = [p]; seen2[p] = 1; const px = []
    while (st.length) { const q = st.pop(); px.push(q); const x = q % S; for (const r of [q - 1, q + 1, q - S, q + S]) if (r >= 0 && r < S * S && !seen2[r] && lab[r] === 'e' && Math.abs((r % S) - x) <= 1) { seen2[r] = 1; st.push(r) } }
    let l = S, r = 0, t = S, bt = 0, sx = 0, sy = 0
    for (const q of px) { const x = q % S, y = (q / S) | 0; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); bt = Math.max(bt, y); sx += x; sy += y }
    if (px.length >= 12) dark.push({ n: px.length, cx: sx / px.length, cy: sy / px.length, w: r - l + 1, h: bt - t + 1, px })
  }
  const mouth = dark.filter(d => d.w > d.h * 1.8).sort((a, b) => b.n - a.n)[0]
  const eyes = dark.filter(d => d !== mouth && d.w <= d.h * 1.8).sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => a.cx - b.cx)
  if (mouth) for (const q of mouth.px) lab[q] = 'm'
  for (const d of dark) if (d !== mouth && !eyes.includes(d)) for (const q of d.px) lab[q] = 'h'
  // 발 = 알파 아래 끝 가운데 · 머리 가운데 = 머리 라벨 무게중심
  let fy = 0; for (let p = 0; p < S * S; p++) if (kind[p]) fy = Math.max(fy, (p / S) | 0)
  let fxs = 0, fn = 0; for (let x = 0; x < S; x++) for (let y = fy - 6; y <= fy; y++) if (kind[y * S + x]) { fxs += x; fn++ }
  let hx = 0, hy = 0, hn = 0; for (let p = 0; p < S * S; p++) if (lab[p] === 'h' || lab[p] === 'e' || lab[p] === 'm') { hx += p % S; hy += (p / S) | 0; hn++ }
  const pc = v => +((v / S) * 100).toFixed(1)
  const tailRoot = tail ? (() => { let best = null; for (const q of tail.px) { const x = q % S; const d = Math.abs(x - bodyMid); if (!best || d < best.d) best = { d, x, y: (q / S) | 0 } } return [pc(best.x), pc(best.y)] })() : null
  const anchors = {
    feet: [pc(fxs / Math.max(1, fn)), pc(fy)],
    neck: [pc(bodyMid), pc(neckY)],
    head: [pc(hx / hn), pc(hy / hn)],
    hatTop: [pc((hat.left + hat.right) / 2), pc(hat.top)],
    eyes: eyes.map(e => ({ x: pc(e.cx), y: pc(e.cy), w: pc(e.w), h: pc(e.h) })),
    mouth: mouth ? { x: pc(mouth.cx), y: pc(mouth.cy), w: pc(mouth.w), h: pc(mouth.h) } : null,
    tailRoot,
  }
  // 48×48 라벨 격자(칸 안 최다 라벨, 빈칸 '.')
  const grid = []
  const cell = S / N
  for (let gy = 0; gy < N; gy++) {
    let row = ''
    for (let gx = 0; gx < N; gx++) {
      const cnt = {}
      for (let y = Math.floor(gy * cell); y < Math.floor((gy + 1) * cell); y++) for (let x = Math.floor(gx * cell); x < Math.floor((gx + 1) * cell); x++) { const L = lab[y * S + x]; if (L !== '.') cnt[L] = (cnt[L] || 0) + 1 }
      const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]
      row += best && best[1] > cell * cell * 0.25 ? (best[0] === 'e' || best[0] === 'm' ? 'h' : best[0]) : '.'
    }
    grid.push(row)
  }
  const counts = {}; for (const L of lab) if (L !== '.') counts[L] = (counts[L] || 0) + 1
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, pose + '.json'), JSON.stringify({ pose, source: `B/${pose}.png`, grid: N, labels: { h: 'head', g: 'gills', b: 'body', a: 'arm', t: 'tail', l: 'leg' }, anchors, rows: grid }, null, 1))
  // 겹쳐 보기
  const ov = Buffer.alloc(S * S * 4)
  for (let p = 0; p < S * S; p++) {
    const L = lab[p]; if (L === '.') continue
    const c = COLORS[L]; ov[p * 4] = parseInt(c.slice(1, 3), 16); ov[p * 4 + 1] = parseInt(c.slice(3, 5), 16); ov[p * 4 + 2] = parseInt(c.slice(5, 7), 16); ov[p * 4 + 3] = 150
  }
  const base = await sharp(path.join(SRC, pose + '.png')).resize(S, S).flatten({ background: '#ffffff' }).png().toBuffer()
  const ovPng = await sharp(ov, { raw: { width: S, height: S, channels: 4 } }).png().toBuffer()
  await sharp(base).composite([{ input: ovPng }]).png().toFile(path.join(OUT, pose + '.check.png'))
  return { pose, anchors, grid, counts, eyes: eyes.length, mouth: !!mouth, tail: !!tail }
}

;(async () => {
  const all = []
  for (const p of POSES) all.push(await one(p))
  fs.writeFileSync(OUT_TS, `// apps/web/src/components/kids/papercut/motion/pip-weights.ts
// 생성물 — art-src/game/tools/pip-weights.cjs 가 핍 자세 그림에서 색으로 나눈 무게 지도. 손으로 고치지 않는다.
// rows: ${N}×${N} 라벨(h 머리 · g 깃 · b 몸 · a 팔 · t 꼬리 · l 다리 · . 빈칸) · anchors: 그림 % 좌표.
export type PipAnchors = { feet: [number, number]; neck: [number, number]; head: [number, number]; hatTop: [number, number]; eyes: { x: number; y: number; w: number; h: number }[]; mouth: { x: number; y: number; w: number; h: number } | null; tailRoot: [number, number] | null }
export type PipWeights = { rows: readonly string[]; anchors: PipAnchors }
export const PIP_WEIGHT_GRID = ${N}
export const PIP_WEIGHTS: Record<string, PipWeights> = ${JSON.stringify(Object.fromEntries(all.map(a => [a.pose, { rows: a.grid, anchors: a.anchors }])))}
`)
  console.log(JSON.stringify(all.map(a => ({ pose: a.pose, eyes: a.eyes, mouth: a.mouth, tail: a.tail, feet: a.anchors.feet, neck: a.anchors.neck, counts: a.counts }))))
})()
