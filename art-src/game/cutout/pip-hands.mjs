// art-src/game/cutout/pip-hands.mjs
// 18회차 — 핍의 손가락 있는 편 손(좌우 하나씩 · 손목에 큰 이음 원)을 아래팔 끝에 단다.
//   판(손가락이 위)에서 자른 손을 180° 돌려 이음 원이 위로 오게 한 뒤, 아래팔의 둥근 손(아래 35% 중 가장 넓은 줄 = 지름) 중심에
//   손 이음 원의 중심을 맞춘다. 손 지름 = 아래팔 손 지름 × scale. 아래팔과 같은 각으로 돌린다.
//   l/r 은 핍 rig 와 같은 화면 기준(l = 화면 왼쪽). 엄지는 바깥쪽.
//   출력: hand-l.png · hand-r.png · rig.json(핍 rig 에 hand-l/r 를 더한 사본) · _assembled.png · _assembled-hands.png(확대)
// 사용(art-src/game 에서): node cutout/pip-hands.mjs <잘린 손 폴더(hand-l.png·hand-r.png)> <out dir> [scale]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
const [inDir, outDir, scaleArg] = process.argv.slice(2)
const SCALE = Number(scaleArg || 1.05)
const PIP = path.join(HERE, 'pip')
const rig = JSON.parse(fs.readFileSync(path.join(PIP, 'rig.json'), 'utf8'))
fs.mkdirSync(outDir, { recursive: true })

async function alphaRows(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H } = info
  const rows = []
  for (let y = 0; y < H; y++) { let a = -1, b = -1; for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 128) { if (a < 0) a = x; b = x } rows.push(a < 0 ? null : [a, b]) }
  const y0 = rows.findIndex(Boolean), y1 = rows.length - 1 - [...rows].reverse().findIndex(Boolean)
  return { W, H, rows, y0, y1 }
}
// 위(top) 또는 아래(bottom) frac 안에서 가장 넓은 줄 → 원 지름 · 중심(캔버스 중심 기준)
async function disc(buf, where, frac) {
  const { W, H, rows, y0, y1 } = await alphaRows(buf)
  const span = (y1 - y0) * frac
  let best = { w: 0, x: 0 }
  const from = where === 'top' ? y0 : y1 - span, to = where === 'top' ? y0 + span : y1
  for (let y = Math.round(from); y <= to; y++) { const r = rows[y]; if (r && r[1] - r[0] + 1 > best.w) best = { w: r[1] - r[0] + 1, x: (r[0] + r[1]) / 2 } }
  const cy = where === 'top' ? y0 + best.w / 2 : y1 - best.w / 2
  return { d: best.w, cx: best.x - W / 2, cy: cy - H / 2 }
}
const rotP = ([x, y], deg) => { const t = (deg * Math.PI) / 180; return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)] }

