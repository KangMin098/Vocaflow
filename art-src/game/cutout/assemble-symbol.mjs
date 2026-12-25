// art-src/game/cutout/assemble-symbol.mjs
// 17회차 — 섬 상징물 조각 30(레벨 5 × 유닛 6)을 한 완성 캔버스(2048²) 위 제자리 겹 그림으로 만든다(PLAN.md §2).
// 조각마다 같은 크기 캔버스 한 장(u<레벨>-<유닛>.png) — 마친 유닛 수 n 이면 차례(rig.json order)의 앞 n 장을 겹치면 된다.
// 배치: 가상 좌표에서 조각을 쌓은 뒤 전체 상자를 캔버스의 90% 안에 맞춘다(크기·자리 모두 같은 배율).
// 사용(art-src/game 에서): node cutout/assemble-symbol.mjs <symbol> <pieces dir> <out dir>
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
const C = 2048

// 조각 내용 크기(10% 여백 제외)
const content = async (f) => { const m = await sharp(f).metadata(); return { W: m.width, H: m.height, cw: m.width / 1.2, ch: m.height / 1.2 } }

/** 각 레이아웃은 [{ name, level, unit, x, y (내용 중심), w (내용 폭), rot }] 를 가상 좌표로 돌려준다 */
const LAYOUTS = {
  async conch(dir) {
    const P = []
    const get = (n) => content(path.join(dir, `${n}.png`))
    // 레벨 1 받침: 원판 여섯, 아래가 가장 크다. 다음 원판의 아랫변 = 앞 원판 아랫변 − 앞 원판 높이의 38%
    const baseW = [900, 800, 712, 634, 564, 502]
    let bottom = 0, topY = 0
    for (let i = 0; i < 6; i++) {
      const c = await get(`l1-${i + 1}`); const h = baseW[i] * c.ch / c.cw
      const cy = bottom - h / 2
      P.push({ name: `l1-${i + 1}`, level: 1, unit: i + 1, x: 0, y: cy, w: baseW[i], rot: 0 })
      topY = bottom - h; bottom -= h * 0.38
    }
    // 레벨 2 소라 몸: 몸통 + 고리 넷 + 꼭지 — 받침 윗면 안쪽에 앉고, 고리는 앞 조각 높이의 74% 위에 놓는다
    const shellW = [540, 470, 410, 350, 292, 230]
    bottom = topY + (await get('l1-6')).ch * (baseW[5] / (await get('l1-6')).cw) * 0.45
    let shellTop = 0, bodyMid = 0, bodyH = 0
    for (let i = 0; i < 6; i++) {
      const c = await get(`l2-${i + 1}`); const h = shellW[i] * c.ch / c.cw
      P.push({ name: `l2-${i + 1}`, level: 2, unit: i + 1, x: 0, y: bottom - h / 2, w: shellW[i], rot: 0 })
      if (i === 0) { bodyMid = bottom - h / 2; bodyH = h }
      shellTop = bottom - h
      bottom -= h * (i === 0 ? 0.82 : 0.7)
    }
    // 레벨 3 바람길: 소라 몸 오른쪽에서 짧은 띠부터 긴 띠까지 아래→위로 부채처럼
    const windW = [230, 290, 350, 400, 450, 500]
    for (let i = 0; i < 6; i++) P.push({ name: `l3-${i + 1}`, level: 3, unit: i + 1, x: shellW[0] / 2 - 50 + windW[i] / 2, y: bodyMid + bodyH * 0.42 - i * bodyH * 0.24, w: windW[i], rot: -6 })
    // 레벨 4 나팔: 입대 → 벌어진 끝 한 줄, 조각 끝을 8% 겹친다
    const hornLen = [150, 200, 200, 210, 220, 260]
    // 입대를 소라 입구 가운데에 꽂고 왼쪽 위로 뻗는다(소리가 나팔로 나간다)
    const ang = (205 * Math.PI) / 180
    let sx = -shellW[0] * 0.05, sy = bodyMid + bodyH * 0.12
    for (let i = 0; i < 6; i++) {
      const L = hornLen[i]
      const cx = sx + Math.cos(ang) * L / 2, cy = sy + Math.sin(ang) * L / 2
      P.push({ name: `l4-${i + 1}`, level: 4, unit: i + 1, x: cx, y: cy, w: L, rot: 205 })
      sx += Math.cos(ang) * L * 0.92; sy += Math.sin(ang) * L * 0.92
    }
    // 레벨 5 깃발: 꼭지 위 깃대, 깃대 오른쪽에 삼각 깃 넷을 위에서 아래로, 꼭대기 구슬
    const pole = await get('l5-1'); const poleH = 420, poleW = poleH * pole.cw / pole.ch
    const poleBottom = shellTop + 40
    P.push({ name: 'l5-1', level: 5, unit: 1, x: 0, y: poleBottom - poleH / 2, w: poleW, rot: 0 })
    for (let i = 0; i < 4; i++) P.push({ name: `l5-${i + 2}`, level: 5, unit: i + 2, x: poleW / 2 + 70, y: poleBottom - poleH + 70 + i * 74, w: 150, rot: 0 })
    P.push({ name: 'l5-6', level: 5, unit: 6, x: 0, y: poleBottom - poleH - 20, w: 70, rot: 0 })
    return P
  },
}

