// scripts/csat/skeleton/evidence-sim-full.mjs
// S4 보완 E4 — 직접 진단 + P(미니 문항 6종 · 힌트 · 확신도) + D(설계형 30문항) **전체**를 원인 20개 기준으로 돌린다.
//   node scripts/csat/skeleton/evidence-sim-full.mjs --materials <_v/materials> --v2 <_v/v2> --req <grade-requirements-v2.json> --out <file.json>
// 원인 20개를 하나씩 심고(+ 심지 않음), 반응 확률 가정을 낮은 값 / 기준 값 / 높은 값 세 경우로, 시험 1회와 3회 누적으로 본다.
// **합성이다.** 반응 확률은 전부 가정이고, 결과는 「가정이 그렇다면 규칙과 표본 크기가 이렇게 동작한다」 까지만 말한다. 화면 기준 = 「가능성 높음」 이상.
import fs from 'node:fs'
import { hash01, rng } from '../virtual/lib.mjs'
import { HOLDOUT, loadExams } from '../virtual/materials.mjs'
import { generateGrade, pCorrect, withB } from '../virtual/model.mjs'
import { designedEvidence, DIRECT_Z_STRICT, followupEvidence, judgeCauses, SCREEN_VERDICTS } from './cause-model.mjs'
import { selectFollowups } from './followup-select.mjs'

const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
export const SCENARIOS = {
  // miniHit 대응 미니 문항을 틀릴 확률 · slip 무관하게 틀릴 확률(모형의 기준은 0.15) · hintHit 대응 힌트 단계에서 풀릴 확률 · modeRight 틀린 방식이 원인을 가리킬 확률
  // dFall 설계형 선지에 걸릴 확률(× 설계 일치율 0.93) · shift 그 원인이 있는 학습자의 직접 진단 점수가 등급 기대보다 낮은 정도(표준편차 단위)
  low: { miniHit: 0.6, slip: 0.2, hintHit: 0.5, modeRight: 0.65, dFall: 0.35, shift: 1.5 },
  base: { miniHit: 0.8, slip: 0.15, hintHit: 0.7, modeRight: 0.8, dFall: 0.5, shift: 2.0 },
  high: { miniHit: 0.9, slip: 0.1, hintHit: 0.85, modeRight: 0.9, dFall: 0.65, shift: 2.5 },
}
const FIXED = { susceptible: 0.4, penalty: 0.45, hintItems: 3, guessByGrade: { 2: 0.1, 3: 0.15, 4: 0.2, 5: 0.3, 6: 0.35 }, dQuality: 0.93, dB: -0.3, refShare: 0.5, stemShare: 0.25, listeningAudio: arg('--audio', '0') === '1' }
const params = JSON.parse(fs.readFileSync(`${arg('--v2')}/params.json`, 'utf8'))
const req = JSON.parse(fs.readFileSync(arg('--req'), 'utf8'))
const exams = loadExams(arg('--materials')).filter((e) => HOLDOUT.includes(e.exam_id)).map((e) => ({ ...e, items: withB(e.items, params) }))

const ALL = ['K1', 'K2', 'K3', 'P1', 'P2', 'P3', 'D1', 'D2', 'D3', 'D4', 'J1', 'J2', 'J3', 'J4', 'X1', 'X2', 'X3', 'A1', 'A2', 'A3', 'A4']
export const CAUSES20 = ALL.filter((c) => c !== 'A4').concat('A4') // 21 코드 = 원인 20개 + (A 넷 포함). 아래에서 20개만 쓴다
const C20 = ['K1', 'K2', 'K3', 'P1', 'P2', 'P3', 'D1', 'D2', 'D3', 'D4', 'J1', 'J2', 'J3', 'J4', 'X1', 'X2', 'X3', 'A1', 'A2', 'A3', 'A4'].slice(0, 21)
const D_CAUSES = ['K2', 'P1', 'D2', 'J2', 'J4']
const D_ITEMS = D_CAUSES.flatMap((f) => { const o = D_CAUSES.filter((c) => c !== f); return [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]].map(([a, b]) => [f, o[a], o[b]]) })
// 직접 진단 → 원인. 듣기 기초는 음원이 없어 지금은 못 쓴다(--audio 1 이면 쓴다고 가정)
const DIRECT = { K1: 'vocab-size', K2: 'vocab-depth', P1: 'sentence', P2: 'speed', ...(FIXED.listeningAudio ? { A1: 'listening', A2: 'listening', A3: 'listening' } : {}) }
const MINI_OF = { K1: 'vocab', K2: 'vocab', P1: 'sentence', K3: 'sentence', J1: 'locus', D1: 'ref', X1: 'stem' }, MODE_OF = { J2: 'UNSUPPORTED', J3: 'OPPOSITE', J4: 'UNSUPPORTED' }, STEP_OF = { X3: 1, J1: 2, K1: 3, K2: 3, P1: 4, D2: 5, D3: 5 }
const flag = (tag, id, share) => hash01(`${tag}|${id}`) < share
const deep = (id) => flag('deep', id, 0.3), grammar = (id) => flag('gr', id, 0.3), hasRef = (id) => flag('ref', id, FIXED.refShare), hasStem = (id) => flag('stem', id, FIXED.stemShare)
// 심은 원인이 걸리는 문항: 그 원인의 재료가 있는 문항에서만
const susceptible = (it, c) => {
  const id = it.item_id
  if (c === 'K2') return deep(id)
  if (c === 'K3') return grammar(id)
  if (c === 'D1') return hasRef(id) && flag('sus|D1', id, 0.8)
  if (c === 'X1') return hasStem(id)
  if (c === 'D3') return it.task === 'R3' || it.task === 'R6'
  if (c === 'P3') return it.no >= 41
  if (c === 'X2') return false // 시간 배분은 아래에서 뒤쪽 찍음으로 만든다
  if (['A1', 'A2', 'A3', 'A4', 'P2'].includes(c)) return false // 독해 오답 확인으로는 드러나지 않는 원인(P2 는 진단으로만)
  return flag(`sus|${c}`, id, FIXED.susceptible)
}

