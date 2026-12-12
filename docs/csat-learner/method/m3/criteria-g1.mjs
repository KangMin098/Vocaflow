// docs/csat-learner/method/m3/criteria-g1.mjs
// M3 기준조 G1 — 8유형 분포 계산(573문항, 2차 holdout 2023·M2409·2018 제외). 실행: node docs/csat-learner/method/m3/criteria-g1.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
const d = JSON.parse(readFileSync(resolve(root, 'apps/web/src/lib/csat/method/item-design.json'), 'utf8'))
const EXCL = new Set(['2023', 'M2409', '2018'])
const TYPES = ['R-PURPOSE', 'R-CLAIM', 'R-GIST', 'R-TOPIC', 'R-TITLE', 'X-TITLE', 'R-IMPLY', 'R-MOOD']
const exam = (k) => k.split('#')[0]
const isRecent = (e) => /^(202[2-5])$/.test(e) || /^M2[2-5]\d\d$/.test(e)

const all = Object.entries(d.items).filter(([k]) => !EXCL.has(exam(k)))
const tally = (arr) => {
  const m = {}
  for (const v of arr) m[v] = (m[v] || 0) + 1
  return Object.entries(m).sort((a, b) => b[1] - a[1])
}
const fmt = (t, n) => t.map(([k, c]) => `${k} ${c}/${n} (${((c / n) * 100).toFixed(1)}%)`).join(' · ')

const out = { n_total: all.length, types: {} }
for (const T of TYPES) {
  const its = all.filter(([, v]) => v.type_id === T)
  const n = its.length
  const recent = its.filter(([k]) => isRecent(exam(k))).length
  const lures = its.flatMap(([, v]) => Object.values(v.lures || {}))
  const r = {
    n, recent_n: recent,
    what: tally(its.map(([, v]) => v.answer_make?.what)),
    how: tally(its.map(([, v]) => v.answer_make?.how)),
    place: tally(its.map(([, v]) => v.evidence?.place)),
    signal: tally(its.map(([, v]) => v.evidence?.signal)),
    span: tally(its.map(([, v]) => v.evidence?.span)),
    lure_change: tally(lures.map((l) => l.change)),
    lure_n: lures.length,
    must_do: tally(its.flatMap(([, v]) => v.must_do || [])),
  }
  out.types[T] = r
  console.log(`\n### ${T} n=${n} 최근5=${recent}`)
  for (const f of ['what', 'how', 'place', 'signal', 'span']) console.log(`- ${f}: ${fmt(r[f], n)}`)
  console.log(`- lure.change: ${fmt(r.lure_change, r.lure_n)}`)
  console.log(`- must_do: ${fmt(r.must_do, n)}`)
}
if (process.argv.includes('--json')) console.log(JSON.stringify(out))
