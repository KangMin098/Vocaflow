// art-src/game/cutout/assemble-pip.mjs
// 17회차 — 핍 조각(cut.mjs 결과)을 최종 크기로 맞추고, 눈·입 겹 넷을 머리 캔버스 그대로 만들고, 조립 확인 그림과 rig.json 을 쓴다(PLAN.md §1).
// 크기: 정본 ref-pip.png(1254 캔버스, 핍 키 약 1000px)의 비율 × 1.6 = 조립 키 약 1600px(화면 표시의 2배 기준).
// 눈·입: 생성기가 같은 자리·같은 크기를 지키지 못하므로 정본 핍의 짙은 갈색(#3B2A25) 점·호를 벡터로 그린다(종이 가장자리 거칠기 필터).
// 사용(art-src/game 에서): node cutout/assemble-pip.mjs <pieces dir> <out dir>
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
const K = 1.6
const INK = '#3B2A25'

// 정본 좌표(ref-pip 1254 캔버스): w = 조각 내용 폭, (x, y) = 내용 중심, z = 겹 순서, parent·joint = 관절점(정본 좌표)
export const LAYOUT = {
  tail: { w: 250, x: 835, y: 790, z: 0, parent: 'body', joint: [740, 880] },
  'leg-upper-l': { w: 92, x: 500, y: 935, z: 1, parent: 'body', joint: [500, 880] },
  'leg-upper-r': { w: 92, x: 705, y: 935, z: 1, parent: 'body', joint: [705, 880] },
  'leg-lower-l': { w: 118, x: 490, y: 1045, z: 2, parent: 'leg-upper-l', joint: [500, 985] },
  'leg-lower-r': { w: 118, x: 715, y: 1045, z: 2, parent: 'leg-upper-r', joint: [705, 985] },
  'arm-upper-l': { w: 74, x: 470, y: 700, z: 6, rot: 10, parent: 'body', joint: [480, 650] },
  'arm-upper-r': { w: 74, x: 734, y: 700, z: 6, rot: -10, parent: 'body', joint: [724, 650] },
  'arm-lower-l': { w: 84, x: 452, y: 800, z: 6.5, rot: 8, parent: 'arm-upper-l', joint: [460, 755] },
  'arm-lower-r': { w: 84, x: 752, y: 800, z: 6.5, rot: -8, parent: 'arm-upper-r', joint: [744, 755] },
  body: { w: 370, x: 602, y: 800, z: 5, parent: null, joint: [602, 880] },
  'gill-l1': { w: 235, x: 300, y: 330, z: 6, parent: 'head', joint: [395, 375] },
  'gill-l2': { w: 250, x: 265, y: 445, z: 6, parent: 'head', joint: [380, 450] },
  'gill-l3': { w: 235, x: 300, y: 545, z: 6, parent: 'head', joint: [400, 525] },
  'gill-r1': { w: 235, x: 905, y: 330, z: 6, parent: 'head', joint: [810, 375] },
  'gill-r2': { w: 250, x: 940, y: 445, z: 6, parent: 'head', joint: [825, 450] },
  'gill-r3': { w: 235, x: 905, y: 545, z: 6, parent: 'head', joint: [805, 525] },
  head: { w: 490, x: 604, y: 470, z: 7, parent: 'body', joint: [604, 640] },
  beanie: { w: 520, x: 600, y: 215, z: 9, parent: 'head', joint: [604, 330] },
}
// 얼굴 겹: 머리 내용 상자 비율(0~1)
const FACE = { eyeL: [0.33, 0.47], eyeR: [0.67, 0.47], eyeD: 0.072, mouth: [0.5, 0.6], mouthW: 0.15 }

