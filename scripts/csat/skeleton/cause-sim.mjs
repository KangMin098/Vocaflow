// scripts/csat/skeleton/cause-sim.mjs
// 원인 판정 모형을 합성 응답지에 돌려 **동작만** 확인한다(타당성 증거가 아니다). 파일만 읽는다.
//   node scripts/csat/skeleton/cause-sim.mjs --materials <_v/materials> --v2 <_v/v2> --traps <trap-family-holdout.txt> --baseline <_s/trap-families-result.md> --out <file.json>
// 합성 학습자: 2.1판으로 2026 수능에서 등급 g 인 능력값을 뽑고, 같은 사람이 보류 5회(독해 140문항)를 푼다. 틀릴 때 고르는 오답은 실제 오답 분포 비율대로다.
//   → 이 응답지에는 「특정 함정 계열에 끌리는 사람」 이 없다. 그러므로 모형이 내는 「가능성 있음」 이상은 전부 오경보이고, 그 비율이 낮아야 정상이다.
//   따로, 한 계열에 끌리게 **심은** 학습자(그 계열 적격 선지의 선택 가중 × 4)에서 모형이 그것을 얼마나 잡는지도 본다(심은 신호의 회수).
import fs from 'node:fs'
import { rng } from '../virtual/lib.mjs'
import { HOLDOUT, loadExams } from '../virtual/materials.mjs'
import { generateGrade, offsetOf, pCorrect, TYPE_OFFSETS, withB } from '../virtual/model.mjs'
import { FAMILY_CAUSE, judgeCauses, TRAP_CAUSES, trapEligible, trapEvidence } from './cause-model.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const params = JSON.parse(fs.readFileSync(`${arg('--v2')}/params.json`, 'utf8'))
const CODE = { OP: 'OPPOSITE', IR: 'IRRELEVANT', WO: 'WORD_OVERLAP', WM: 'WORD_MEANING', PA: 'PARTIAL', OU: 'OUTSIDE', SO: 'SCOPE_OVER', SU: 'SCOPE_UNDER', RS: 'ROLE_SWAP', CO: 'CAUSAL_ORDER', NU: 'NUMERIC', RB: 'REF_BREAK', CN: 'CONNECTIVE', ST: 'STRUCTURE', CB: 'CHAIN_BREAK', GA: 'GRAMMAR_ATTRACT', SP: 'SPEAKER', LF: 'LOCAL_FIT', OT: 'OTHER' }
const AGREE = { 3: '3of3', 2: '2of3', 0: 'none' }
const traps = new Map(fs.readFileSync(arg('--traps'), 'utf8').trim().split(';').map((s) => { const [id, rest] = s.split('='); return [id, rest.split(',').map((x) => ({ no: Number(x[0]), family: CODE[x.slice(1, 3)] ?? null, agreement: AGREE[x[3]] }))] }))
// 기준선: 「R-BLANK WORD_OVERLAP:618/0.28 …」 줄
const baseline = {}
for (const line of fs.readFileSync(arg('--baseline'), 'utf8').split('\n')) {
  const m = line.match(/^([RX]-[A-Z]+) (.+)$/)
  if (m) for (const cell of m[2].trim().split(' ')) { const c = cell.match(/^([A-Z_]+):\d+\/([\d.]+)$/); if (c) (baseline[m[1]] ??= {})[c[1]] = Number(c[2]) }
}

const exams = loadExams(arg('--materials')).filter((e) => HOLDOUT.includes(e.exam_id)).map((e) => ({ ...e, items: withB(e.items, params) }))
const first = exams.find((e) => e.exam_id === '2026')
const reading = (ex) => ex.items.filter((it) => it.section === 'reading')
const eligibleItems = exams.flatMap(reading).filter((it) => (traps.get(it.item_id) ?? []).some(trapEligible)).length

/** 한 사람이 nExams 회를 푼다 → 틀린 답 목록. plant = 그 계열의 적격 선지에 가중 × 4 */
function wrongAnswers(theta, type, seed, nExams, plant = null) {
  const out = []
  let wrong = 0
  for (const ex of exams.slice(0, nExams)) for (const it of reading(ex)) {
    const r = rng(`${seed}|${it.item_id}`)
    if (r() < pCorrect(theta + offsetOf(type, it.task), it.b, it.a, params.c)) continue
    wrong++
    const opts = traps.get(it.item_id) ?? []
    const wts = it.rates.map((x, k) => { if (k + 1 === it.answer) return 0; const o = opts.find((q) => q.no === k + 1); return Math.max(x, 0.002) * (plant && o && trapEligible(o) && o.family === plant ? 4 : 1) })
    let u = r() * wts.reduce((s, x) => s + x, 0), chosen = wts.findIndex((x) => x > 0)
    for (let k = 0; k < wts.length; k++) { u -= wts[k]; if (u <= 0) { chosen = k; break } }
    out.push({ type: it.type_id, chosen: chosen + 1, options: opts.filter((o) => o.no !== it.answer) })
  }
  return { list: out, wrong }
}

