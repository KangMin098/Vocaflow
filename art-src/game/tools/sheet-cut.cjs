// art-src/game/tools/sheet-cut.cjs
// 3차 §1 — 2×2 낱말 시트(투명 바탕)를 낱말마다 한 장으로 자른다.
// 가운데 35~65% 안에서 알파가 가장 적은 세로줄로 좌우를, 각 반쪽에서 가장 적은 가로줄로 위아래를 가른다(그림이 가운데에 몰려도 맞게).
// 칸마다 알파 테두리로 잘라 여백 4%를 두고 정사각 투명 캔버스(긴 변 기준)에 가운데 놓는다.
// 갈림 줄에 불투명 화소가 많이 걸리면(물건이 서로 닿음) 그 칸을 「닿음」으로 표시해 판정에서 다시 보게 한다.
// 실행: node tools/sheet-cut.cjs   (W/sheet-NN.png + q/w.json → W/words/<낱말>.png, W/cut-report.json)
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const sharp = require(require.resolve('sharp', { paths: [path.resolve(__dirname, '../../../apps/web')] }))
const GAME = path.resolve(__dirname, '..')
// --q <큐 json> --out <폴더>(GAME 기준): 다시 그리기 회차(w-r2.json → W/words-r2) 도 같은 도구로 자른다
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const Q = JSON.parse(fs.readFileSync(path.resolve(GAME, arg('--q', 'tools/q/w.json')), 'utf8'))
const OUT = path.join(GAME, arg('--out', 'W/words'))
fs.mkdirSync(OUT, { recursive: true })

const A = 24 // 알파 문턱
function bestCut(sum, lo, hi) {
  let best = lo, bv = Infinity
  for (let i = lo; i < hi; i++) { const v = sum[i] + (sum[i - 1] ?? 0) + (sum[i + 1] ?? 0); if (v < bv) { bv = v; best = i } }
  return { at: best, load: bv / 3 }
}
async function cut(sheet, words) {
  const src = path.join(GAME, sheet)
  if (!fs.existsSync(src)) return words.map((w) => ({ word: w, ok: false, reason: 'no-sheet' }))
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const al = (x, y) => data[(y * W + x) * 4 + 3]
  let opaque = 0
  for (let i = 0; i < W * H; i++) if (data[i * 4 + 3] > 250) opaque++
  if (opaque / (W * H) > 0.9) return words.map((w) => ({ word: w, ok: false, reason: 'no-alpha' }))
  const col = new Float64Array(W)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (al(x, y) > A) col[x]++
  const vx = bestCut(col, Math.round(W * 0.35), Math.round(W * 0.65))
  const halves = [[0, vx.at], [vx.at, W]]
  const cells = []
  for (const [x0, x1] of halves) {
    const row = new Float64Array(H)
    for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) if (al(x, y) > A) row[y]++
    const hy = bestCut(row, Math.round(H * 0.35), Math.round(H * 0.65))
    cells.push({ x0, x1, y0: 0, y1: hy.at, touch: Math.max(vx.load, hy.load) }, { x0, x1, y0: hy.at, y1: H, touch: Math.max(vx.load, hy.load) })
  }
  // 칸 순서: 왼위·오위·왼아래·오아래 (시트 프롬프트 순서)
  const order = [cells[0], cells[2], cells[1], cells[3]]
  const res = []
  for (let k = 0; k < words.length; k++) {
    const c = order[k]
    let minX = W, minY = H, maxX = -1, maxY = -1
    for (let y = c.y0; y < c.y1; y++) for (let x = c.x0; x < c.x1; x++) if (al(x, y) > A) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y }
    if (maxX < 0) { res.push({ word: words[k], ok: false, reason: 'empty-cell' }); continue }
    const w = maxX - minX + 1, h = maxY - minY + 1
    const edge = minX === c.x0 || maxX === c.x1 - 1 || minY === c.y0 || maxY === c.y1 - 1
    const side = Math.round(Math.max(w, h) * 1.08)
    const piece = await sharp(src).extract({ left: minX, top: minY, width: w, height: h }).png().toBuffer()
    const out = path.join(OUT, `${words[k]}.png`)
    await sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: piece, left: Math.round((side - w) / 2), top: Math.round((side - h) / 2) }]).png().toFile(out)
    // 가장자리 색 번짐(반투명 테) 걷기 — 기존 defringe(문턱 180: 빗방울 실 같은 가는 종이도 남긴다)
    execFileSync(process.execPath, [path.join(__dirname, 'defringe.cjs'), out, out, '180'])
    res.push({ word: words[k], ok: true, file: path.relative(GAME, out).replace(/\\/g, '/'), box: [minX, minY, w, h], cellEdge: edge, touch: Math.round(c.touch) })
  }
  return res
}
;(async () => {
  const report = []
  for (const s of Q) report.push(...(await cut(s.rel, s.words)))
  fs.writeFileSync(path.join(OUT, '..', `cut-report${OUT.endsWith('words') ? '' : '-' + path.basename(OUT)}.json`), JSON.stringify(report, null, 1))
  const bad = report.filter((r) => !r.ok || r.cellEdge || r.touch > 2)
  console.log(`cut ${report.filter((r) => r.ok).length}/${report.length}`, bad.length ? 'check: ' + bad.map((b) => `${b.word}(${b.reason ?? (b.cellEdge ? 'edge' : 'touch ' + b.touch)})`).join(' ') : '')
})()
