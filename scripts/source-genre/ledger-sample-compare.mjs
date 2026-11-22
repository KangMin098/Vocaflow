// scripts/source-genre/ledger-sample-compare.mjs
//
// 원장 갈래 「지금 값 정확도」 — work/<run>/chunk-NN.json 의 current(genre · domain)를 대응표(_ledger-map)로 규칙 값에 옮겨
// 판정자 출력(chunk-NN.out.json · genre-judge-1 꼴)과 견준다. 열(mode · field · register)마다 match · mismatch · unmapped · unjudged 와
// 정확도 = match ÷ (match + mismatch), 지금 값별 혼동표(지금 값 → 판정 값 수), 층(원천 · 띠)별 정확도를 낸다.
// 읽기만 한다(DB · 파일 쓰기 없음 · --out 을 주면 그 파일에만 씀). 재실행 안전.
//
// --out-dir <run> : 판정 출력(chunk-NN.out.json)을 다른 run 폴더(예: current 를 뺀 판정용 사본 ledger-300-blind)에서 읽는다.
// 실행: node scripts/source-genre/ledger-sample-compare.mjs --run ledger-300 [--out-dir ledger-300-blind] [--out <json>] [--bundle-confusion <json>]
// --bundle-confusion: 지금 genre → 판정 묶음(_shortfall.bundleOf · register 로 학술/에세이 · 기사 꼴은 기사) 수 — genre-shortfall --confusion 입력.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { compareColumn, mapLedgerSpan } from './_ledger-map.mjs'
import { genreRowProblem, JUDGED_COLUMNS } from './_genre.mjs'
import { bundleConfusion } from './_shortfall.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const arg = (k) => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1] }
const run = arg('run')
if (!run || !/^[A-Za-z0-9-]{3,64}$/.test(run)) { console.error('--run 필요'); process.exit(2) }
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
const outRun = arg('out-dir') ?? run
if (!/^[A-Za-z0-9-]{3,64}$/.test(outRun)) { console.error('--out-dir 이 run 이름 꼴이 아니다'); process.exit(2) }
const outDir = path.join(ROOT, 'scripts/source-genre/work', outRun)
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

export function compareRows(pairs) {
  const cols = ['mode', 'field', 'register']
  const total = Object.fromEntries(cols.map((c) => [c, { match: 0, mismatch: 0, unmapped: 0, unjudged: 0 }]))
  const confusion = Object.fromEntries(cols.map((c) => [c, {}]))
  const byStratum = {}
  for (const { item, judged } of pairs) {
    const mapped = mapLedgerSpan(item.current)
    const st = (byStratum[`${item.source}|${item.band}`] ??= Object.fromEntries(cols.map((c) => [c, { match: 0, mismatch: 0 }])))
    for (const c of cols) {
      const r = compareColumn(mapped[c], judged?.[c] ?? null)
      total[c][r]++
      if (r === 'match' || r === 'mismatch') st[c][r]++
      if (judged?.[c] != null) {
        const from = c === 'field' ? item.current.domain : item.current.genre
        const row = (confusion[c][from] ??= {})
        row[judged[c]] = (row[judged[c]] ?? 0) + 1
      }
    }
  }
  const acc = (x) => (x.match + x.mismatch ? Math.round((x.match / (x.match + x.mismatch)) * 1000) / 1000 : null)
  return {
    accuracy: Object.fromEntries(cols.map((c) => [c, { ...total[c], accuracy: acc(total[c]) }])),
    by_stratum: Object.fromEntries(Object.entries(byStratum).map(([k, v]) => [k, Object.fromEntries(cols.map((c) => [c, { n: v[c].match + v[c].mismatch, accuracy: acc(v[c]) }]))])),
    confusion,
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!fs.existsSync(dir)) { console.error(`없음: ${dir}`); process.exit(2) }
  const pairs = []
  const skip = {}
  let missingOut = 0
  for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
    const out = path.join(outDir, f.replace(/\.json$/, '.out.json'))
    const inp = read(path.join(dir, f))
    const got = fs.existsSync(out) ? new Map((read(out).items ?? []).map((r) => [r.item_id, r])) : null
    if (!got) missingOut++
    for (const item of inp.items) {
      let judged = got?.get(item.item_id) ?? null
      const problem = judged ? genreRowProblem(judged, JUDGED_COLUMNS) : null
      if (problem) { skip[problem] = (skip[problem] ?? 0) + 1; judged = null }
      pairs.push({ item, judged })
    }
  }
  const result = { run, out_dir: outRun, items: pairs.length, judged: pairs.filter((p) => p.judged).length, missing_out: missingOut, skipped: skip, ...compareRows(pairs) }
  if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(result, null, 2))
  if (arg('bundle-confusion')) fs.writeFileSync(arg('bundle-confusion'), JSON.stringify(bundleConfusion(pairs.map((p) => ({ current: p.item.current, judged: p.judged }))), null, 2))
  console.log(JSON.stringify(result, null, 2))
}
