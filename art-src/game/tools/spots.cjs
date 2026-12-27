// art-src/game/tools/spots.cjs
// 섬 1 안 지도(D/island1-level-map.png, 1536×1024)의 자리 서른 곳 — 구역 다섯의 길 중심선을 눈으로 잡고(픽셀), 구역마다 여섯 점을 고르게 뽑는다.
// 출력: apps/web/src/components/kids/papercut/game-art/island1-spots.ts (화면 % 좌표) + art-src/game/D/island1-spots-check.png(겹쳐 보기)
const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(ROOT, 'apps/web')] }))
const W = 1536, H = 1024
// 구역 길 중심선(바닷가 선착장 → 큰 소라). 각 구역 끝에 종이 문이 있다.
const ZONES = [
  [[300, 806], [430, 814], [560, 828], [690, 826], [770, 814]],
  [[850, 786], [1000, 730], [1150, 712], [1290, 698], [1372, 648], [1378, 596]],
  [[1290, 520], [1150, 512], [1000, 530], [850, 548], [700, 552], [560, 548]],
  [[405, 560], [320, 538], [235, 478], [150, 418], [168, 346], [300, 318], [415, 302]],
  [[555, 268], [700, 262], [830, 284], [960, 290], [1045, 292]],
]
const GATES = [[790, 800], [1372, 552], [478, 530], [468, 282], [1062, 262]]
function sample(poly, n) {
  const seg = []
  let total = 0
  for (let i = 1; i < poly.length; i++) { const d = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]); seg.push(d); total += d }
  const out = []
  for (let k = 0; k < n; k++) {
    let t = ((k + 0.5) / n) * total
    let i = 0
    while (t > seg[i] && i < seg.length - 1) { t -= seg[i]; i++ }
    const r = t / seg[i]
    out.push([poly[i][0] + (poly[i + 1][0] - poly[i][0]) * r, poly[i][1] + (poly[i + 1][1] - poly[i][1]) * r])
  }
  return out
}
const spots = ZONES.map((z) => sample(z, 6))
const pct = (p) => [+(p[0] / W * 100).toFixed(2), +(p[1] / H * 100).toFixed(2)]
const gen = path.join(ROOT, 'apps/web/src/components/kids/papercut/game-art/island1-spots.ts')
fs.writeFileSync(gen, `// apps/web/src/components/kids/papercut/game-art/island1-spots.ts
// 생성물 — art-src/game/tools/spots.cjs 가 섬 1 안 지도 그림(island1-level-map, ${W}×${H})에서 잰 자리. 손으로 고치지 않는다.
// 값: [left %, top %] — 그림 전체 기준. 구역(레벨) 다섯 × 자리(유닛) 여섯, 바닷가 → 큰 소라 차례.
export const ISLAND1_ASPECT = ${W} / ${H}
export const ISLAND1_SPOTS: readonly (readonly (readonly [number, number])[])[] = ${JSON.stringify(spots.map((z) => z.map(pct)))}
/** 구역 끝 종이 문 자리 */
export const ISLAND1_GATES: readonly (readonly [number, number])[] = ${JSON.stringify(GATES.map(pct))}
/** 꼭대기 큰 소라(섬 마침) */
export const ISLAND1_SUMMIT: readonly [number, number] = ${JSON.stringify(pct([1230, 190]))}
`)
const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${spots.flat().map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="22" fill="none" stroke="#e0007a" stroke-width="5"/><text x="${x - 10}" y="${y + 7}" font-size="20" fill="#000">${i + 1}</text>`).join('')}${GATES.map(([x, y]) => `<rect x="${x - 15}" y="${y - 15}" width="30" height="30" fill="none" stroke="#0040ff" stroke-width="5"/>`).join('')}</svg>`
sharp(path.resolve(__dirname, '../D/island1-level-map.png')).composite([{ input: Buffer.from(svg) }]).png().toFile(path.resolve(__dirname, '../D/island1-spots-check.png')).then(() => console.log('ok'))
