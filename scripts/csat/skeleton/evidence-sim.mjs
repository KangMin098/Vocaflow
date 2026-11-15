// scripts/csat/skeleton/evidence-sim.mjs
// S4 E4 — 원인을 **심은** 합성 학습자에서 네 방식(기출 함정 · P 오답 후속 확인 · D 설계형 문항 · P+D)의 회수율 · 오경보 · 판단 불가율을 나란히 본다.
//   node scripts/csat/skeleton/evidence-sim.mjs --materials <_v/materials> --v2 <_v/v2> --traps <trap-family-holdout.txt> --baseline <_s/trap-families-result.md> --req <grade-requirements-v2.json> --out <file.json> [--dq 1]
// **합성이다.** 학습자가 미니 문항 · 힌트 · 설계형 선지에 어떻게 반응하는지는 아래 ASSUME 의 가정값이고 실제 자료가 아니다. 결과는 「가정이 맞다면 표본 크기와 규칙이 이렇게 동작한다」 까지만 말한다.
import fs from 'node:fs'
import { hash01, rng } from '../virtual/lib.mjs'
import { HOLDOUT, loadExams } from '../virtual/materials.mjs'
import { generateGrade, pCorrect, withB } from '../virtual/model.mjs'
import { designedEvidence, FAMILY_CAUSE, followupEvidence, judgeCauses, trapEligible, trapEvidence } from './cause-model.mjs'
import { selectFollowups } from './followup-select.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
export const ASSUME = {
  susceptible: 0.4, // 심은 원인이 걸리는 문항 비율(K2 는 깊이 낱말 문항 0.3)
  penalty: 0.45, // 걸리는 문항에서 정답 확률에 곱하는 값
  miniHit: Number(arg('--hit', '0.8')), // 그 원인 때문에 틀린 문항에서 대응 미니 문항을 틀릴 확률
  slip: 0.15, // 원인과 무관하게 미니 문항을 틀릴 확률(판정 모형의 기준과 같은 값 — 유리한 가정)
  modeRight: 0.8, // 대조 문항을 틀렸을 때 「틀린 방식」 이 진짜 원인을 가리킬 확률
  hintHit: 0.7, // 대응 힌트 단계에서 풀릴 확률
  hintItems: 3, // 힌트를 쓰는 문항 수(시간 한도)
  guessByGrade: { 2: 0.1, 3: 0.15, 4: 0.2, 5: 0.3, 6: 0.35 }, // 원인과 무관한 오답 가운데 「찍음」 비율
  dFall: 0.5, // 설계형 문항에서 심은 원인의 선지에 걸릴 확률
  dQuality: Number(arg('--dq', '1')), // 설계형 선지가 설계한 원인을 실제로 가리키는 비율(E6 의 설계 일치율을 넣는다)
  dB: -0.3, // 설계형 문항 난도(쉬운 낱말 · 짧은 지문)
  trapTilt: 4, // 기출에서 심은 원인의 함정 선지 선택 가중
}
const params = JSON.parse(fs.readFileSync(`${arg('--v2')}/params.json`, 'utf8'))
const req = JSON.parse(fs.readFileSync(arg('--req'), 'utf8'))
const CODE = { OP: 'OPPOSITE', IR: 'IRRELEVANT', WO: 'WORD_OVERLAP', WM: 'WORD_MEANING', PA: 'PARTIAL', OU: 'OUTSIDE', SO: 'SCOPE_OVER', SU: 'SCOPE_UNDER', RS: 'ROLE_SWAP', CO: 'CAUSAL_ORDER', NU: 'NUMERIC', RB: 'REF_BREAK', CN: 'CONNECTIVE', ST: 'STRUCTURE', CB: 'CHAIN_BREAK', GA: 'GRAMMAR_ATTRACT', SP: 'SPEAKER', LF: 'LOCAL_FIT', OT: 'OTHER' }
const AG = { 3: '3of3', 2: '2of3', 0: 'none' }
const traps = new Map(fs.readFileSync(arg('--traps'), 'utf8').trim().split(';').map((s) => { const [id, rest] = s.split('='); return [id, rest.split(',').map((x) => ({ no: Number(x[0]), family: CODE[x.slice(1, 3)] ?? null, agreement: AG[x[3]] }))] }))
const baseline = {}
for (const line of fs.readFileSync(arg('--baseline'), 'utf8').split('\n')) { const m = line.match(/^([RX]-[A-Z]+) (.+)$/); if (m) for (const cell of m[2].trim().split(' ')) { const c = cell.match(/^([A-Z_]+):\d+\/([\d.]+)$/); if (c) (baseline[m[1]] ??= {})[c[1]] = Number(c[2]) } }
const exams = loadExams(arg('--materials')).filter((e) => HOLDOUT.includes(e.exam_id)).map((e) => ({ ...e, items: withB(e.items, params) }))