function person(theta, grade, cause, exList, seed, S) {
  const r = rng(seed)
  const records = [], extra = []
  for (const ex of exList) {
    const wrong = []
    for (const it of ex.items) {
      if (it.section !== 'reading') continue
      const base = pCorrect(theta, it.b, it.a, params.c), sus = cause !== 'none' && susceptible(it, cause)
      let p = sus ? base * FIXED.penalty : base
      const lateGuess = cause === 'X2' && it.no >= 36 && r() < 0.6 // 시간이 모자라 뒤쪽을 찍는다
      if (lateGuess) p = 0.2
      if (r() < p) continue
      const reason = lateGuess ? 'X2' : sus && r() < (base - p) / (1 - p) ? cause : 'other'
      const top = it.rates.map((x, k) => (k + 1 === it.answer ? -1 : x))
      const confidence = lateGuess ? 'guess' : r() < (reason === 'other' ? FIXED.guessByGrade[grade] : 0.05) ? 'guess' : r() < 0.5 ? 'sure' : 'half'
      const minis = ['vocab', 'sentence', 'locus', 'contrast']; if (hasRef(it.item_id)) minis.push('ref'); if (hasStem(it.item_id)) minis.push('stem')
      wrong.push({ item_id: it.item_id, no: it.no, task: it.task, cell: `${it.task}-D${it.level}`, wrongRate: 1 - it.prs, chosenIsTopWrong: r() < Math.max(...top) / (1 - it.prs + 1e-9), minis, confidence, late: it.no >= 36, reason })
    }
    const picked = selectFollowups(wrong, { needCells: (req.grades[grade].nextGradeNeeds ?? []).map((x) => x.cell), stableCells: req.grades[grade].exact.cells })
    const recs = picked.map((w) => {
      const kindOf = MINI_OF[w.reason]
      const fail = (kind, applies = true) => r() < (applies && kindOf === kind ? S.miniHit : S.slip)
      const m = { vocab: { ok: !fail('vocab', w.reason !== 'K2' || deep(w.item_id)), deep: deep(w.item_id) }, sentence: { ok: !fail('sentence', w.reason !== 'K3' || grammar(w.item_id)), grammar: grammar(w.item_id) }, locus: { ok: !fail('locus') } }
      if (w.minis.includes('ref')) m.ref = { ok: !fail('ref') }
      if (w.minis.includes('stem')) m.stem = { ok: !fail('stem') }
      if (m.vocab.ok && m.sentence.ok && m.locus.ok) {
        const mine = MODE_OF[w.reason], bad = r() < (mine ? S.miniHit : S.slip), modes = ['OPPOSITE', 'UNSUPPORTED', 'PARTIAL', 'OVER', 'UNDER', 'SWAPPED']
        m.contrast = { ok: !bad, mode: bad ? (mine && r() < S.modeRight ? mine : modes[Math.floor(r() * modes.length)]) : null }
      }
      return { w, rec: { confidence: w.confidence, late: w.late, minis: m } }
    })
    const order = [...recs].sort((a, b) => Number(Object.values(b.rec.minis).every((m) => m.ok)) - Number(Object.values(a.rec.minis).every((m) => m.ok)))
    for (const x of order.slice(0, FIXED.hintItems)) {
      const step = STEP_OF[x.w.reason]
      x.rec.hint = { solvedAt: step && r() < S.hintHit ? step : [1, 2, 3, 4, 5, null][Math.floor(r() * 6)], relation: x.w.task === 'R3' || x.w.task === 'R6' ? 'main' : 'logic' }
    }
    records.push(...recs.map((x) => x.rec))
    extra.push(...wrong.filter((w) => !picked.includes(w)).map((w) => ({ confidence: w.confidence, late: w.late, skipped: true })))
  }
  const P = followupEvidence([...records, ...extra]).evidence
  const D = designedEvidence(D_ITEMS.map((roles, i) => {
    if (roles.includes(cause) && r() < S.dFall * FIXED.dQuality) return { roles, chosen: cause }
    return { roles, chosen: r() < pCorrect(theta, FIXED.dB + (hash01(`d|${i}`) - 0.5), 2.4, 0.25) ? 'answer' : roles[Math.floor(r() * 3)] }
  }))
  // 직접 진단: 진단마다 z 하나(등급 기대 대비). 같은 진단이 원인 둘을 덮으면(듣기) 같은 z 를 쓴다
  const zOf = {}
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r())
  const direct = Object.entries(DIRECT).map(([c, diag]) => { zOf[diag] ??= gauss() - (DIRECT[cause] === diag ? S.shift : 0); return { cause: c, kind: 'direct', z: zOf[diag], zCut: DIRECT_Z_STRICT } })
  return { direct, P, D, all: [...direct, ...P, ...D], follow: records.length }
}

