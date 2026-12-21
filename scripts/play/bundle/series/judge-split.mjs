// scripts/play/bundle/series/judge-split.mjs
// 판정 입력을 조각으로 나눈다 — 한 번에 80묶음을 주면 판정자가 앞 몇 묶음만 답했다(2026-12-21 Codex 첫 실행: 8/80).
//   node scripts/play/bundle/series/judge-split.mjs <judge-input.json> <out-dir> [묶음 수=10]
// 출력: <out-dir>/part-NN.json (judge-input 과 같은 모양, series 만 나눔). 두 판정자 모두 같은 조각을 쓴다.
import fs from 'node:fs'
import path from 'node:path'

const [inPath, outDir, sizeArg] = process.argv.slice(2)
if (!outDir) { console.error('사용: judge-split.mjs <judge-input.json> <out-dir> [size]'); process.exit(2) }
const size = Number(sizeArg ?? 10)
const doc = JSON.parse(fs.readFileSync(inPath, 'utf8'))
fs.mkdirSync(outDir, { recursive: true })
const parts = []
for (let i = 0; i * size < doc.series.length; i++) {
  const series = doc.series.slice(i * size, (i + 1) * size)
  const file = path.join(outDir, `part-${String(i + 1).padStart(2, '0')}.json`)
  fs.writeFileSync(file, JSON.stringify({ ...doc, part: i + 1, series_count: series.length, series }, null, 1) + '\n')
  parts.push({ file, series: series.length })
}
console.log(JSON.stringify(parts))