const ALL = ['K1', 'K2', 'K3', 'P1', 'P2', 'P3', 'D1', 'D2', 'D3', 'D4', 'J1', 'J2', 'J3', 'J4', 'X1', 'X2', 'X3', 'A1', 'A2', 'A3', 'A4']
const PLANT = ['none', 'K1', 'K2', 'P1', 'J1', 'J2', 'J3', 'J4', 'D2', 'X3']
const D_CAUSES = ['K2', 'P1', 'D2', 'J2', 'J4']
// 설계형 문항 30개의 원인 배치(D_SPEC §3): 중심 원인 + 나머지 넷에서 둘
const D_ITEMS = D_CAUSES.flatMap((f) => { const o = D_CAUSES.filter((c) => c !== f); return [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]].map(([a, b]) => [f, o[a], o[b]]) })
const MINI_OF = { K1: 'vocab', K2: 'vocab', P1: 'sentence', J1: 'locus' }, MODE_OF = { J2: 'UNSUPPORTED', J3: 'OPPOSITE', J4: 'UNSUPPORTED' }, STEP_OF = { X3: 1, J1: 2, K1: 3, K2: 3, P1: 4, D2: 5 }
const deep = (id) => hash01(`deep|${id}`) < 0.3
const susceptible = (id, c) => (c === 'K2' ? deep(id) : c === 'K1' ? !deep(id) && hash01(`sus|${id}|K1`) < 0.57 : hash01(`sus|${id}|${c}`) < ASSUME.susceptible)

