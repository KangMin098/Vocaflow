// art-src/game/cutout/assemble-animal.mjs
// 18회차 — 낱말 동물 여덟(horse·cow·bird·fish·mouse·cat·dog·bear)의 조각을 핍과 같은 꼴(rig.json)로 맞춘다.
//   조각 판 한 장(같은 축척)에서 cut.mjs 로 자른 조각 → 몸 상자 비율로 붙일 자리를 정하고, 이음 원(topDisc)의 중심을 관절점에 둔다.
//   출력: 조각 PNG(최종 크기) · rig.json(크기·중심·회전·겹·부모·관절점) · _assembled.png · _pieces.png
//   얼굴 겹(눈 감기·입)은 아직 없다 — 눈은 머리 조각에 그려져 있다(face_sets 없음).
// 사용(art-src/game 에서): node cutout/assemble-animal.mjs <animal> [pieces dir] [out dir]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
const CANVAS = 2006 // 핍과 같은 캔버스
const LONG = 1600 // 긴 변(키 또는 몸길이) = 화면 표시의 2배 기준

// 네 다리 이름(판 순서: 앞-가까운 · 앞-먼 · 뒤-가까운 · 뒤-먼)
const LEGS = ['front-near', 'front-far', 'back-near', 'back-far']
const quad = (o = {}) => ({
  pieces: ['head', 'body', 'tail', ...LEGS.map((l) => `leg-upper-${l}`), ...LEGS.map((l) => `leg-lower-${l}`)],
  parts: {
    head: { at: o.head ?? [-0.42, -0.38], anchor: o.headAnchor ?? [0.28, 0.28], z: o.headZ ?? 7 },
    tail: { at: o.tail ?? [0.47, -0.25], anchor: o.tailAnchor ?? [-0.42, 0.35], z: 4 },
    ...Object.fromEntries(LEGS.map((l) => {
      const front = l.startsWith('front'), near = l.endsWith('near')
      const x = (front ? -1 : 1) * (o.legX ?? 0.3) + (near ? 0 : (o.farShift ?? 0.07))
      return [`leg-upper-${l}`, { at: [x, o.legY ?? 0.22], anchor: 'disc', z: near ? 6 : 2 }]
    })),
    ...Object.fromEntries(LEGS.map((l) => [`leg-lower-${l}`, { knee: `leg-upper-${l}`, z: l.endsWith('near') ? 6.5 : 2.5 }])),
  },
})

export const ANIMALS = {
  horse: quad({ headZ: 4.5, head: [-0.27, -0.18], headAnchor: [0.12, 0.45], tail: [0.46, -0.36], tailAnchor: [-0.38, -0.42] }),
  cow: quad({ head: [-0.3, -0.22], headAnchor: [0.3, 0.3], tail: [0.44, -0.38], tailAnchor: [-0.38, -0.45] }),
  cat: quad(),
  dog: quad(),
  bear: quad({ tail: [0.48, -0.15], legX: 0.28 }),
  mouse: quad({ head: [-0.36, -0.08], headAnchor: [0.32, 0.22], tail: [0.48, 0.05], tailAnchor: [-0.45, 0.3] }),
  bird: {
    pieces: ['body', 'wing-near', 'wing-far', 'tail', 'leg-l', 'leg-r'],
    parts: {
      'wing-near': { at: [0.18, 0.08], anchor: [-0.3, -0.35], z: 6 },
      'wing-far': { at: [0.12, -0.12], anchor: [-0.3, -0.35], z: 2 },
      tail: { at: [0.45, 0.1], anchor: [-0.4, 0], z: 1 },
      'leg-l': { at: [-0.1, 0.42], anchor: 'disc', z: 1.5 },
      'leg-r': { at: [0.1, 0.42], anchor: 'disc', z: 1.5 },
    },
  },
  fish: {
    pieces: ['body', 'tail', 'fin-back', 'fin-side', 'fin-belly'],
    parts: {
      tail: { at: [0.47, 0], anchor: [-0.42, 0], z: 4 },
      'fin-back': { at: [-0.02, -0.3], anchor: [-0.32, 0.2], z: 4 },
      'fin-side': { at: [-0.05, 0.12], anchor: [-0.35, -0.3], z: 6 },
      'fin-belly': { at: [0.05, 0.32], anchor: [0, -0.3], z: 4 },
    },
  },
}

