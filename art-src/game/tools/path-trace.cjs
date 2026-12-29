// art-src/game/tools/path-trace.cjs
// 섬 1 길 지도(G/island1-path-map.png)의 길 중심선을 잰다(ROUND2 §2) — 손으로 찍은 대략의 길잡이 점은 순서만 정하고,
// 실제 중심·폭은 그림의 크림색 띠에서 잰다: 6px 마다 길잡이 선의 수직 방향으로 ±R px 을 훑어 크림색 연속 구간의 가운데와 폭을 쓴다.
// 그다음 구역마다 문 근처를 비우고 자리 여섯을 길이로 고르게 놓는다(5 × 6 = 30).
// 출력: apps/web/src/components/kids/papercut/game-art/island1-path.ts(생성물) + art-src/game/G/island1-path-check.png(겹쳐 보기)
// 실행: node art-src/game/tools/path-trace.cjs [길잡이.json]
// 15회차 — 섬 2: 길잡이에 name(출력 이름 · 상수 머리) · check(겹쳐 보기 경로) · spotsGuide(그림에 이미 그려진 빈 자리 원의 대략 중심)를 둘 수 있다.
//   spotsGuide 가 있으면 자리는 고르게 놓지 않고 그 점 둘레 크림색의 무게중심(두 번 다듬음)으로 잰다 — 구역마다 자리 수가 원 수와 같다.
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(ROOT, 'apps/web')] }))
const GUIDE_FILE = process.argv[2] || path.join(__dirname, 'island1-path-guide.json')
const GUIDE = JSON.parse(fs.readFileSync(GUIDE_FILE, 'utf8'))
const SRC = path.join(ROOT, 'art-src/game', GUIDE.src)
const NAME = GUIDE.name ?? 'island1'
const K = NAME.toUpperCase()
const OUT_TS = path.join(ROOT, `apps/web/src/components/kids/papercut/game-art/${NAME}-path.ts`)
const OUT_PNG = path.join(ROOT, 'art-src/game', GUIDE.check ?? 'G/island1-path-check.png')

const STEP = 6
const R = GUIDE.searchRadius ?? 70

function densify(poly, step) {
  const out = []
  for (let i = 1; i < poly.length; i++) {
    const [ax, ay] = poly[i - 1], [bx, by] = poly[i]
    const d = Math.hypot(bx - ax, by - ay)
    const n = Math.max(1, Math.round(d / step))
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, Math.atan2(by - ay, bx - ax)])
  }
  const last = poly[poly.length - 1], prev = poly[poly.length - 2]
  out.push([last[0], last[1], Math.atan2(last[1] - prev[1], last[0] - prev[0])])
  return out
}
const smooth = (pts, k) => pts.map((p, i) => {
  let x = 0, y = 0, n = 0
  for (let j = Math.max(0, i - k); j <= Math.min(pts.length - 1, i + k); j++) { x += pts[j][0]; y += pts[j][1]; n++ }
  return [x / n, y / n, p[2]]
})
function lengthOf(pts) { let L = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(L) } return { L, acc } }
function at(pts, acc, d) {
  let i = 1
  while (i < acc.length - 1 && acc[i] < d) i++
  const u = (d - acc[i - 1]) / (acc[i] - acc[i - 1] || 1)
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]
}
function nearestDist(pts, p) {
  let best = Infinity
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i]
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1
    const u = Math.min(1, Math.max(0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / l2))
    best = Math.min(best, Math.hypot(ax + dx * u - p[0], ay + dy * u - p[1]))
  }
  return best
}