const METHODS = ['direct', 'P', 'D', 'all'], GRADES = [2, 3, 4, 5, 6], N = 100, PLANT = ['none', ...C20]
const out = { synthetic: true, note: '합성 — 반응 확률은 가정(SCENARIOS). 화면 기준 = 가능성 높음 이상. 타당성 증거가 아니다.', scenarios: SCENARIOS, fixed: FIXED, grades: GRADES, peoplePerCell: N, causes: C20, results: {} }
for (const nExams of [1, 3]) for (const [sName, S] of Object.entries(SCENARIOS)) {
  const acc = {}
  const bump = (k, f, v = 1) => { const c = (acc[k] ??= {}); c[f] = (c[f] ?? 0) + v }
  for (const g of GRADES) for (const cause of PLANT) {
    let i = 0
    for (let e = 0; e < exams.length; e++) for (const p of generateGrade({ items: exams[e].items, grade: g, n: N / exams.length, seed: `evf|${exams[e].exam_id}`, type: 'balanced', params })) {
      const exList = Array.from({ length: nExams }, (_, j) => exams[(e + j) % exams.length])
      const ev = person(p.theta, g, cause, exList, `evf|${sName}|${nExams}|${g}|${cause}|${i++}`, S)
      for (const m of METHODS) {
        const res = judgeCauses(ev[m], C20), key = `${m}|${cause}`
        bump(key, 'n'); bump(key, 'follow', ev.follow)
        bump(key, 'und20', res.filter((x) => x.verdict === 'undetermined').length / C20.length)
        const others = res.filter((x) => x.cause !== cause)
        if (others.some((x) => SCREEN_VERDICTS.includes(x.verdict))) bump(key, 'alarmScreen')
        if (others.some((x) => ['possible', ...SCREEN_VERDICTS].includes(x.verdict))) bump(key, 'alarmAny')
        if (cause !== 'none') { const v = res.find((x) => x.cause === cause).verdict; if (SCREEN_VERDICTS.includes(v)) bump(key, 'recScreen'); if (v !== 'undetermined' && v !== 'not_indicated') bump(key, 'recAny'); if (v === 'undetermined') bump(key, 'und') }
      }
    }
  }
  const rate = (k, f) => +((acc[k][f] ?? 0) / acc[k].n).toFixed(3)
  const table = {}
  for (const m of METHODS) {
    const per = Object.fromEntries(C20.map((c) => [c, { recoverScreen: rate(`${m}|${c}`, 'recScreen'), recoverAny: rate(`${m}|${c}`, 'recAny'), undetermined: rate(`${m}|${c}`, 'und') }]))
    const mean = (f) => +(C20.reduce((s, c) => s + per[c][f], 0) / C20.length).toFixed(3)
    table[m] = { recoverScreen20: mean('recoverScreen'), recoverAny20: mean('recoverAny'), undeterminedPlanted20: mean('undetermined'), causesNeverJudged: C20.filter((c) => per[c].undetermined >= 0.995), undeterminedUnplanted20: rate(`${m}|none`, 'und20'), falseAlarmScreen: rate(`${m}|none`, 'alarmScreen'), falseAlarmAny: rate(`${m}|none`, 'alarmAny'), meanFollowups: +(acc[`${m}|none`].follow / acc[`${m}|none`].n).toFixed(1), perCause: per }
  }
  out.results[`exams${nExams}|${sName}`] = table
  const pc = (x) => (x * 100).toFixed(0)
  console.log(`== 시험 ${nExams}회 · ${sName}`)
  for (const m of METHODS) { const t = table[m]; console.log(`  ${m.padEnd(6)} 회수(높음 이상) ${pc(t.recoverScreen20)}% · 판단 불가(심은 원인) ${pc(t.undeterminedPlanted20)}% · 판단 불가(심지 않음 · 20개 평균) ${pc(t.undeterminedUnplanted20)}% · 오경보(높음 이상) ${pc(t.falseAlarmScreen)}% (있음 이상 ${pc(t.falseAlarmAny)}%) · 한 번도 판정 못 한 원인 ${t.causesNeverJudged.length}`) }
  if (sName === 'base') console.log('   전체 · 원인별 회수(높음 이상)/판단 불가:', C20.map((c) => `${c} ${pc(table.all.perCause[c].recoverScreen)}/${pc(table.all.perCause[c].undetermined)}`).join('  '))
}
fs.writeFileSync(arg('--out'), JSON.stringify(out, null, 1))