const DESIGN = { conch: "섬 1 소리 「큰 소라」: 레벨 1 받침(골판지 원판 6층) · 레벨 2 소라 몸(몸통·고리 넷·꼭지) · 레벨 3 바람길(소라 오른쪽에서 나오는 종이 바람 띠 6) · 레벨 4 종 없는 나팔(소라 입구에 꽂힌 마디 6) · 레벨 5 꼭대기 깃발(깃대·삼각 깃 넷·구슬)" }

// 겹 순서: 레벨·유닛 차례 그대로(나중 조각이 위). 단 받침(1)은 나팔(4)보다 아래, 깃발 천(5)은 깃대 위.
export async function assemble(symbol, dir, outDir) {
  const P = await LAYOUTS[symbol](dir)
  // 회전 뒤 크기로 전체 상자
  const items = []
  for (const p of P) {
    const c = await content(path.join(dir, `${p.name}.png`))
    const s = p.w / c.cw
    const W = c.W * s, H = c.H * s
    const r = (p.rot * Math.PI) / 180
    const bw = Math.abs(W * Math.cos(r)) + Math.abs(H * Math.sin(r)), bh = Math.abs(W * Math.sin(r)) + Math.abs(H * Math.cos(r))
    items.push({ ...p, W, H, bw, bh })
  }
  const x0 = Math.min(...items.map((i) => i.x - i.bw / 2)), x1 = Math.max(...items.map((i) => i.x + i.bw / 2))
  const y0 = Math.min(...items.map((i) => i.y - i.bh / 2)), y1 = Math.max(...items.map((i) => i.y + i.bh / 2))
  const f = (0.9 * C) / Math.max(x1 - x0, y1 - y0)
  const ox = C / 2 - ((x0 + x1) / 2) * f, oy = C / 2 - ((y0 + y1) / 2) * f
  fs.mkdirSync(outDir, { recursive: true })
  const rig = { symbol, design: DESIGN[symbol] || '', canvas: [C, C], how: '마친 유닛 수 n → order 의 앞 n 장을 같은 자리(0,0)에 겹친다', order: [], pieces: {} }
  const layers = []
  for (const it of items) {
    const W = Math.max(1, Math.round(it.W * f)), H = Math.max(1, Math.round(it.H * f))
    let buf = await sharp(path.join(dir, `${it.name}.png`)).resize(W, H).png().toBuffer()
    if (it.rot) buf = await sharp(buf).rotate(it.rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
    const m = await sharp(buf).metadata()
    const left = Math.round(ox + it.x * f - m.width / 2), top = Math.round(oy + it.y * f - m.height / 2)
    const file = `u${it.level}-${it.unit}.png`
    // 청록 번짐 정리(cut.mjs 와 같은 규칙) 후 완성 캔버스 한 장으로
    const { data: px, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    for (let i = 0; i < px.length; i += 4) { const t = px[i] + 30; if (Math.min(px[i + 1], px[i + 2]) > t) { px[i + 1] = Math.min(px[i + 1], t); px[i + 2] = Math.min(px[i + 2], t) } if (px[i + 3] === 0) px[i] = px[i + 1] = px[i + 2] = 0 }
    const clean = await sharp(px, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer()
    await sharp({ create: { width: C, height: C, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: clean, left, top }]).png().toFile(path.join(outDir, file))
    rig.order.push(file)
    rig.pieces[file] = { level: it.level, unit: it.unit, box: [left, top, m.width, m.height] }
    layers.push(file)
  }
  // 레벨 4(나팔)는 받침 뒤에서 나오도록 받침보다 먼저 그리면 좋지만, 유닛 차례(1→30)를 지키는 것이 계약이다 — 겹 순서 = order.
  fs.writeFileSync(path.join(outDir, 'rig.json'), JSON.stringify(rig, null, 2) + '\n')
  const stack = async (n, file) => sharp({ create: { width: C, height: C, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers.slice(0, n).map((l) => ({ input: path.join(outDir, l) }))).png().toFile(file)
  await stack(30, path.join(outDir, '_assembled.png'))
  // 진행 띠: 6 · 12 · 18 · 24 · 30 조각
  const strip = []
  for (const [i, n] of [6, 12, 18, 24, 30].entries()) {
    const b = await sharp(await stack(n, path.join(outDir, `_n${n}.tmp.png`)).then(() => path.join(outDir, `_n${n}.tmp.png`))).flatten({ background: '#e8e4dc' }).resize(560).png().toBuffer()
    fs.rmSync(path.join(outDir, `_n${n}.tmp.png`))
    strip.push({ input: b, left: i * 560, top: 0 })
  }
  await sharp({ create: { width: 560 * 5, height: 560, channels: 3, background: '#e8e4dc' } }).composite(strip).png().toFile(path.join(outDir, '_progress.png'))
  return rig
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [sym, dir, out] = process.argv.slice(2)
  const r = await assemble(sym, dir, out)
  console.log(JSON.stringify({ symbol: r.symbol, pieces: r.order.length }))
}