const contentOf = async (f) => { const m = await sharp(f).metadata(); return { w: m.width / 1.2, h: m.height / 1.2, W: m.width, H: m.height } }
// 조각 위쪽 이음 원(assemble-friend 와 같은 규칙): 위 40% 줄 중 가장 넓은 줄 = 지름 · 캔버스 중심 기준 (cx, cy)
async function topDisc(f) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H } = info
  let y0 = -1, y1 = -1
  for (let y = 0; y < H && y0 < 0; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 128) { y0 = y; break }
  for (let y = H - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 128) { y1 = y; break }
  let best = { w: 0, x: 0 }
  for (let y = y0; y < y0 + (y1 - y0) * 0.4; y++) {
    let a = -1, b = -1
    for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 128) { if (a < 0) a = x; b = x }
    if (a >= 0 && b - a > best.w) best = { w: b - a + 1, x: (a + b) / 2 }
  }
  return { d: best.w, cx: best.x - W / 2, cy: y0 + best.w / 2 - H / 2, len: y1 - y0 + 1 }
}

// 1차 판정(18회차): 반투명 가장자리 화소에 청록 바탕이 섞여(43~61%) 흰 바탕에서 초록 실선이 보였다 →
//   (1) 알파 < 250 인 화소의 색을 반경 2 안 불투명 화소 평균으로 바꾸고 (2) 남은 청록 기운을 깎는다(assemble-symbol 과 같은 규칙).
// cyanish: 몸 색이 하늘색·파랑인 동물(bird) — (2) 청록 눌러 줄이기와 (3) 청록 가장자리 바꾸기가 제 몸 색을 회색으로 만든다 → 건너뛰고 (4) 띠 다시 칠하기만 쓴다
const CYANISH = new Set(['bird'])
export function decontaminate(px, W, H, cyanish = false, ring = 3) {
  const src = Buffer.from(px)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, a = src[i + 3]
    if (a === 0) { px[i] = px[i + 1] = px[i + 2] = 0; continue }
    if (a < 250) {
      let r = 0, g = 0, b = 0, n = 0
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue
        const j = (yy * W + xx) * 4
        if (src[j + 3] >= 250) { r += src[j]; g += src[j + 1]; b += src[j + 2]; n++ }
      }
      if (n) { px[i] = Math.round(r / n); px[i + 1] = Math.round(g / n); px[i + 2] = Math.round(b / n) }
    }
    if (cyanish) continue
    const t = px[i] + 30 + Math.max(0, Math.abs(px[i + 1] - px[i + 2]) - 40)
    if (Math.min(px[i + 1], px[i + 2]) > t) { px[i + 1] = Math.min(px[i + 1], t); px[i + 2] = Math.min(px[i + 2], t) }
  }
  // (3) 가장자리(투명 이웃) 화소에 남은 청록 기운(g > r+10 · b > r — 동물 조각에는 청록 색이 없다)은
  //     반경 4 안 「가장자리 아닌」 불투명 화소 평균으로 바꾼다(어두운 무늬·발굽 가장자리의 짙은 청록)
  const edge = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H || px[(yy * W + xx) * 4 + 3] < 40) return true } return false }
  const snap = Buffer.from(px)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4
    if (cyanish || snap[i + 3] < 40 || !(snap[i + 1] > snap[i] + 10 && snap[i + 2] > snap[i]) || !edge(x, y)) continue
    let r = 0, g = 0, b = 0, n = 0
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const xx = x + dx, yy = y + dy
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue
      const j = (yy * W + xx) * 4
      if (snap[j + 3] >= 250 && !(snap[j + 1] > snap[j] + 10 && snap[j + 2] > snap[j]) && !edge(xx, yy)) { r += snap[j]; g += snap[j + 1]; b += snap[j + 2]; n++ }
    }
    if (n) { px[i] = Math.round(r / n); px[i + 1] = Math.round(g / n); px[i + 2] = Math.round(b / n) }
    else { px[i + 1] = Math.min(px[i + 1], px[i]); px[i + 2] = Math.min(px[i + 2], px[i]) }
  }
  // (4) 2차 판정(18회차): 알파 255 인데도 가장자리 2~3px 안쪽에 청록 점선(예 91,141,105)이 남았다 →
  //     투명에서 RING 화소 안의 띠는 색을 모두 버리고, 반경 RING+3 안 「띠 밖」 불투명 화소 평균으로 다시 칠한다(알파는 그대로).
  const RING = ring
  const dist = new Uint8Array(W * H).fill(255)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] < 40) dist[y * W + x] = 0
  for (let k = 1; k <= RING; k++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x
    if (dist[p] !== 255) continue
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H || dist[yy * W + xx] === k - 1) { dist[p] = k; break } }
  }
  const snap2 = Buffer.from(px), R2 = RING + 3
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x
    if (dist[p] === 0 || dist[p] === 255) continue
    let r = 0, g = 0, b = 0, n = 0
    for (let dy = -R2; dy <= R2; dy++) for (let dx = -R2; dx <= R2; dx++) {
      const xx = x + dx, yy = y + dy
      if (xx < 0 || yy < 0 || xx >= W || yy >= H || dist[yy * W + xx] !== 255) continue
      const j = (yy * W + xx) * 4; r += snap2[j]; g += snap2[j + 1]; b += snap2[j + 2]; n++
    }
    if (n) { const i = p * 4; px[i] = Math.round(r / n); px[i + 1] = Math.round(g / n); px[i + 2] = Math.round(b / n) }
  }
}