function person(theta, grade, cause, ex, seed) {
  const r = rng(seed)
  const wrong = []
  for (const it of ex.items) {
    if (it.section !== 'reading') continue
    const base = pCorrect(theta, it.b, it.a, params.c), sus = cause !== 'none' && susceptible(it.item_id, cause), p = sus ? base * ASSUME.penalty : base
    if (r() < p) continue
    const reason = sus && r() < (base - p) / (1 - p) ? cause : 'other'
    const opts = traps.get(it.item_id) ?? []
    const wts = it.rates.map((x, k) => { if (k + 1 === it.answer) return 0; const o = opts.find((q) => q.no === k + 1); return Math.max(x, 0.002) * (reason !== 'other' && o && trapEligible(o) && FAMILY_CAUSE[o.family] === reason ? ASSUME.trapTilt : 1) })
    let u = r() * wts.reduce((s, x) => s + x, 0), chosen = wts.findIndex((x) => x > 0)
    for (let k = 0; k < wts.length; k++) { u -= wts[k]; if (u <= 0) { chosen = k; break } }
    const top = it.rates.map((x, k) => (k + 1 === it.answer ? -1 : x)).indexOf(Math.max(...it.rates.filter((_, k) => k + 1 !== it.answer)))
    const confidence = r() < (reason === 'other' ? ASSUME.guessByGrade[grade] : 0.05) ? 'guess' : r() < 0.5 ? 'sure' : 'half'
    wrong.push({ item_id: it.item_id, no: it.no, type: it.type_id, task: it.task, cell: `${it.task}-D${it.level}`, wrongRate: 1 - it.prs, chosenIsTopWrong: chosen === top, minis: ['vocab', 'sentence', 'locus', 'contrast'], confidence, late: it.no >= 36, reason, chosen: chosen + 1, options: opts.filter((o) => o.no !== it.answer) })
  }
  // 기출 함정 방식
  const trap = trapEvidence(wrong, baseline)
  // P: 고른 5~8문항
  const picked = selectFollowups(wrong, { needCells: (req.grades[grade].nextGradeNeeds ?? []).map((x) => x.cell), stableCells: req.grades[grade].exact.cells })
  const records = picked.map((w) => {
    const fail = (kind) => r() < (MINI_OF[w.reason] === kind ? ASSUME.miniHit : ASSUME.slip)
    const minis = { vocab: { ok: !fail('vocab'), deep: deep(w.item_id) }, sentence: { ok: !fail('sentence'), grammar: hash01(`gr|${w.item_id}`) < 0.3 }, locus: { ok: !fail('locus') } }
    if (minis.vocab.ok && minis.sentence.ok && minis.locus.ok) {
      const mine = MODE_OF[w.reason], bad = r() < (mine ? ASSUME.miniHit : ASSUME.slip), modes = ['OPPOSITE', 'UNSUPPORTED', 'PARTIAL', 'OVER', 'UNDER', 'SWAPPED']
      minis.contrast = { ok: !bad, mode: bad ? (mine && r() < ASSUME.modeRight ? mine : modes[Math.floor(r() * modes.length)]) : null }
    }
    return { w, rec: { confidence: w.confidence, late: w.late, minis } }
  })
  // 힌트는 최대 3문항 — 미니 문항이 다 맞은 문항부터
  const order = [...records].sort((a, b) => Number(Object.values(b.rec.minis).every((m) => m.ok)) - Number(Object.values(a.rec.minis).every((m) => m.ok)))
  for (const x of order.slice(0, ASSUME.hintItems)) {
    const step = STEP_OF[x.w.reason]
    const solvedAt = step && r() < ASSUME.hintHit ? step : [1, 2, 3, 4, 5, null][Math.floor(r() * 6)]
    x.rec.hint = { solvedAt, relation: x.w.task === 'R3' ? 'main' : 'logic' }
  }
  // 고르지 않은 오답의 확신도도 시간 배분 근거에는 들어간다(확신도는 응답지 입력 때 전부 받는다고 가정)
  const others = wrong.filter((w) => !picked.includes(w)).map((w) => ({ confidence: w.confidence, late: w.late, skipped: true }))
  const P = followupEvidence([...records.map((x) => x.rec), ...others]).evidence
  // D: 설계형 30문항
  const dResp = D_ITEMS.map((roles, i) => {
    if (roles.includes(cause) && r() < ASSUME.dFall * ASSUME.dQuality) return { roles, chosen: cause }
    return { roles, chosen: r() < pCorrect(theta, ASSUME.dB + (hash01(`d|${i}`) - 0.5), 2.4, 0.25) ? 'answer' : roles[Math.floor(r() * 3)] }
  })
  const D = designedEvidence(dResp, { downgrade: ASSUME.dQuality < 0.999 && arg('--ddown', '0') === '1' })
  return { wrong: wrong.length, picked: picked.length, used: records.filter((x) => x.rec.confidence !== 'guess').length, ev: { trap, P, D, 'P+D': [...P, ...D] } }
}

