// art-src/game/cutout/assemble-friend.mjs
// 17회차 — 섬 친구 다섯의 조각(cut.mjs 결과)을 조립한다. assemble-pip.mjs 와 같은 결과 모양:
//   조각 PNG(최종 크기) · 눈·입 겹 넷(머리 캔버스 그대로) · rig.json(크기·중심·회전·겹·부모·관절점) · _assembled.png · _assembled-closed-open.png
// 크기: 판 둘(머리·몸 판 / 팔다리 판)은 그 판 안에서 같은 축척 — 몸 내용 폭을 기준으로 두고, 팔다리 판은 정본의 다리(새는 날개) 폭 비율로 맞춘다.
// 자리: 정본(cutout/friends/canon/<f>.png 의 풀어 놓은 그림)의 이음 순서를 따른다 — 머리 목 탭은 몸 위, 팔은 어깨, 다리는 엉덩이, 이음매 겹침 12%.
// 눈·입: 생성기가 같은 자리·같은 크기를 지키지 못하므로 정본의 눈 모양(점 · 흰자+눈동자 · 홍채)을 벡터로 그린다(종이 가장자리 거칠기).
//   부엉이·펭귄은 부리가 머리 조각에 있다 — 입 겹은 닫음 = 빈 겹, 엶 = 부리 아래 짙은 틈.
// 사용(art-src/game 에서): node cutout/assemble-friend.mjs <friend> [<pieces dir> <out dir>]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
const INK = '#3B2A25'
const CANVAS = 2006 // 핍과 같은 조립 캔버스
const HEIGHT = 1600 // 조립 키(화면 표시 키의 2배 기준)

const MAMMAL = ['arm-upper-l', 'arm-lower-l', 'arm-upper-r', 'arm-lower-r', 'leg-upper-l', 'leg-lower-l', 'leg-upper-r', 'leg-lower-r']
const BIRD = ['wing-l', 'wing-r', 'leg-l', 'leg-r']

// face: 머리 내용 상자 비율(0~1). eye: dot(점) · ring(흰자 + 눈동자) · iris(흰자 + 홍채 + 눈동자)
export const FRIENDS = {
  hedgehog: { kind: 'mammal', head: ['head'], body: ['body'], extra: { scarf: { sheet: 'head', at: 'neck', dy: 0.07, z: 6.8 } }, limbRatio: 0.27, armIn: 1.1,
    face: { eyeL: [0.36, 0.56], eyeR: [0.63, 0.56], eye: 'dot', d: 0.055, mouth: [0.5, 0.84], mouthW: 0.1 } },
  squirrel: { kind: 'mammal', head: ['head'], body: ['body'], extra: { cap: { sheet: 'head', at: 'crown', v: 0.3, z: 9 }, bag: { sheet: 'head', at: 'hip', x: -0.02, y: -0.08, rot: -18, z: 5.5 }, tail: { sheet: 'head', at: 'tail', z: 0 } }, limbRatio: 0.33,
    face: { eyeL: [0.32, 0.48], eyeR: [0.68, 0.48], eye: 'ring', d: 0.115, ringColor: '#FFF8EC', mouth: [0.5, 0.63], mouthW: 0.1 } },
  frog: { kind: 'mammal', head: ['head'], body: ['body'], extra: { earmuffs: { sheet: 'head', at: 'ears', v: 0.42, z: 7.8 } }, limbRatio: 0.34, elbowShift: 0.02, discArms: { scale: 0.56, in: 2.6, y: 0.42, splay: 10 }, knee: { top: 0.8, upperOver: true },
    face: { eyeL: [0.23, 0.35], eyeR: [0.76, 0.35], eye: 'iris', d: 0.2, ringColor: '#FFF8EC', irisColor: '#D98A2B', mouth: [0.5, 0.63], mouthW: 0.26 } },
  penguin: { kind: 'bird', head: ['head'], body: ['body'], extra: { cap: { sheet: 'head', at: 'crown', v: 0.14, z: 9 } }, wingRatio: 0.45, legRatio: 0.48,
    face: { eyeL: [0.31, 0.46], eyeR: [0.69, 0.46], eye: 'dot', d: 0.075, mouth: [0.5, 0.63], mouthW: 0.12, beak: true } },
  owl: { kind: 'bird', head: ['head'], body: ['body'], extra: { bowtie: { sheet: 'head', at: 'neck', z: 7.5 } }, wingRatio: 0.62, legRatio: 0.38,
    face: { eyeL: [0.3, 0.44], eyeR: [0.71, 0.44], eye: 'ring', d: 0.2, ringColor: '#FFF4DC', pupil: 0.5, mouth: [0.5, 0.735], mouthW: 0.07, beak: true } },
}