function faceSvg(kind, W, H, box) {
  const [bx, by, bw, bh] = box
  const P = (u, v) => [bx + u * bw, by + v * bh]
  const d = FACE.eyeD * bw
  const rough = `<filter id="p"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="${(d * 0.06).toFixed(1)}"/></filter>`
  let g = ''
  if (kind === 'eyes-open') g = [FACE.eyeL, FACE.eyeR].map((e) => { const [x, y] = P(...e); return `<ellipse cx="${x}" cy="${y}" rx="${d / 2}" ry="${d * 0.56}" fill="${INK}"/>` }).join('')
  if (kind === 'eyes-closed') g = [FACE.eyeL, FACE.eyeR].map((e) => { const [x, y] = P(...e); return `<path d="M ${x - d * 0.62} ${y} Q ${x} ${y + d * 0.62} ${x + d * 0.62} ${y}" stroke="${INK}" stroke-width="${d * 0.24}" stroke-linecap="round" fill="none"/>` }).join('')
  const [mx, my] = P(...FACE.mouth)
  const mw = FACE.mouthW * bw
  if (kind === 'mouth-closed') g = `<path d="M ${mx - mw / 2} ${my} Q ${mx} ${my + mw * 0.42} ${mx + mw / 2} ${my}" stroke="${INK}" stroke-width="${d * 0.24}" stroke-linecap="round" fill="none"/>`
  if (kind === 'mouth-open') g = `<path d="M ${mx - mw * 0.42} ${my - mw * 0.04} L ${mx + mw * 0.42} ${my - mw * 0.04} Q ${mx + mw * 0.4} ${my + mw * 0.5} ${mx} ${my + mw * 0.5} Q ${mx - mw * 0.4} ${my + mw * 0.5} ${mx - mw * 0.42} ${my - mw * 0.04} Z" fill="${INK}"/><path d="M ${mx - mw * 0.2} ${my + mw * 0.4} Q ${mx} ${my + mw * 0.22} ${mx + mw * 0.2} ${my + mw * 0.4} Q ${mx} ${my + mw * 0.5} ${mx - mw * 0.2} ${my + mw * 0.4} Z" fill="#E86F7C"/>`
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${rough}</defs><g filter="url(#p)">${g}</g></svg>`)
}

export async function assemble(piecesDir, outDir) {
  fs.mkdirSync(outDir, { recursive: true })
  const rig = { canvas: [Math.round(1254 * K), Math.round(1254 * K)], unit: 'px (조립 캔버스)', scale_note: '조립 키 약 1600px = 화면 표시 키의 2배 기준', parts: {} }
  const layers = []
  for (const [name, L] of Object.entries(LAYOUT)) {
    const src = path.join(piecesDir, `${name}.png`)
    const m = await sharp(src).metadata()
    const cw = m.width / 1.2 // 10% 여백 제외 내용 폭
    const s = (L.w * K) / cw
    const W = Math.round(m.width * s), H = Math.round(m.height * s)
    const file = path.join(outDir, `${name}.png`)
    // 크기 바꿈은 낮은 알파 가장자리의 색을 키운다 → 청록 쪽으로 기운 화소를 다시 내린다(cut.mjs 와 같은 규칙)
    const { data: px, info } = await sharp(src).resize(W, H).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    for (let i = 0; i < px.length; i += 4) { const t = px[i] + 30; if (Math.min(px[i + 1], px[i + 2]) > t) { px[i + 1] = Math.min(px[i + 1], t); px[i + 2] = Math.min(px[i + 2], t) } if (px[i + 3] === 0) { px[i] = px[i + 1] = px[i + 2] = 0 } }
    await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(file)
    const cx = L.x * K, cy = L.y * K
    rig.parts[name] = { file: `${name}.png`, size: [W, H], center: [Math.round(cx), Math.round(cy)], rotation_deg: L.rot || 0, z: L.z, parent: L.parent, joint: L.joint.map((v) => Math.round(v * K)) }
    layers.push({ name, file, W, H, cx, cy, rot: L.rot || 0, z: L.z })
    if (name === 'head') {
      // 머리 내용 상자(10% 여백 안쪽)
      const box = [W / 12, H / 12, W / 1.2, H / 1.2]
      for (const kind of ['eyes-open', 'eyes-closed', 'mouth-closed', 'mouth-open']) {
        const f = path.join(outDir, `${kind}.png`)
        await sharp(faceSvg(kind, W, H, box)).png().toFile(f)
        rig.parts[kind] = { file: `${kind}.png`, size: [W, H], center: rig.parts.head.center, rotation_deg: 0, z: 8, parent: 'head', joint: rig.parts.head.joint, overlay_of: 'head', note: '머리와 같은 캔버스 크기·같은 중심 — 그대로 겹친다' }
      }
    }
  }
  rig.face_sets = { eyes: ['eyes-open', 'eyes-closed'], mouth: ['mouth-closed', 'mouth-open'] }
  fs.writeFileSync(path.join(outDir, 'rig.json'), JSON.stringify(rig, null, 2) + '\n')
  // 조립 확인 그림(눈 뜸 · 입 닫음) + 눈 감음 · 입 엶 판
  const composeOne = async (faceKinds, file) => {
    const comps = []
    const all = [...layers, ...faceKinds.map((k) => ({ ...layers.find((l) => l.name === 'head'), name: k, file: path.join(outDir, `${k}.png`), z: 8 }))].sort((a, b) => a.z - b.z)
    for (const l of all) {
      let img = sharp(l.file)
      let { W, H } = l
      if (l.rot) { const b = await img.rotate(l.rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(); const mm = await sharp(b).metadata(); W = mm.width; H = mm.height; img = sharp(b) }
      comps.push({ input: await img.png().toBuffer(), left: Math.round(l.cx - W / 2), top: Math.round(l.cy - H / 2) })
    }
    await sharp({ create: { width: rig.canvas[0], height: rig.canvas[1], channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(comps).png().toFile(file)
  }
  await composeOne(['eyes-open', 'mouth-closed'], path.join(outDir, '_assembled.png'))
  await composeOne(['eyes-closed', 'mouth-open'], path.join(outDir, '_assembled-closed-open.png'))
  return rig
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [pd, od] = process.argv.slice(2)
  const r = await assemble(pd, od)
  console.log(JSON.stringify({ parts: Object.keys(r.parts).length, canvas: r.canvas }))
}
