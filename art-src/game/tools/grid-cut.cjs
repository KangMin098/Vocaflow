// art-src/game/tools/grid-cut.cjs
// 3차 §3 — 투명 바탕 격자 시트(나무 3×2 · 집 2×2)를 칸마다 한 장으로 자른다.
// 갈림 줄: k/cols(세로)·k/rows(가로) 둘레 ±12% 안에서 알파가 가장 적은 줄.
// --common: 모든 칸을 같은 크기의 정사각 캔버스에 바닥 가운데 맞춤으로 놓는다(나무 단계가 같은 축척으로 자라 보이게).
// 없으면 칸마다 알파 테두리 + 여백 4% 정사각 가운데 맞춤.
// 실행: node tools/grid-cut.cjs R3/tree-sheet.png 3 2 R3/tree-stage-1.png,...,R3/tree-stage-6.png --common
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))
const GAME = path.resolve(__dirname, '..')
const [sheetRel, colsArg, rowsArg, namesArg, ...flags] = process.argv.slice(2)
const cols = Number(colsArg), rows = Number(rowsArg)
const names = (namesArg ?? '').split(',').filter(Boolean)
const common = flags.includes('--common')
if (!sheetRel || !cols || !rows || names.length !== cols * rows) {
  console.error('usage: node tools/grid-cut.cjs <sheet> <cols> <rows> <out1,...> [--common]')
  process.exit(2)
}
const A = 24
function bestCut(sum, center, span, len) {
  const lo = Math.max(1, Math.round(center - span)), hi = Math.min(len - 2, Math.round(center + span))
  let best = lo, bv = Infinity
  for (let i = lo; i <= hi; i++) { const v = sum[i - 1] + sum[i] + sum[i + 1]; if (v < bv) { bv = v; best = i } }
  return { at: best, load: bv / 3 }
}
;(async () => {
  const src = path.join(GAME, sheetRel)
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const al = (x, y) => data[(y * W + x) * 4 + 3]
  let opaque = 0
  for (let i = 0; i < W * H; i++) if (data[i * 4 + 3] > 250) opaque++
  if (opaque / (W * H) > 0.9) { console.error('no alpha — sheet has an opaque background'); process.exit(1) }
  const colSum = new Float64Array(W), rowSum = new Float64Array(H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (al(x, y) > A) { colSum[x]++; rowSum[y]++ }
  const xs = [0], ys = [0], loads = []
  for (let k = 1; k < cols; k++) { const c = bestCut(colSum, (W * k) / cols, W * 0.12, W); xs.push(c.at); loads.push(c.load) }
  for (let k = 1; k < rows; k++) { const c = bestCut(rowSum, (H * k) / rows, H * 0.12, H); ys.push(c.at); loads.push(c.load) }
  xs.push(W); ys.push(H)
  const pieces = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = xs[c], x1 = xs[c + 1], y0 = ys[r], y1 = ys[r + 1]
    let minX = W, minY = H, maxX = -1, maxY = -1
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (al(x, y) > A) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y }
    const name = names[r * cols + c]
    if (maxX < 0) { pieces.push({ name, ok: false }); continue }
    const edge = minX === x0 || maxX === x1 - 1 || minY === y0 || maxY === y1 - 1
    pieces.push({ name, ok: true, box: [minX, minY, maxX - minX + 1, maxY - minY + 1], edge })
  }
  const big = Math.max(...pieces.filter((p) => p.ok).map((p) => Math.max(p.box[2], p.box[3])))
  const report = []
  for (const p of pieces) {
    if (!p.ok) { report.push({ name: p.name, ok: false, reason: 'empty-cell' }); continue }
    const [bx, by, w, h] = p.box
    const side = Math.round((common ? big : Math.max(w, h)) * 1.08)
    const left = Math.round((side - w) / 2)
    const top = common ? side - h - Math.round(side * 0.02) : Math.round((side - h) / 2)
    const piece = await sharp(src).extract({ left: bx, top: by, width: w, height: h }).png().toBuffer()
    const out = path.join(GAME, p.name)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: piece, left, top }]).png().toFile(out)
    execFileSync(process.execPath, [path.join(__dirname, 'defringe.cjs'), out, out, '180'])
    report.push({ name: p.name, ok: true, box: p.box, cellEdge: p.edge, side })
  }
  console.log(JSON.stringify({ cuts: { xs, ys }, maxLineLoad: Math.round(Math.max(0, ...loads)), report }))
})()