const METHODS = ['trap', 'P', 'D', 'P+D'], GRADES = [2, 3, 4, 5, 6], N = 200
const POS = ['possible', 'likely', 'confirmed'], HI = ['likely', 'confirmed']
const cells = {}
const bump = (key, f, v = 1) => { const c = (cells[key] ??= {}); c[f] = (c[f] ?? 0) + v }
for (const g of GRADES) for (const cause of PLANT) {
  let i = 0
  for (const ex of exams) for (const p of generateGrade({ items: ex.items, grade: g, n: N / exams.length, seed: `ev|${ex.exam_id}`, type: 'balanced', params })) {
    const out = person(p.theta, g, cause, ex, `ev|${g}|${cause}|${ex.exam_id}|${i++}`)
    for (const m of METHODS) {
      const res = judgeCauses(out.ev[m], ALL), key = `${m}|g${g}|${cause}`
      bump(key, 'n'); bump(key, 'wrong', out.wrong); bump(key, 'picked', out.picked); bump(key, 'used', out.used)
      bump(key, 'undAll', res.filter((x) => x.verdict === 'undetermined').length / ALL.length)
      const others = res.filter((x) => x.cause !== cause)
      if (others.some((x) => POS.includes(x.verdict))) bump(key, 'faPos')
      if (others.some((x) => HI.includes(x.verdict))) bump(key, 'faHi')
      if (cause !== 'none') { const v = res.find((x) => x.cause === cause).verdict; if (POS.includes(v)) bump(key, 'recPos'); if (HI.includes(v)) bump(key, 'recHi'); if (v === 'undetermined') bump(key, 'undPlanted') }
    }
  }
}
const rate = (key, f) => +(((cells[key]?.[f] ?? 0) / cells[key].n)).toFixed(3)
const table = {}
for (const m of METHODS) {
  table[m] = { byCause: {}, byGrade: {} }
  for (const cause of PLANT) {
    const keys = GRADES.map((g) => `${m}|g${g}|${cause}`), avg = (f) => +(keys.reduce((s, k) => s + rate(k, f), 0) / keys.length).toFixed(3)
    table[m].byCause[cause] = cause === 'none' ? { falseAlarmPossible: avg('faPos'), falseAlarmLikely: avg('faHi') } : { recoverPossible: avg('recPos'), recoverLikely: avg('recHi'), undetermined: avg('undPlanted'), otherAlarmPossible: avg('faPos'), otherAlarmLikely: avg('faHi') }
  }
  for (const g of GRADES) {
    const keys = PLANT.filter((c) => c !== 'none').map((c) => `${m}|g${g}|${c}`), avg = (f) => +(keys.reduce((s, k) => s + rate(k, f), 0) / keys.length).toFixed(3), none = `${m}|g${g}|none`
    table[m].byGrade[g] = { recoverPossible: avg('recPos'), recoverLikely: avg('recHi'), undeterminedPlanted: avg('undPlanted'), undeterminedAll20: rate(none, 'undAll'), falseAlarmPossible: rate(none, 'faPos'), falseAlarmLikely: rate(none, 'faHi'), meanWrong: +(cells[none].wrong / cells[none].n).toFixed(1), meanPicked: +(cells[none].picked / cells[none].n).toFixed(1), meanUsed: +(cells[none].used / cells[none].n).toFixed(1) }
  }
  const gs = Object.values(table[m].byGrade), mean = (f) => +(gs.reduce((s, x) => s + x[f], 0) / gs.length).toFixed(3)
  table[m].overall = { recoverPossible: mean('recoverPossible'), recoverLikely: mean('recoverLikely'), undeterminedPlanted: mean('undeterminedPlanted'), undeterminedAll20: mean('undeterminedAll20'), falseAlarmPossible: mean('falseAlarmPossible'), falseAlarmLikely: mean('falseAlarmLikely') }
}
fs.writeFileSync(arg('--out'), JSON.stringify({ synthetic: true, note: '합성 — 원인을 심은 가상 학습자. 미니 문항 · 힌트 · 설계형 선지에 대한 반응은 ASSUME 의 가정값이다. 타당성 증거가 아니다.', assume: ASSUME, exams: exams.map((e) => e.exam_id), examsPerLearner: 1, peoplePerCell: N, planted: PLANT, dItems: D_ITEMS.length, table }, null, 1))
const pc = (x) => (x * 100).toFixed(0)
for (const m of METHODS) {
  const o = table[m].overall
  console.log(`== ${m}: 회수(가능 이상 ${pc(o.recoverPossible)}% · 높음 이상 ${pc(o.recoverLikely)}%) 심은 원인 판단 불가 ${pc(o.undeterminedPlanted)}% · 20개 평균 판단 불가 ${pc(o.undeterminedAll20)}% · 오경보(심지 않은 학습자 · 가능 이상 ${pc(o.falseAlarmPossible)}% · 높음 이상 ${pc(o.falseAlarmLikely)}%)`)
  console.log('  원인별 회수(가능/높음)·판단불가:', PLANT.filter((c) => c !== 'none').map((c) => { const x = table[m].byCause[c]; return `${c} ${pc(x.recoverPossible)}/${pc(x.recoverLikely)}·${pc(x.undetermined)}` }).join('  '))
  console.log('  등급별 회수(가능)/판단불가/오경보(가능·높음):', GRADES.map((g) => { const x = table[m].byGrade[g]; return `g${g} ${pc(x.recoverPossible)}/${pc(x.undeterminedPlanted)}/${pc(x.falseAlarmPossible)}·${pc(x.falseAlarmLikely)}` }).join('  '))
}
console.log('오답·고른·쓴:', GRADES.map((g) => { const x = table.P.byGrade[g]; return `g${g} ${x.meanWrong}/${x.meanPicked}/${x.meanUsed}` }).join('  '))
