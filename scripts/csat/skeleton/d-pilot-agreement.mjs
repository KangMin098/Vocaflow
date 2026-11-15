// scripts/csat/skeleton/d-pilot-agreement.mjs
// S4 E6 — 설계형 진단 문항 시범의 검수 집계: 정답 유일성 + 오답-원인 1:1 일치도(Fleiss κ · 설계 의도와의 일치율). 파일만 읽는다.
//   node scripts/csat/skeleton/d-pilot-agreement.mjs --dir <_s/cause-evidence/d-pilot>
import fs from 'node:fs'
import path from 'node:path'

const DIR = process.argv[process.argv.indexOf('--dir') + 1]
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
const key = read('key.json'), R = ['r1', 'r2', 'r3'].map((r) => new Map(read(`review/${r}.json`).map((x) => [x.qid, x])))
const CATS = ['K2', 'P1', 'D2', 'J2', 'J4', 'NONE']

let uniqueOk = 0
const itemRows = [], units = [] // units = 오답 선지 하나(설계 원인 · 세 검수자의 원인)
for (const k of key) {
  const rs = R.map((m) => m.get(k.qid))
  const answers = rs.map((r) => r?.answer), amb = rs.filter((r) => r?.ambiguous).length
  const unique = answers.every((a) => a === k.answer) && amb === 0
  if (unique) uniqueOk++
  const opts = Object.entries(k.roles).filter(([, role]) => role !== 'answer')
  let designHit = 0
  for (const [no, role] of opts) {
    // 검수자가 정답을 다르게 골랐으면 그 검수자는 이 선지에 원인을 안 붙였을 수 있다 → 'NONE' 으로 센다
    const labels = rs.map((r) => r?.options?.[no]?.cause ?? 'NONE')
    units.push({ qid: k.qid, id: k.id, no, design: role, labels, also: rs.map((r) => r?.options?.[no]?.also ?? null) })
    designHit += labels.filter((l) => l === role).length
  }
  itemRows.push({ qid: k.qid, id: k.id, focal: k.focal, answer: k.answer, reviewerAnswers: answers, ambiguousFlags: amb, unique, designAgreement: +(designHit / 9).toFixed(2) })
}
// Fleiss κ(세 검수자 · 범주 6)
const n = 3, N = units.length
const pj = Object.fromEntries(CATS.map((c) => [c, units.reduce((s, u) => s + u.labels.filter((l) => l === c).length, 0) / (N * n)]))
const Pbar = units.reduce((s, u) => s + (CATS.reduce((a, c) => a + u.labels.filter((l) => l === c).length ** 2, 0) - n) / (n * (n - 1)), 0) / N
const Pe = CATS.reduce((s, c) => s + pj[c] ** 2, 0)
const fleiss = (Pbar - Pe) / (1 - Pe)
// 검수자마다 설계 의도와의 κ(Cohen)
const cohen = (a, b) => { const po = a.filter((x, i) => x === b[i]).length / a.length; const pe = CATS.reduce((s, c) => s + (a.filter((x) => x === c).length / a.length) * (b.filter((x) => x === c).length / b.length), 0); return (po - pe) / (1 - pe) }
const design = units.map((u) => u.design)
const perReviewer = [0, 1, 2].map((i) => { const lab = units.map((u) => u.labels[i]); return { agree: +(lab.filter((l, j) => l === design[j]).length / N).toFixed(3), kappa: +cohen(lab, design).toFixed(3) } })
const majority = units.map((u) => { const c = {}; for (const l of u.labels) c[l] = (c[l] ?? 0) + 1; const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return top[1] >= 2 ? top[0] : null })
const byCause = Object.fromEntries(CATS.slice(0, 5).map((c) => { const us = units.filter((u) => u.design === c); return [c, { options: us.length, allThreeMatchDesign: us.filter((u) => u.labels.every((l) => l === c)).length, majorityMatchesDesign: us.filter((u, i) => majority[units.indexOf(u)] === c).length, labelledAs: Object.fromEntries(CATS.map((x) => [x, us.reduce((s, u) => s + u.labels.filter((l) => l === x).length, 0)]).filter(([, v]) => v)) }] }))
const cleanItems = itemRows.filter((r) => r.unique && units.filter((u) => u.qid === r.qid).every((u) => majority[units.indexOf(u)] === u.design))
const out = {
  items: key.length, wrongOptions: N,
  uniqueness: { pass: uniqueOk, of: key.length, failing: itemRows.filter((r) => !r.unique).map((r) => ({ id: r.id, key: r.answer, reviewers: r.reviewerAnswers, ambiguousFlags: r.ambiguousFlags })) },
  optionCause: { fleissKappa: +fleiss.toFixed(3), allThreeAgree: units.filter((u) => new Set(u.labels).size === 1).length, allThreeMatchDesign: units.filter((u) => u.labels.every((l) => l === u.design)).length, majorityMatchesDesign: units.filter((u, i) => majority[i] === u.design).length, designAgreementRate: +(units.reduce((s, u) => s + u.labels.filter((l) => l === u.design).length, 0) / (N * n)).toFixed(3), perReviewerVsDesign: perReviewer, byCause },
  itemsFullyClean: { count: cleanItems.length, ids: cleanItems.map((r) => r.id) },
  mismatches: units.filter((u, i) => majority[i] !== u.design).map((u) => ({ id: u.id, no: u.no, design: u.design, labels: u.labels })),
}
fs.writeFileSync(path.join(DIR, 'agreement.json'), JSON.stringify(out, null, 1))
console.log(JSON.stringify({ uniqueness: out.uniqueness, kappa: out.optionCause.fleissKappa, allThreeAgree: out.optionCause.allThreeAgree, allThreeMatchDesign: out.optionCause.allThreeMatchDesign, majorityMatchesDesign: out.optionCause.majorityMatchesDesign, of: N, designRate: out.optionCause.designAgreementRate, perReviewer, clean: out.itemsFullyClean.count }, null, 1))
for (const [c, v] of Object.entries(byCause)) console.log(c, JSON.stringify(v))
console.log(out.mismatches.map((m) => `${m.id}#${m.no} ${m.design}→${m.labels.join('/')}`).join('  '))