function faceSvg(F, kind, W, H) {
  const box = [W / 12, H / 12, W / 1.2, H / 1.2]
  const [bx, by, bw, bh] = box
  const P = (u, v) => [bx + u * bw, by + v * bh]
  const d = F.d * bw
  const ink = d * (F.eye === 'dot' ? 1 : F.pupil ?? 0.55)
  const rough = `<filter id="p" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="${Math.max(1, d * 0.03).toFixed(1)}"/></filter>`
  let g = ''
  if (kind === 'eyes-open') g = [F.eyeL, F.eyeR].map((e) => {
    const [x, y] = P(...e)
    let s = ''
    if (F.eye !== 'dot') s += `<circle cx="${x}" cy="${y}" r="${d / 2}" fill="${F.ringColor}"/>`
    if (F.eye === 'iris') s += `<circle cx="${x}" cy="${y + d * 0.04}" r="${d * 0.33}" fill="${F.irisColor}"/>`
    const pr = F.eye === 'iris' ? d * 0.17 : ink / 2
    s += `<ellipse cx="${x}" cy="${y + (F.eye === 'dot' ? 0 : d * 0.05)}" rx="${pr}" ry="${pr * 1.1}" fill="${INK}"/>`
    s += `<circle cx="${x + pr * 0.35}" cy="${y - pr * 0.4}" r="${pr * 0.3}" fill="#FFFFFF"/>`
    return s
  }).join('')
  if (kind === 'eyes-closed') g = [F.eyeL, F.eyeR].map((e) => { const [x, y] = P(...e); const w = (F.eye === 'dot' ? d * 0.62 : d * 0.42); const sw2 = F.eye === 'dot' ? Math.max(3, w * 0.38) : Math.max(3, d * 0.07); return `<path d="M ${x - w} ${y} Q ${x} ${y + w * 0.7} ${x + w} ${y}" stroke="${INK}" stroke-width="${sw2}" stroke-linecap="round" fill="none"/>` }).join('')
  const [mx, my] = P(...F.mouth)
  const mw = F.mouthW * bw
  const sw = Math.max(3, mw * 0.12)
  if (kind === 'mouth-closed' && !F.beak) g = `<path d="M ${mx - mw / 2} ${my} Q ${mx} ${my + mw * 0.42} ${mx + mw / 2} ${my}" stroke="${INK}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`
  if (kind === 'mouth-open' && !F.beak) g = `<path d="M ${mx - mw * 0.45} ${my - mw * 0.04} L ${mx + mw * 0.45} ${my - mw * 0.04} Q ${mx + mw * 0.42} ${my + mw * 0.5} ${mx} ${my + mw * 0.5} Q ${mx - mw * 0.42} ${my + mw * 0.5} ${mx - mw * 0.45} ${my - mw * 0.04} Z" fill="${INK}"/><path d="M ${mx - mw * 0.22} ${my + mw * 0.4} Q ${mx} ${my + mw * 0.2} ${mx + mw * 0.22} ${my + mw * 0.4} Q ${mx} ${my + mw * 0.5} ${mx - mw * 0.22} ${my + mw * 0.4} Z" fill="#E86F7C"/>`
  if (kind === 'mouth-open' && F.beak) g = `<path d="M ${mx - mw / 2} ${my} Q ${mx} ${my + mw * 0.55} ${mx + mw / 2} ${my} Q ${mx} ${my + mw * 0.2} ${mx - mw / 2} ${my} Z" fill="${INK}"/>`
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${rough}</defs><g filter="url(#p)">${g}</g></svg>`)
}

// 조각 내용 크기(10% 여백 제외)
const contentOf = async (f) => { const m = await sharp(f).metadata(); return { w: m.width / 1.2, h: m.height / 1.2, W: m.width, H: m.height } }
// 18회차: 조각 위쪽의 이음 원 — 위 40% 줄 가운데 가장 넓은 줄의 폭 = 지름, 그 줄의 가운데 = 원 중심 x, 맨 윗줄 + 반지름 = 중심 y.
//   반환은 조각 캔버스 중심 기준 화소(cx, cy) · 지름 d. 내용 폭(w)은 contentOf 와 같은 여백 가정을 쓰지 않고 실제 알파로 잰다.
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

export async function assemble(friend, piecesDir, outDir) {
  const F = FRIENDS[friend]
  if (!F) throw new Error(`모름: ${friend}`)
  fs.mkdirSync(outDir, { recursive: true })
  const P = (n) => path.join(piecesDir, `${n}.png`)
  const B = 400 // 몸 내용 폭(단위 좌표)
  const body = await contentOf(P('body'))
  const s1 = B / body.w // 머리·몸 판 축척
  const limbNames = F.kind === 'bird' ? BIRD : MAMMAL
  const ref = F.kind === 'bird' ? await contentOf(P('wing-l')) : await contentOf(P('leg-upper-l'))
  const s2 = ((F.kind === 'bird' ? F.wingRatio : F.limbRatio) * B) / ref.w // 팔다리 판 축척
  const sz = async (n, s) => { const c = await contentOf(P(n)); return { n, s, w: c.w * s, h: c.h * s } }
  const L = {} // name → { s, cx, cy, rot, z, parent, joint }
  const Bh = body.h * s1
  const top = -Bh / 2, bot = Bh / 2
  L.body = { s: s1, cx: 0, cy: 0, rot: 0, z: 5, parent: null, joint: [0, bot * 0.8] }
  const head = await sz('head', s1)
  const neckY = top + 0.1 * Bh
  L.head = { s: s1, cx: 0, cy: neckY - head.h / 2 + head.h * 0.06, rot: 0, z: 7, parent: 'body', joint: [0, top + 0.04 * Bh] }
  const hTop = L.head.cy - head.h / 2
  if (F.kind === 'mammal') {
    for (const side of ['l', 'r']) {
      const sx = side === 'l' ? -1 : 1
      if (F.discArms) {
        // 18회차(메아리 개구리): 팔 판이 「큰 이음 원」 모양 — 원의 중심이 곧 관절점. 어깨 원 → 팔꿈치 원 → 아래팔 원이 같은 중심에 겹친다.
        const sa = s2 * F.discArms.scale
                const du = await topDisc(P(`arm-upper-${side}`)), dl = await topDisc(P(`arm-lower-${side}`))
        const r = du.d * sa / 2
        const sh = [sx * (B / 2 - r * F.discArms.in), top + F.discArms.y * Bh] // 어깨 원 중심
        // 팔은 바깥으로 살짝 벌린다(rot = 그림 회전, 시계 방향 +) — 조각 중심·팔꿈치를 어깨 중심 기준으로 같은 각만큼 돌린다
        const rot = -sx * (F.discArms.splay ?? 0), t = rot * Math.PI / 180
        const R = ([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]
        const add = (a, b) => [a[0] + b[0], a[1] + b[1]]
        const el = add(sh, R([0, (du.len - du.d) * sa])) // 팔꿈치 원 중심(위팔 아래 원)
        const cu = add(sh, R([-du.cx * sa, -du.cy * sa])), cl = add(el, R([-dl.cx * sa, -dl.cy * sa]))
        L[`arm-upper-${side}`] = { s: sa, cx: cu[0], cy: cu[1], rot, z: 6, parent: 'body', joint: sh }
        L[`arm-lower-${side}`] = { s: sa, cx: cl[0], cy: cl[1], rot, z: 6.5, parent: `arm-upper-${side}`, joint: el }
      } else {
      const ua = await sz(`arm-upper-${side}`, s2), la = await sz(`arm-lower-${side}`, s2)
      const ax = sx * (B / 2 - ua.w * (F.armIn ?? 0.5)), aTop = top + 0.1 * Bh
      L[`arm-upper-${side}`] = { s: s2, cx: ax, cy: aTop + ua.h / 2, rot: sx * -8, z: 6, parent: 'body', joint: [ax, aTop + ua.w * 0.4] }
      const eTop = aTop + ua.h * 0.88
      L[`arm-lower-${side}`] = { s: s2, cx: ax + sx * ua.h * (F.elbowShift ?? 0.12), cy: eTop + la.h / 2, rot: sx * -8, z: 6.5, parent: `arm-upper-${side}`, joint: [ax + sx * ua.h * 0.1, eTop + la.w * 0.3] }
      }
      const ul = await sz(`leg-upper-${side}`, s2), ll = await sz(`leg-lower-${side}`, s2)
      const lx = sx * 0.22 * B, lTop = bot - 0.15 * Bh
      L[`leg-upper-${side}`] = { s: s2, cx: lx, cy: lTop + ul.h / 2, rot: 0, z: F.knee?.upperOver ? 2.5 : 1, parent: 'body', joint: [lx, lTop + ul.w * 0.4] }
      const kTop = lTop + ul.h * (F.knee?.top ?? 0.88)
      L[`leg-lower-${side}`] = { s: s2, cx: lx, cy: kTop + ll.h / 2, rot: 0, z: 2, parent: `leg-upper-${side}`, joint: [lx, kTop + ll.w * 0.3] }
    }
  } else {
    const legRef = await contentOf(P('leg-l'))
    const s3 = (F.legRatio * B) / legRef.w // 새 다리는 날개와 같은 판이지만 정본 비율로 따로 맞춘다
    for (const side of ['l', 'r']) {
      const sx = side === 'l' ? -1 : 1
      const w = await sz(`wing-${side}`, s2)
      const wTop = top + 0.14 * Bh
      L[`wing-${side}`] = { s: s2, cx: sx * (B / 2 + w.w * 0.1), cy: wTop + w.h / 2, rot: sx * -12, z: 6, parent: 'body', joint: [sx * (B / 2 - w.w * 0.15), wTop + w.h * 0.12] }
      const lg = await sz(`leg-${side}`, s3)
      const lTop = bot - 0.12 * Bh
      L[`leg-${side}`] = { s: s3, cx: sx * 0.22 * B, cy: lTop + lg.h / 2, rot: 0, z: 1, parent: 'body', joint: [sx * 0.22 * B, lTop + lg.w * 0.2] }
    }
  }
  for (const [n, e] of Object.entries(F.extra || {})) {
    const p = await sz(n, s1)
    let cx = 0, cy = 0, parent = 'body'
    if (e.at === 'neck') { cy = top + (0.06 + (e.dy || 0)) * Bh; parent = 'head' }
    if (e.at === 'crown') { cy = hTop + head.h * e.v - p.h / 2 + p.h * 0.25; parent = 'head' }
    if (e.at === 'ears') { cy = hTop + head.h * e.v; parent = 'head' }
    if (e.at === 'hip') { cx = (e.x ?? 0.18) * B; cy = (e.y ?? 0.12) * Bh }
    if (e.at === 'tail') { cx = B * 0.5 + p.w * 0.3; cy = bot - p.h / 2 - 0.05 * Bh }
    L[n] = { s: s1, cx, cy, rot: e.rot || 0, z: e.z, parent, joint: [cx, cy] }
  }
  // 단위 좌표 → 조립 캔버스: 키 HEIGHT 로 맞추고 가운데
  const boxes = []
  for (const [n, l] of Object.entries(L)) { const c = await contentOf(P(n)); boxes.push([l.cx - (c.w * l.s) / 2, l.cy - (c.h * l.s) / 2, l.cx + (c.w * l.s) / 2, l.cy + (c.h * l.s) / 2]) }
  const minY = Math.min(...boxes.map((b) => b[1])), maxY = Math.max(...boxes.map((b) => b[3]))
  const minX = Math.min(...boxes.map((b) => b[0])), maxX = Math.max(...boxes.map((b) => b[2]))
  const k = Math.min(HEIGHT / (maxY - minY), (CANVAS * 0.92) / (maxX - minX))
  const ox = CANVAS / 2 - ((minX + maxX) / 2) * k, oy = CANVAS / 2 - ((minY + maxY) / 2) * k
  const T = ([x, y]) => [Math.round(ox + x * k), Math.round(oy + y * k)]
  const rig = { friend, canvas: [CANVAS, CANVAS], unit: 'px (조립 캔버스)', scale_note: `조립 키 약 ${HEIGHT}px = 화면 표시 키의 2배 기준(핍과 같은 캔버스)`, canon: `cutout/friends/canon/${friend}.png`, parts: {} }
  const layers = []
  for (const [n, l] of Object.entries(L)) {
    const m = await sharp(P(n)).metadata()
    const W = Math.round(m.width * l.s * k), H = Math.round(m.height * l.s * k)
    const file = path.join(outDir, `${n}.png`)
    const { data: px, info } = await sharp(P(n)).resize(W, H).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] === 0) { px[i] = px[i + 1] = px[i + 2] = 0 }
    await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(file)
    const [cx, cy] = T([l.cx, l.cy])
    rig.parts[n] = { file: `${n}.png`, size: [W, H], center: [cx, cy], rotation_deg: l.rot, z: l.z, parent: l.parent, joint: T(l.joint) }
    layers.push({ name: n, file, W, H, cx, cy, rot: l.rot, z: l.z })
    if (n === 'head') for (const kind of ['eyes-open', 'eyes-closed', 'mouth-closed', 'mouth-open']) {
      await sharp(faceSvg(F.face, kind, W, H)).png().toFile(path.join(outDir, `${kind}.png`))
      rig.parts[kind] = { file: `${kind}.png`, size: [W, H], center: [cx, cy], rotation_deg: 0, z: 8, parent: 'head', joint: rig.parts.head.joint, overlay_of: 'head', note: F.face.beak && kind === 'mouth-closed' ? '부리가 머리 조각에 있다 — 닫음은 빈 겹(같은 캔버스)' : '머리와 같은 캔버스 크기·같은 중심 — 그대로 겹친다' }
    }
  }
  rig.face_sets = { eyes: ['eyes-open', 'eyes-closed'], mouth: ['mouth-closed', 'mouth-open'] }
  fs.writeFileSync(path.join(outDir, 'rig.json'), JSON.stringify(rig, null, 2) + '\n')
  const composeOne = async (faceKinds, file) => {
    const comps = []
    const all = [...layers, ...faceKinds.map((fk) => ({ ...layers.find((l) => l.name === 'head'), name: fk, file: path.join(outDir, `${fk}.png`), z: 8 }))].sort((a, b) => a.z - b.z)
    for (const l of all) {
      let img = sharp(l.file); let { W, H } = l
      if (l.rot) { const b = await img.rotate(l.rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(); const mm = await sharp(b).metadata(); W = mm.width; H = mm.height; img = sharp(b) }
      comps.push({ input: await img.png().toBuffer(), left: Math.round(l.cx - W / 2), top: Math.round(l.cy - H / 2) })
    }
    await sharp({ create: { width: CANVAS, height: CANVAS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(comps).png().toFile(file)
  }
  await composeOne(['eyes-open', 'mouth-closed'], path.join(outDir, '_assembled.png'))
  await composeOne(['eyes-closed', 'mouth-open'], path.join(outDir, '_assembled-closed-open.png'))
  return rig
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [friend, pd, od] = process.argv.slice(2)
  const r = await assemble(friend, pd || path.join(HERE, '_wip', friend, 'pieces'), od || path.join(HERE, 'friends', friend))
  console.log(JSON.stringify({ friend, parts: Object.keys(r.parts).length, canvas: r.canvas }))
}