const out = JSON.parse(JSON.stringify(rig))
for (const side of ['l', 'r']) {
  const arm = rig.parts[`arm-lower-${side}`]
  // 1차 판정(18회차): 옛 둥근 손(벙어리장갑 끝)이 남아 손목이 혹처럼 보였다 →
  //   아래팔 아래 절반에서 가장 가는 줄(손목)을 찾아 그 아래를 지우고 손목 폭의 반원으로 끝을 둥글게 한다(새 arm-lower-<s>.png).
  //   손은 아래팔 뒤(z − 0.1)에 두어 둥근 팔 끝이 손목 이음 원을 덮는다. 손목 원 지름 = 손목 폭 × SCALE.
  const armBuf = await sharp(path.join(PIP, arm.file)).resize(arm.size[0], arm.size[1]).ensureAlpha().png().toBuffer()
  const A = await alphaRows(armBuf)
  const { data: ap, info: ai } = await sharp(armBuf).raw().toBuffer({ resolveWithObject: true })
  let wrist = { w: 1e9, y: 0 }
  const from = Math.round(A.y0 + (A.y1 - A.y0) * 0.45), to = Math.round(A.y1 - (A.y1 - A.y0) * 0.1)
  for (let y = from; y <= to; y++) { const r = A.rows[y]; if (r && r[1] - r[0] + 1 < wrist.w) wrist = { w: r[1] - r[0] + 1, y, x: (r[0] + r[1]) / 2 } }
  const rad = wrist.w / 2
  for (let y = wrist.y + 1; y < ai.height; y++) for (let x = 0; x < ai.width; x++) {
    if ((x - wrist.x) ** 2 + (y - wrist.y) ** 2 > rad * rad) ap[(y * ai.width + x) * 4 + 3] = 0
  }
  for (let i = 0; i < ap.length; i += 4) if (ap[i + 3] === 0) { ap[i] = ap[i + 1] = ap[i + 2] = 0 }
  await sharp(ap, { raw: { width: ai.width, height: ai.height, channels: 4 } }).png().toFile(path.join(outDir, `arm-lower-${side}.png`))
  const jl = [wrist.x - ai.width / 2, wrist.y - ai.height / 2]
  const joint = rotP(jl, arm.rotation_deg).map((v, i) => v + arm.center[i])
  out.parts[`arm-lower-${side}`] = { ...arm, note: '18회차: 옛 둥근 손을 손목에서 잘라 둥근 끝으로(손가락 손이 그 아래 이어진다)' }
  // 손: 180° 돌려 이음 원을 위로 · 아래팔 펠트 결(세부층 = 원본 − 흐림)을 입힌다
  const hand0 = await sharp(path.join(inDir, `hand-${side}.png`)).rotate(180).png().toBuffer()
  const hd0 = await disc(hand0, 'top', 0.45)
  const k = (wrist.w * SCALE) / hd0.d
  const m = await sharp(hand0).metadata()
  const Wd = Math.round(m.width * k), Hd = Math.round(m.height * k)
  const hand = await sharp(hand0).resize(Wd, Hd).png().toBuffer()
  const { data: px, info } = await sharp(hand).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  // 결 조각: 아래팔 가운데 네모(손목 위)의 세부층을 손 크기로 이어 붙인다
  const gw = Math.max(16, Math.round(wrist.w * 0.6)), gx = Math.round(wrist.x - gw / 2), gy = Math.max(0, Math.round(A.y0 + (A.y1 - A.y0) * 0.2))
  const patch = await sharp(path.join(PIP, arm.file)).resize(arm.size[0], arm.size[1]).extract({ left: gx, top: gy, width: gw, height: gw }).removeAlpha().raw().toBuffer()
  const blur = await sharp(patch, { raw: { width: gw, height: gw, channels: 3 } }).blur(4).raw().toBuffer()
  const g = (x, y, c) => { const xx = x % (2 * gw) < gw ? x % gw : gw - 1 - (x % gw), yy = y % (2 * gw) < gw ? y % gw : gw - 1 - (y % gw); const i = (yy * gw + xx) * 3 + c; return patch[i] - blur[i] }
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4
    if (px[i + 3] === 0) { px[i] = px[i + 1] = px[i + 2] = 0; continue }
    for (let c = 0; c < 3; c++) px[i + c] = Math.max(0, Math.min(255, px[i + c] + g(x, y, c)))
  }
  await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(path.join(outDir, `hand-${side}.png`))
  const off = rotP([hd0.cx * k, hd0.cy * k], arm.rotation_deg)
  const center = [Math.round(joint[0] - off[0]), Math.round(joint[1] - off[1])]
  out.parts[`hand-${side}`] = { file: `hand-${side}.png`, size: [Wd, Hd], center, rotation_deg: arm.rotation_deg, z: arm.z - 0.1, parent: `arm-lower-${side}`, joint: joint.map(Math.round), note: '18회차 손가락 있는 손 — 손목 이음 원 중심 = 관절점 · 아래팔 뒤에 겹쳐 둥근 팔 끝이 원을 덮는다' }
  console.log(side, { wrist: wrist.w, handDisc: Math.round(hd0.d * k), joint: joint.map(Math.round), center })
}
fs.writeFileSync(path.join(outDir, 'rig.json'), JSON.stringify(out, null, 2) + '\n')

// 확인 그림: 핍 rig 의 모든 조각(눈 열림·입 닫힘) + 손
const [CW, CH] = rig.canvas
const parts = Object.entries(out.parts).filter(([n]) => !['eyes-closed', 'mouth-open'].includes(n)).sort((a, b) => a[1].z - b[1].z)
const comps = []
for (const [n, p] of parts) {
  const f = fs.existsSync(path.join(outDir, p.file)) && (n.startsWith('hand-') || n.startsWith('arm-lower-')) ? path.join(outDir, p.file) : path.join(PIP, p.file)
  if (!fs.existsSync(f)) continue
  let img = sharp(f).resize(p.size[0], p.size[1]); let W = p.size[0], H = p.size[1]
  if (p.rotation_deg) { const b = await img.rotate(p.rotation_deg, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(); const mm = await sharp(b).metadata(); W = mm.width; H = mm.height; img = sharp(b) }
  comps.push({ input: await img.png().toBuffer(), left: Math.round(p.center[0] - W / 2), top: Math.round(p.center[1] - H / 2) })
}
const full = await sharp({ create: { width: CW, height: CH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(comps).png().toBuffer()
await sharp(full).toFile(path.join(outDir, '_assembled.png'))
await sharp(full).flatten({ background: '#e8e4dc' }).extract({ left: 520, top: 1050, width: 960, height: 520 }).png().toFile(path.join(outDir, '_assembled-hands.png'))
