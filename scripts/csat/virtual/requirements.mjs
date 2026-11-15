// scripts/csat/virtual/requirements.mjs
// 등급별 필요 수준표(듣기 포함 100점 기준) — 2판 응답지에서 등급 g 학습자의 칸별 정답률을 구해 만든다. 파일만 읽는다. 합성 자료에서 나온 표다.
//   node scripts/csat/virtual/requirements.mjs --materials <_v/materials> --v2 <_v/v2> --out docs/csat-learner/v5/grade-requirements-v2.json [--n 200]
//   칸 = 독해 과제 9 × 난도 4 + 듣기 과제(L1~L3 · --listening 의 유형 대응) × 난도 4.  난도 D1~D4 = 응답 통계 오답률 대역(< 0.15 · < 0.35 · < 0.55 · 그 위)
//   안정 칸(stable) = 그 등급 학습자의 정답률 ≥ 0.75 · 문항 수 10 이상인 칸
//   딱 맞춘 판(exact)  = 목표 등급 g 의 안정 칸   ·   한 단계 여유 판(margin) = 한 등급 위(g − 1)의 안정 칸(1등급은 정답률 ≥ 0.9)
//   다음 등급으로 가려면 새로 맞혀야 하는 칸(next) = (g − 1)의 안정 칸 − g 의 안정 칸
import fs from 'node:fs'
import path from 'node:path'
import { loadExams, loadListeningTasks } from './materials.mjs'
import { generateGrade, groupOf, withB } from './model.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const exams = loadExams(arg('--materials')), params = JSON.parse(fs.readFileSync(path.join(arg('--v2'), 'params.json'), 'utf8')), N = Number(arg('--n', '200'))
const LT = loadListeningTasks(arg('--listening'))
const cellGroup = (it) => (it.section === 'listening' ? LT.get(it.item_id)?.task ?? 'LISTEN' : groupOf(it))
const STABLE = 0.75, MIN_ITEMS = 10
const cells = {}, scores = {}, itemsPerCell = {}
for (const ex of exams) {
  const items = withB(ex.items, params)
  const cellOf = items.map((it) => `${cellGroup(it)}-D${it.level}`)
  for (const c of cellOf) itemsPerCell[c] = (itemsPerCell[c] ?? 0) + 1
  const rIdx = items.map((it, i) => (it.section === 'reading' ? i : -1)).filter((i) => i >= 0), lIdx = items.map((it, i) => (it.section === 'listening' ? i : -1)).filter((i) => i >= 0)
  for (let g = 1; g <= 9; g++) {
    const sheets = generateGrade({ items, grade: g, n: N, seed: `req|${ex.exam_id}`, type: 'balanced', params })
    for (const s of sheets) {
      let r = 0, l = 0
      s.choices.forEach((ch, i) => { const ok = ch === items[i].answer ? 1 : 0; const c = ((cells[g] ??= {})[cellOf[i]] ??= [0, 0]); c[0] += ok; c[1]++; if (items[i].section === 'reading') r += ok * items[i].points; else l += ok * items[i].points })
      ;(scores[g] ??= { r: [], l: [], t: [] }).r.push(r); scores[g].l.push(l); scores[g].t.push(s.score)
    }
    scores[g].rMax = rIdx.reduce((x, i) => x + items[i].points, 0); scores[g].lMax = lIdx.reduce((x, i) => x + items[i].points, 0)
  }
}
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length * p)] }
const rate = (g, c) => (cells[g]?.[c] ? cells[g][c][0] / cells[g][c][1] : null)
const allCells = Object.keys(itemsPerCell).filter((c) => itemsPerCell[c] >= MIN_ITEMS && !c.startsWith('OTHER')).sort()
const stable = (g, th = STABLE) => allCells.filter((c) => (rate(g, c) ?? 0) >= th)
const toLevels = (list) => { const o = {}; for (const c of list) { const [t, l] = c.split('-D'); o[t] = Math.max(o[t] ?? 0, Number(l)) } return o }
const grades = {}
for (let g = 1; g <= 9; g++) {
  const exact = stable(g), margin = g === 1 ? stable(1, 0.9) : stable(g - 1)
  grades[g] = {
    target: { total: med(scores[g].t), reading: med(scores[g].r), readingMax: scores[g].rMax, listening: med(scores[g].l), listeningMax: scores[g].lMax, readingP25: q(scores[g].r, 0.25), readingP75: q(scores[g].r, 0.75), listeningP25: q(scores[g].l, 0.25), listeningP75: q(scores[g].l, 0.75) },
    exact: { cells: exact, maxLevel: toLevels(exact) },
    margin: { cells: margin, maxLevel: toLevels(margin), note: g === 1 ? '1등급은 위 등급이 없어 정답률 0.9 이상 칸' : `${g - 1}등급 학습자의 안정 칸` },
    nextGradeNeeds: g === 1 ? [] : stable(g - 1).filter((c) => !exact.includes(c)).map((c) => ({ cell: c, now: +rate(g, c).toFixed(2), target: +rate(g - 1, c).toFixed(2) })),
    cellRates: Object.fromEntries(allCells.map((c) => [c, +rate(g, c).toFixed(3)])),
  }
}
const out = { '$comment': '등급별 필요 수준표 v2(제안 · 합성 응답지에서 산출). 듣기 포함 100점 절대 등급. 칸 = 과제(독해 9 · 듣기 L1~L3 · 유형을 못 붙인 듣기 문항은 LISTEN) × 난도(D1~D4 = 응답 통계 오답률 대역 < 0.15 · < 0.35 · < 0.55 · 그 위). stable = 그 등급 가상 학습자의 정답률 ≥ 0.75. 합성 자료에서 나온 표이며 실제 학습자 자료가 아니다.', synthetic_source: true, params_rev: params.rev, exams: exams.length, sheetsPerExamGrade: N, stableThreshold: STABLE, minItemsPerCell: MIN_ITEMS, listeningItemsWithTask: [...LT.values()].filter((x) => x.task).length, cells: allCells, itemsPerCell: Object.fromEntries(allCells.map((c) => [c, itemsPerCell[c]])), grades }
fs.writeFileSync(arg('--out'), JSON.stringify(out, null, 1))
for (let g = 1; g <= 9; g++) console.log(`g${g} 총점 ${grades[g].target.total} · 독해 ${grades[g].target.reading}/${grades[g].target.readingMax} · 듣기 ${grades[g].target.listening}/${grades[g].target.listeningMax} | exact ${JSON.stringify(grades[g].exact.maxLevel)} | next ${grades[g].nextGradeNeeds.map((x) => x.cell + ' ' + x.now + '→' + x.target).join(', ')}`)
