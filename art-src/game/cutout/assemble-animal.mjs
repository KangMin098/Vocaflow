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
  horse: quad({ headZ: 4.5, head: [-0.34, -0.3], headAnchor: [0.12, 0.45], tail: [0.46, -0.36], tailAnchor: [-0.38, -0.42] }),
  cow: quad(),
  cat: quad(),
  dog: quad(),
  bear: quad({ tail: [0.48, -0.15], legX: 0.28 }),
  mouse: quad({ tail: [0.48, 0.05], tailAnchor: [-0.45, 0.3] }),
  bird: {
    pieces: ['body', 'wing-near', 'wing-far', 'tail', 'leg-l', 'leg-r'],
    parts: {
      'wing-near': { at: [0.05, -0.05], anchor: [-0.3, -0.35], z: 6 },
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
      'fin-back': { at: [0.08, -0.42], anchor: [0, 0.4], z: 4 },
      'fin-side': { at: [-0.05, 0.12], anchor: [-0.35, -0.3], z: 6 },
      'fin-belly': { at: [0.1, 0.42], anchor: [0, -0.4], z: 4 },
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

export async function assemble(animal, piecesDir, outDir, override = {}) {
  const A = { ...ANIMALS[animal], ...override }
  if (!A.pieces) throw new Error(`모름: ${animal}`)
  fs.mkdirSync(outDir, { recursive: true })
  const P = (n) => path.join(piecesDir, `${n}.png`)
  const body = await contentOf(P('body'))
  const B = 1000, s = B / body.w // 한 판에서 자른 조각 — 모두 같은 축척
  const Bh = body.h * s
  const L = { body: { cx: 0, cy: 0, z: 5, parent: null, joint: [0, 0] } }
  for (const [n, p] of Object.entries(A.parts)) {
    if (p.knee) continue
    const c = await contentOf(P(n))
    const j = [p.at[0] * B, p.at[1] * Bh]
    let cx, cy
    if (p.anchor === 'disc') { const d = await topDisc(P(n)); cx = j[0] - d.cx * s; cy = j[1] - d.cy * s; L[n] = { cx, cy, z: p.z, parent: 'body', joint: j, disc: d } }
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
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] === 0) { px[i] = px[i + 1] = px[i + 2] = 0 }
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