export async function assemble(animal, piecesDir, outDir, override = {}) {
  const A = { ...ANIMALS[animal], ...override }
  if (!A.pieces) throw new Error(`모름: ${animal}`)
  fs.mkdirSync(outDir, { recursive: true })
  const prep = {}
  const P = (n) => prep[n] || path.join(piecesDir, `${n}.png`)
  // 1차 판정(18회차): 꼬리 조각에 이음 원이 없었다 → 뒷다리 위 조각의 이음 원(같은 펠트)을 동그랗게 떠서
  //   꼬리가 붙는 끝(anchor)에 덧대고, 그 원의 중심을 관절점으로 쓴다. 캔버스는 원 반지름만큼 넓힌다.
  if (A.parts.tail && A.parts['leg-upper-back-near'] && !A.noTailDisc) {
    const tf = path.join(piecesDir, 'tail.png'), tm = await sharp(tf).metadata()
    const lf = path.join(piecesDir, 'leg-upper-back-near.png'), lm = await sharp(lf).metadata(), ld = await topDisc(lf)
    const d = Math.round(ld.d * (A.tailDisc ?? 0.7)), r = Math.round(ld.d / 2)
    const lcx = Math.round(lm.width / 2 + ld.cx), lcy = Math.round(lm.height / 2 + ld.cy)
    const crop = await sharp(lf).extract({ left: Math.max(0, lcx - r), top: Math.max(0, lcy - r), width: Math.min(2 * r, lm.width - Math.max(0, lcx - r)), height: Math.min(2 * r, lm.height - Math.max(0, lcy - r)) }).resize(d, d).ensureAlpha().png().toBuffer()
    const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${d}" height="${d}"><circle cx="${d / 2}" cy="${d / 2}" r="${d / 2 - 1}" fill="#fff"/></svg>`)
    const discImg = await sharp(crop).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()
    const an = A.parts.tail.anchor
    const ax = tm.width / 2 + an[0] * (tm.width / 1.2), ay = tm.height / 2 + an[1] * (tm.height / 1.2)
    const pad = Math.ceil(d / 2) + 4
    fs.mkdirSync(path.join(outDir, '_prep'), { recursive: true })
    prep.tail = path.join(outDir, '_prep', 'tail.png')
    await sharp({ create: { width: tm.width + 2 * pad, height: tm.height + 2 * pad, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: tf, left: pad, top: pad }, { input: discImg, left: Math.round(ax + pad - d / 2), top: Math.round(ay + pad - d / 2) }]).png().toFile(prep.tail)
    A.parts = { ...A.parts, tail: { ...A.parts.tail, anchorPx: [ax - tm.width / 2, ay - tm.height / 2] } }
  }
  const body = await contentOf(P('body'))
  const B = 1000, s = B / body.w // 한 판에서 자른 조각 — 모두 같은 축척
  const Bh = body.h * s
  const L = { body: { cx: 0, cy: 0, z: 5, parent: null, joint: [0, 0] } }
  for (const [n, p] of Object.entries(A.parts)) {
    if (p.knee) continue
    const c = await contentOf(P(n))
    const j = [p.at[0] * B, p.at[1] * Bh]
    let cx, cy
    if (p.anchorPx) { cx = j[0] - p.anchorPx[0] * s; cy = j[1] - p.anchorPx[1] * s; L[n] = { cx, cy, z: p.z, parent: 'body', joint: j } }
    else if (p.anchor === 'disc') { const d = await topDisc(P(n)); cx = j[0] - d.cx * s; cy = j[1] - d.cy * s; L[n] = { cx, cy, z: p.z, parent: 'body', joint: j, disc: d } }
    else { cx = j[0] - p.anchor[0] * c.w * s; cy = j[1] - p.anchor[1] * c.h * s; L[n] = { cx, cy, z: p.z, parent: 'body', joint: j } }
  }
  for (const [n, p] of Object.entries(A.parts)) {
    if (!p.knee) continue
    const up = L[p.knee], du = up.disc, dl = await topDisc(P(n))
    const knee = [up.joint[0], up.joint[1] + (du.len - du.d) * s] // 위 조각 아래 끝 원의 중심 ≈ 길이 − 지름
    L[n] = { cx: knee[0] - dl.cx * s, cy: knee[1] - dl.cy * s, z: p.z, parent: p.knee, joint: knee }
  }
  const boxes = []
  for (const [n, l] of Object.entries(L)) { const c = await contentOf(P(n)); boxes.push([l.cx - (c.w * s) / 2, l.cy - (c.h * s) / 2, l.cx + (c.w * s) / 2, l.cy + (c.h * s) / 2]) }
  const minX = Math.min(...boxes.map((b) => b[0])), maxX = Math.max(...boxes.map((b) => b[2]))
  const minY = Math.min(...boxes.map((b) => b[1])), maxY = Math.max(...boxes.map((b) => b[3]))
  const k = LONG / Math.max(maxX - minX, maxY - minY)
  const ox = CANVAS / 2 - ((minX + maxX) / 2) * k, oy = CANVAS / 2 - ((minY + maxY) / 2) * k
  const T = ([x, y]) => [Math.round(ox + x * k), Math.round(oy + y * k)]
  const rig = { animal, canvas: [CANVAS, CANVAS], unit: 'px (조립 캔버스)', scale_note: `긴 변 약 ${LONG}px = 화면 표시의 2배 기준(핍과 같은 캔버스)`, word_art: `W/words/${animal}.png`, view: animal === 'bird' ? '3/4 왼쪽' : '옆 · 왼쪽을 본다', parts: {} }
  const layers = []
  for (const [n, l] of Object.entries(L)) {
    const m = await sharp(P(n)).metadata()
    const W = Math.round(m.width * s * k), H = Math.round(m.height * s * k)
    const file = path.join(outDir, `${n}.png`)
    const { data: px, info } = await sharp(P(n)).resize(W, H).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    decontaminate(px, info.width, info.height, CYANISH.has(animal))
    await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(file)
    const [cx, cy] = T([l.cx, l.cy])
    rig.parts[n] = { file: `${n}.png`, size: [W, H], center: [cx, cy], rotation_deg: 0, z: l.z, parent: l.parent, joint: T(l.joint) }
    layers.push({ file, W, H, cx, cy, z: l.z })
  }
  fs.writeFileSync(path.join(outDir, 'rig.json'), JSON.stringify(rig, null, 2) + '\n')
  const comps = []
  for (const l of layers.sort((a, b) => a.z - b.z)) comps.push({ input: await sharp(l.file).png().toBuffer(), left: Math.round(l.cx - l.W / 2), top: Math.round(l.cy - l.H / 2) })
  await sharp({ create: { width: CANVAS, height: CANVAS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(comps).png().toFile(path.join(outDir, '_assembled.png'))
  // 조각 한눈에(판정용): 조각을 한 줄로 늘어놓는다
  const tiles = await Promise.all(A.pieces.map((n) => sharp(path.join(outDir, `${n}.png`)).resize(260, 260, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()))
  const cols = 6, rows = Math.ceil(tiles.length / cols)
  await sharp({ create: { width: cols * 270, height: rows * 270, channels: 4, background: { r: 232, g: 228, b: 220, alpha: 1 } } }).composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * 270 + 5, top: Math.floor(i / cols) * 270 + 5 }))).png().toFile(path.join(outDir, '_pieces.png'))
  return rig
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [animal, pd, od] = process.argv.slice(2)
  const r = await assemble(animal, pd || path.join(HERE, '_wip', 'animals', animal, 'pieces'), od || path.join(HERE, 'animals', animal))
  console.log(JSON.stringify({ animal, parts: Object.keys(r.parts).length, canvas: r.canvas }))
}