;(async () => {
  const img = sharp(SRC).removeAlpha()
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const px = (x, y) => { const i = (Math.round(y) * W + Math.round(x)) * 3; return [data[i], data[i + 1], data[i + 2]] }
  // 길 크림색 = 길잡이 점들의 색 중앙값
  const samples = GUIDE.path.slice(1, -1).map(([x, y]) => px(x, y)).map(c => c)
  const med = [0, 1, 2].map(ch => samples.map(c => c[ch]).sort((a, b) => a - b)[Math.floor(samples.length / 2)])
  const tol = GUIDE.colorTolerance ?? 42
  const isPath = (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false
    const c = px(x, y)
    return Math.hypot(c[0] - med[0], c[1] - med[1], c[2] - med[2]) < tol
  }

  // 길 전체를 한 번에 재고, 문 자리를 중심선에 투영해 구역을 나눈다(구역 k 는 문 k 에서 끝난다)
  const widthsAt = []
  let misses = 0, total = 0
  const dense = densify(GUIDE.path, STEP)
  const centreRaw = []
  for (const [gx, gy, ang] of dense) {
    total++
    const nx = -Math.sin(ang), ny = Math.cos(ang)
    // 크림색 연속 구간(종이 결 때문에 생기는 4px 이하 끊김은 이어 본다)
    let bestRun = null
    let run = null
    let gap = 0
    const close = () => {
      const mid = (run.a + run.b) / 2
      if (run.b - run.a >= 8 && (!bestRun || Math.abs(mid) < Math.abs((bestRun.a + bestRun.b) / 2))) bestRun = run
      run = null
    }
    for (let s = -R; s <= R; s++) {
      const on = isPath(gx + nx * s, gy + ny * s)
      if (on) { if (!run) run = { a: s, b: s }; else run.b = s; gap = 0 }
      else if (run && ++gap > 4) { close(); gap = 0 }
    }
    if (run) close()
    if (!bestRun) { misses++; centreRaw.push([gx, gy, ang]); widthsAt.push(null); continue }
    const mid = (bestRun.a + bestRun.b) / 2
    widthsAt.push(bestRun.b - bestRun.a)
    centreRaw.push([gx + nx * mid, gy + ny * mid, ang])
  }
  const centre = smooth(centreRaw, 4)
  const widths = widthsAt.filter(w => w !== null)
  const { acc: cAcc } = lengthOf(centre)
  const project = (g) => { let bi = 0, bd = Infinity; centre.forEach((p, i) => { const d = Math.hypot(p[0] - g[0], p[1] - g[1]); if (d < bd) { bd = d; bi = i } }); return bi }
  const cuts = [0, ...GUIDE.gates.map(project)]
  const zones = cuts.slice(1).map((end, k) => centre.slice(cuts[k], end + 1))
  if (zones.length !== GUIDE.gates.length || zones.some(z => z.length < 4)) throw new Error('zones ' + zones.map(z => z.length))
  void cAcc
  widths.sort((a, b) => a - b)
  const pathWidth = widths[Math.floor(widths.length / 2)]

  // 자리: 구역마다 문 쪽 끝과 시작을 비우고 여섯을 길이로 고르게
  const gateClear = GUIDE.gateClearPx ?? pathWidth * 1.4
  const blob = ([x0, y0], r) => {
    let sx = 0, sy = 0, n = 0
    for (let y = Math.round(y0 - r); y <= y0 + r; y++) for (let x = Math.round(x0 - r); x <= x0 + r; x++) {
      if (Math.hypot(x - x0, y - y0) <= r && isPath(x, y)) { sx += x; sy += y; n++ }
    }
    return n ? [sx / n, sy / n] : [x0, y0]
  }
  const spotR = GUIDE.spotRadiusPx ?? 55
  const spots = GUIDE.spotsGuide
    ? GUIDE.spotsGuide.map(z => z.map(p => blob(blob(p, spotR), spotR)))
    : zones.map((z) => {
      const { L, acc } = lengthOf(z)
      const a = gateClear, b = L - gateClear
      return Array.from({ length: 6 }, (_, k) => at(z, acc, a + ((b - a) * (k + 0.5)) / 6))
    })
  const allLine = centre
  const dist = spots.flat().map(p => nearestDist(allLine, p))
  const gateDist = spots.flat().map(p => Math.min(...GUIDE.gates.map(g => Math.hypot(g[0] - p[0], g[1] - p[1]))))

  const pct = (p) => [+((p[0] / W) * 100).toFixed(2), +((p[1] / H) * 100).toFixed(2)]
  const line = zones.map(z => z.filter((_, i) => i % 3 === 0 || i === z.length - 1).map(pct))
  fs.writeFileSync(OUT_TS, `// apps/web/src/components/kids/papercut/game-art/${NAME}-path.ts
// 생성물 — art-src/game/tools/path-trace.cjs 가 ${NAME} 길 지도(${path.basename(GUIDE.src)}, ${W}×${H})의 크림색 길 띠에서 잰 중심선과 자리. 손으로 고치지 않는다.
// 값: [left %, top %] — 그림 전체 기준. 구역 ${zones.length}(선착장 → 꼭대기), 구역마다 자리 ${spots.map(z => z.length).join('·')}${GUIDE.spotsGuide ? (GUIDE.spotsGuideKind === 'path' ? '(길잡이 점 주변의 길 띠 중심)' : '(그림에 그려진 빈 자리 원의 중심)') : '(문 근처 비움)'}.
// 잰 값: 길 폭 중앙값 ${pathWidth}px(그림의 ${((pathWidth / W) * 100).toFixed(2)}% 너비) · 띠를 못 찾은 점 ${misses}/${total}
export const ${K}_PATH_ASPECT = ${W} / ${H}
/** 길 폭(그림 너비 대비 %) */
export const ${K}_PATH_WIDTH_PCT = ${((pathWidth / W) * 100).toFixed(3)}
/** 구역별 길 중심선 */
export const ${K}_PATH_LINE: readonly (readonly (readonly [number, number])[])[] = ${JSON.stringify(line)}
/** 구역 × 자리 */
export const ${K}_PATH_SPOTS: readonly (readonly (readonly [number, number])[])[] = ${JSON.stringify(spots.map(z => z.map(pct)))}
/** 구역 끝 종이 문 */
export const ${K}_PATH_GATES: readonly (readonly [number, number])[] = ${JSON.stringify(GUIDE.gates.map(pct))}
/** 꼭대기 큰 것(섬 마침) */
export const ${K}_PATH_SUMMIT: readonly [number, number] = ${JSON.stringify(pct(GUIDE.summit))}
/** 선착장(길 시작) */
export const ${K}_PATH_DOCK: readonly [number, number] = ${JSON.stringify(pct(centre[0]))}
`)
  // 겹쳐 보기
  const dot = (x, y, r, fill, stroke = '#2a2340') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${zones.map(z => `<polyline points="${z.map(p => p.slice(0, 2).map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#e0483a" stroke-width="3"/>`).join('')}${spots.flat().map(p => dot(p[0], p[1], (pathWidth * 1.2) / 2, 'rgba(255,255,255,0.55)')).join('')}${GUIDE.gates.map(g => dot(g[0], g[1], 14, '#7a3ad0', '#fff')).join('')}</svg>`
  await sharp(SRC).composite([{ input: Buffer.from(svg) }]).png().toFile(OUT_PNG)
  console.log(JSON.stringify({ zoneLengths: zones.map(z => Math.round(lengthOf(z).L)), spotSpacing: zones.map(z => Math.round((lengthOf(z).L - 2 * gateClear) / 6)), W, H, pathWidth, misses, total, cream: med, maxSpotToLinePx: +Math.max(...dist).toFixed(2), minSpotToGatePx: +Math.min(...gateDist).toFixed(1) }))
})()