const N = 200, GRADES = [1, 2, 3, 4, 5, 6, 7]
const VERDICTS = ['confirmed', 'likely', 'possible', 'not_indicated', 'undetermined']
const result = {}
for (const nExams of [1, 5]) for (const byType of [false, true]) {
  const key = `exams${nExams}_${byType ? 'byType' : 'pooled'}`
  result[key] = {}
  for (const g of GRADES) for (const type of Object.keys(TYPE_OFFSETS)) {
    const people = generateGrade({ items: first.items, grade: g, n: N, seed: 'cause-sim', type, params })
    const tally = Object.fromEntries(TRAP_CAUSES.map((c) => [c, Object.fromEntries(VERDICTS.map((v) => [v, 0]))]))
    let wrongSum = 0, obsSum = 0, anyAlarm = 0
    people.forEach((p, i) => {
      const { list, wrong } = wrongAnswers(p.theta, type, `${g}|${type}|${i}`, nExams)
      wrongSum += wrong
      const ev = trapEvidence(list, baseline, { byType })
      obsSum += list.filter((w) => w.options.some(trapEligible)).length
      const res = judgeCauses(ev, TRAP_CAUSES)
      let alarm = false
      for (const r of res) { tally[r.cause][r.verdict]++; if (['confirmed', 'likely', 'possible'].includes(r.verdict)) alarm = true }
      if (alarm) anyAlarm++
    })
    const n = people.length
    result[key][`g${g}|${type}`] = { n, meanWrong: +(wrongSum / n).toFixed(1), meanUsableWrong: +(obsSum / n).toFixed(1), anyAlarmShare: +(anyAlarm / n).toFixed(3), byCause: Object.fromEntries(Object.entries(tally).map(([c, t]) => [c, Object.fromEntries(VERDICTS.map((v) => [v, +(t[v] / n).toFixed(3)]))])) }
  }
}
// 심은 신호의 회수 — 낱말 겹침(J2) · 지문 밖 상식(J4) · 부분 사실(J1)을 각각 심고 5회 응시
const planted = {}
for (const fam of ['WORD_OVERLAP', 'OUTSIDE', 'PARTIAL', 'CHAIN_BREAK']) for (const g of [2, 3, 4, 5]) {
  const people = generateGrade({ items: first.items, grade: g, n: N, seed: 'cause-plant', type: 'balanced', params })
  const cause = FAMILY_CAUSE[fam]
  const t = Object.fromEntries(VERDICTS.map((v) => [v, 0]))
  let other = 0
  people.forEach((p, i) => {
    const res = judgeCauses(trapEvidence(wrongAnswers(p.theta, 'balanced', `plant|${fam}|${g}|${i}`, 5, fam).list, baseline), TRAP_CAUSES)
    t[res.find((r) => r.cause === cause).verdict]++
    if (res.some((r) => r.cause !== cause && ['confirmed', 'likely', 'possible'].includes(r.verdict))) other++
  })
  planted[`${fam}|g${g}`] = { cause, ...Object.fromEntries(VERDICTS.map((v) => [v, +(t[v] / people.length).toFixed(3)])), otherCauseAlarm: +(other / people.length).toFixed(3) }
}
const out = { synthetic: true, note: '합성 응답지 — 동작 확인용. 오답 선택이 실제 분포 그대로라 원인 신호가 없다(가능성 있음 이상 = 오경보). 타당성 증거가 아니다.', exams: exams.map((e) => e.exam_id), readingItems: exams.flatMap(reading).length, itemsWithEligibleTrap: eligibleItems, trapCauses: TRAP_CAUSES, causesWithoutMeansHere: 20 - TRAP_CAUSES.length, peoplePerCell: N, result, planted }
fs.writeFileSync(arg('--out'), JSON.stringify(out, null, 1))

const pct = (x) => (x * 100).toFixed(0)
console.log('독해 문항', out.readingItems, '적격 함정 선지가 있는 문항', eligibleItems)
for (const [key, cells] of Object.entries(result)) {
  console.log('==', key)
  for (const g of GRADES) {
    const row = Object.keys(TYPE_OFFSETS).map((type) => { const c = cells[`g${g}|${type}`]; const und = TRAP_CAUSES.reduce((s, k) => s + c.byCause[k].undetermined, 0) / TRAP_CAUSES.length, pos = TRAP_CAUSES.reduce((s, k) => s + c.byCause[k].possible + c.byCause[k].likely + c.byCause[k].confirmed, 0) / TRAP_CAUSES.length; return `${type} 오답${c.meanWrong}/쓸수있는${c.meanUsableWrong} 불가${pct(und)}% 가능${(pos * 100).toFixed(1)}% 한개이상${pct(c.anyAlarmShare)}%` })
    console.log(`g${g}`, row.join(' | '))
  }
}
const c5 = result.exams5_pooled
console.log('== 5회 · 합침 · balanced: 원인별 판단 불가 / 가능성 있음 이상(%)')
for (const g of GRADES) console.log(`g${g}`, TRAP_CAUSES.map((k) => { const b = c5[`g${g}|balanced`].byCause[k]; return `${k} ${pct(b.undetermined)}/${((b.possible + b.likely + b.confirmed) * 100).toFixed(1)}` }).join('  '))
console.log('== 심은 신호(5회) 가능성 있음 이상 / 판단 불가 / 다른 원인 오경보')
for (const [k, v] of Object.entries(planted)) console.log(k, v.cause, pct(v.possible + v.likely + v.confirmed) + '%', pct(v.undetermined) + '%', pct(v.otherCauseAlarm) + '%')
