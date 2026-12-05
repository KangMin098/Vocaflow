// scripts/curriculum/exam-coverage-tabulate.mjs — node scripts/curriculum/exam-coverage-tabulate.mjs <dir> (exam-coverage.out.json 이 있는 폴더)
import fs from 'node:fs'
const S = process.argv[2]
const d = JSON.parse(fs.readFileSync(S + '/exam-coverage.out.json', 'utf8'))
const rulers = ['A_all_tokens', 'B_no_function_words', 'C_app_tokenizer']
const keys = Object.keys(d.agg).filter((k) => k.endsWith('|read')).sort()
let out = ''
for (const denom of ['all', 'resolved']) {
  for (const r of rulers) {
    out += `\n### 자 ${r} · 분모 ${denom}\n\n| 시험 | 지문 | 토큰 | 못찾음% | V3 | V4 | V5 | V6 | V7 | V8 | V9 | 95% 도달 | 98% 도달 |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`
    for (const k of keys) {
      const a = d.agg[k][r]
      const den = denom === 'all' ? a.tokens : a.tokens - a.unresolved
      let cum = 0
      const cov = a.hist.map((n) => (cum += n, (100 * cum) / den))
      const reach = (t) => { const i = cov.findIndex((c) => c >= t); return i < 0 ? '>V11' : 'V' + i }
      out += `| ${k.replace('|read', '')} | ${a.passages} | ${a.tokens} | ${((100 * a.unresolved) / a.tokens).toFixed(1)} | ${[3, 4, 5, 6, 7, 8, 9].map((l) => cov[l].toFixed(1)).join(' | ')} | ${reach(95)} | ${reach(98)} |\n`
    }
  }
}
fs.writeFileSync(S + '/exam-coverage.tables.md', out)
console.log(out)
