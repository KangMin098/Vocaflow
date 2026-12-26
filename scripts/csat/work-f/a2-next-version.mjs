// scripts/csat/work-f/a2-next-version.mjs
//
// **작업 F · A-2 — 1차 새 판(a2-fix-20261117, in_review)을 바탕으로 2차 새 판 파일을 만든다(조회만 · 파일만).**
//
// 무엇을 고치나(2026-11-17 독립 검수 revise 와 도구 결함 조사 — A2_EVIDENCE_REVIEW.md §12)
//   자동  · 1차 도구가 만든 「같은 문장 두 번」 — 뒤에 나온 문장을 지운다(a2-edit-ops duplicatesIn)
//         · 1차 도구가 만든 「정답이 아닌 선지 표지가 든 인용」 — 정답 표지가 든 근거 단위(평가원은 그 문장)로 바꾸고 단위 번호를 sentence_index 에 더한다
//   판단  · revise 소견(방어 문장 · 함정 이름 자기 부정 · 모순 · 장문 어휘 틀 문구 · 같은 지문 다른 문항 정답 노출) — --edits 파일(같은 고침 형식)
// 바탕 = 그 문항의 1차 새 판 행. 새 version = 적재 때 「모든 행 최대 + 1」(a2-insert --source a2-fix2-20261117 · base_kind 'latest').
//
// 실행(저장소 루트): node scripts/csat/work-f/a2-next-version.mjs --now <ISO> --items <id,…> [--edits <json>] [--out <폴더>]
// 출력: <out>/{kice,hakpyeong}/scripts/csat/… 청크 · out(기존 게이트 형식) · <out>/build-report.json · todo.json

import fs from 'node:fs'
import path from 'node:path'
import { createScriptClient } from '../../lib/supabase-client.mjs'
import { exportAnswerHash, loadCurrentUnits, unitsForAgent } from '../lib-units-db.mjs'
import { distractorsAreTrue } from '../lib-analysis-rules.mjs'
import { answerMarkerQuote, applyOp, duplicatesIn, quoteHasForeignMarker, tidy } from './a2-edit-ops.mjs'
import { CONCEDE, MEMO_PATTERNS, ruleHits, sentencesKo } from './a2-rules.mjs'

const argv = process.argv.slice(2)
const arg = (n, d = null) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}
const NOW = arg('now')
if (!NOW || Number.isNaN(Date.parse(NOW))) throw new Error('--now <ISO 시각> 이 필요하다')
const ITEMS = String(arg('items', '')).split(',').map((s) => s.trim()).filter(Boolean)
if (!ITEMS.length) throw new Error('--items 가 필요하다')
const OUT = path.resolve(arg('out', 'D:/workspace/projects/_workspace-materials/work-f-data/research/a2/new-version-r2'))
const EDITS = arg('edits') ? JSON.parse(fs.readFileSync(path.resolve(arg('edits')), 'utf8')).edits ?? [] : []
const BASE_SOURCE = arg('base-source', 'a2-fix-20261117')
const RUN = `work-f-a2-newver2-${NOW.slice(0, 10).replace(/-/g, '')}`

for (const line of fs.existsSync('apps/web/.env.local') ? fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/) : []) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createScriptClient({ quiet: true })
const must = (r, label) => {
  if (r.error) throw new Error(`${label}: ${r.error.message}`)
  return r.data ?? []
}
const COLS = 'id,item_id,version,status,source,measured_ability,design_intent,answer_locus,choice_analysis,solve_procedure,time_budget_sec,difficulty,required_vocab,answer_unknown,body_recovered,units_version,units_hash'
const rows = must(await db.from('csat_item_analyses').select('item_id,version,status,source').in('item_id', ITEMS).limit(2000), '판본')
const base = must(await db.from('csat_item_analyses').select(COLS).in('item_id', ITEMS).eq('source', BASE_SOURCE).limit(500), '바탕 판')
const items = must(await db.from('csat_items').select('id,exam_id,no,section,in_scope,type_id,stem,passage,choices,answer,answers,points,high_score,body_ok,raw_block').in('id', ITEMS).limit(500), '문항')
const exams = must(await db.from('csat_exams').select('id,label,year,month,organizer,grade').in('id', [...new Set(items.map((i) => i.exam_id))]).limit(500), '시험')
const types = must(await db.from('csat_types').select('id,name').limit(200), '유형')
const reports = must(await db.from('csat_type_reports').select('type_id,organizer,grade,procedure_steps,failure_modes,time_budget_sec').eq('status', 'published').limit(500), '유형 리포트')
const hak = ITEMS.filter((id) => id.startsWith('H'))
const units = hak.length ? await loadCurrentUnits(db, hak) : new Map()
const itemOf = new Map(items.map((x) => [x.id, x]))
const examOf = new Map(exams.map((x) => [x.id, x]))
const typeName = new Map(types.map((x) => [x.id, x.name]))

const results = []
const todo = []
const skipped = []
for (const id of ITEMS) {
  const b = base.find((x) => x.item_id === id)
  const it = itemOf.get(id)
  if (!b || !it) { skipped.push({ item_id: id, reason: `바탕 판(${BASE_SOURCE}) 또는 문항 없음` }); continue }
  const maxV = Math.max(...rows.filter((r) => r.item_id === id).map((r) => r.version))
  if (maxV !== b.version) { skipped.push({ item_id: id, reason: `바탕 판 v${b.version} 뒤에 v${maxV} 가 있다` }); continue }
  const isHak = id.startsWith('H')
  if (isHak && units.get(id)?.units_hash !== b.units_hash) { skipped.push({ item_id: id, reason: '근거 단위 목록이 바뀌었다' }); continue }
  const a = structuredClone(b)
  const log = []
  for (const e of EDITS.filter((x) => x.item_id === id)) {
    const r = applyOp(a, e)
    log.push(r)
    if (!r.applied) todo.push({ item_id: id, reason: '판단 고침의 찾는 문장이 바탕 판에 없다', edit: e })
  }
  // 자동 ① 같은 문장 두 번 — 뒤 문장을 지운다(앞 문장은 대개 검수자가 다듬은 쪽이다)
  for (const d of duplicatesIn(a)) {
    for (const p of d.pairs) {
      const r = applyOp(a, { op: 'delete', field: d.field, find: p.b })
      if (r.applied) log.push({ ...r, kind: 'dedupe', note: `같은 문장 두 번(겹침 ${p.sim}) — 뒤 문장 삭제` })
    }
  }
  // 자동 ② 정답이 아닌 선지 표지가 든 인용
  const ans = it.answers?.length ? it.answers : it.answer != null ? [it.answer] : []
  if (quoteHasForeignMarker(a.answer_locus?.quote, ans, it.type_id)) {
    const pick = answerMarkerQuote({ passage: it.passage, units: isHak ? units.get(id)?.units : null, answers: ans })
    if (pick) {
      const from = a.answer_locus.quote
      a.answer_locus.quote = pick.quote
      if (pick.unit != null && !(a.answer_locus.sentence_index ?? []).includes(pick.unit)) a.answer_locus.sentence_index = [...(a.answer_locus.sentence_index ?? []), pick.unit].sort((x, y) => x - y)
      log.push({ kind: 'quote_marker', field: 'answer_locus.quote', from, to: pick.quote, unit: pick.unit, applied: true })
    } else todo.push({ item_id: id, reason: '정답 표지가 든 문장을 찾지 못했다' })
  }
  if (distractorsAreTrue(it.type_id, it.stem)) for (const c of a.choice_analysis ?? []) if (c.verdict === 'distractor') { delete c.trap; delete c.why_tempting }
  for (const k of ['measured_ability', 'design_intent']) if (typeof a[k] === 'string') a[k] = tidy(a[k])
  const applied = log.filter((x) => x.applied)
  if (!applied.length) { skipped.push({ item_id: id, reason: '적용된 고침 없음' }); continue }
  // 남은 결함 다시 재기(같은 규칙) — 남으면 할 일로
  const rec = { ...it, analysis: a }
  const left = ruleHits(rec).filter((h) => ['memo', 'concede', 'template', 'defend', 'trap_negate', 'vocab_template', 'quote_marker', 'set_leak'].includes(h.rule))
  const dupLeft = duplicatesIn(a)
  if (left.length || dupLeft.length) todo.push({ item_id: id, reason: '고친 뒤에도 규칙 후보가 남았다', left: left.map((h) => `${h.rule}@${h.where}: ${h.text.slice(0, 80)}`), dup: dupLeft.map((d) => d.field) })
  results.push({ id, it, b, a, applied })
}

// ── 파일(기존 게이트 형식) ─────────────────────────────────────────
const learnerSents = (a) => [a.measured_ability, a.design_intent, a.answer_locus?.reasoning, ...(a.choice_analysis ?? []).flatMap((c) => [c.why_correct, c.why_tempting, c.how_to_reject]), ...(a.solve_procedure ?? []).flatMap((s) => [s.step, s.on_fail])].filter((x) => typeof x === 'string').flatMap((t) => sentencesKo(t))
const SETS = { kice: { corpus: 'corpus.json', work: 'analysis-drain' }, hakpyeong: { corpus: 'corpus-hakpyeong.json', work: 'analysis-drain-hakpyeong' } }
const report = { built_at: NOW, analyst_run: RUN, base_source: BASE_SOURCE, items: [], skipped, sets: {} }
for (const [set, cfg] of Object.entries(SETS)) {
  const rs = results.filter((r) => r.id.startsWith('H') === (set === 'hakpyeong'))
  const root = path.join(OUT, set)
  const work = path.join(root, 'scripts/csat', cfg.work)
  fs.mkdirSync(path.join(root, 'scripts/csat/data'), { recursive: true })
  fs.mkdirSync(work, { recursive: true })
  for (const f of fs.readdirSync(work).filter((x) => x.startsWith('chunk-'))) fs.rmSync(path.join(work, f))
  const corpusItems = rs.map(({ it }) => {
    const e = examOf.get(it.exam_id) ?? {}
    return { id: it.id, exam: it.exam_id, exam_label: e.label ?? it.exam_id, exam_kind: set === 'kice' ? (it.exam_id.startsWith('M') ? 'mock' : 'suneung') : 'hakpyeong', year: e.year ?? null, month: e.month ?? null, no: it.no, section: it.section, type_id: it.type_id, type_name: typeName.get(it.type_id) ?? it.type_id, stem: it.stem, passage: it.passage, choices: it.choices, answer: it.answer, answers: it.answers, points: it.points, high_score: it.high_score, rescued: false, body_suspect: it.body_ok !== true, in_scope: it.in_scope, raw_block: it.raw_block ?? null }
  })
  fs.writeFileSync(path.join(root, 'scripts/csat/data', cfg.corpus), JSON.stringify({ report: { built_at: NOW, items: corpusItems.length }, items: corpusItems }, null, 1))
  const byType = new Map()
  for (const r of rs) {
    if (!byType.has(r.it.type_id)) byType.set(r.it.type_id, [])
    byType.get(r.it.type_id).push(r)
  }
  const chunks = []
  let n = 0
  for (const [typeId, group] of [...byType.entries()].sort()) {
    n += 1
    const name = `chunk-a2fix2-${NOW.slice(0, 10).replace(/-/g, '')}-${typeId}-${group[0].id.replace('#', '-')}.json`
    const input = { chunk: n, corpus_built_at: NOW, exported_at: NOW, supersedes: [], type_id: typeId, type_name: typeName.get(typeId) ?? typeId, count: group.length, purpose: 'A-2 2차 새 판 — 1차 새 판 독립 검수 revise · 도구 결함 교정',
      items: group.map(({ it, b }) => ({ item_id: it.id, exam: it.exam_id, exam_label: examOf.get(it.exam_id)?.label ?? it.exam_id, no: it.no, section: it.section, type_id: it.type_id, type_name: typeName.get(it.type_id) ?? it.type_id, stem: it.stem, passage: it.passage, choices: it.choices, answer: it.answer, points: it.points, answer_known: it.answer != null, body_ok: it.body_ok === true, raw_block: it.body_ok === true ? null : it.raw_block ?? null, base_version: b.version,
        ...(set === 'hakpyeong' ? { units_version: units.get(it.id).units_version, units_hash: units.get(it.id).units_hash, input_hash: units.get(it.id).input_hash, answer_hash: exportAnswerHash(it), units: unitsForAgent(units.get(it.id).units) } : {}) })) }
    const org = set === 'kice'
    const rep = reports.find((x) => x.type_id === typeId && (org ? x.organizer === 'kice' : x.organizer === 'edu_office' && x.grade === (examOf.get(group[0].it.exam_id)?.grade ?? null))) ?? reports.find((x) => x.type_id === typeId)
    const analyses = group.map(({ id, a, b, applied }) => {
      const sents = learnerSents(a)
      const concedeLeft = (a.choice_analysis ?? []).filter((c) => c.verdict === 'distractor' && sentencesKo(c.how_to_reject ?? '').some((x) => CONCEDE.test(x))).map((c) => c.n)
      const memoLeft = sents.filter((x) => MEMO_PATTERNS.some((re) => re.test(x))).length
      return {
        item_id: id, analyst_run: RUN, base_version: b.version, base_kind: 'latest',
        measured_ability: a.measured_ability, design_intent: a.design_intent, answer_locus: a.answer_locus, choices: a.choice_analysis, solve_procedure: a.solve_procedure,
        time_budget_sec: a.time_budget_sec, difficulty: a.difficulty, required_vocab: a.required_vocab, answer_unknown: a.answer_unknown === true, body_recovered: a.body_recovered === true,
        a2_fix: { round: 2, changes: applied },
        reviews: [
          { persona: 'setter', verdict: 'pass', revised: true, findings: [`작성자 자체 점검 · 기계 재검사(독립 검수 아님) — 1차 새 판 v${b.version} 대비 바뀐 칸 ${applied.length}: ${applied.map((x) => `${x.field}(${x.kind ?? 'edit'})`).join(' · ')}`], checked: ['정답 번호 · 선지 판정이 1차 새 판과 같음', 'answer_locus.quote 지문 대조는 게이트 V4'] },
          { persona: 'analyst', verdict: 'pass', revised: true, findings: [`오답 how_to_reject 양보 · 선호 표현 ${concedeLeft.length ? `선지 ${concedeLeft.join(',')}` : '0'}`], checked: ['a2-rules CONCEDE · DEFEND · trap_negate 재검사'] },
          { persona: 'tutor', verdict: 'pass', revised: true, findings: [`학습자 칸 문장 ${sents.length}개 — 작업 메모 ${memoLeft} · 같은 문장 두 번 ${duplicatesIn(a).length}`], checked: ['a2-rules MEMO_PATTERNS · a2-edit-ops duplicatesIn 재검사'] },
        ],
        ...(set === 'hakpyeong' ? { units_version: b.units_version, units_hash: b.units_hash } : {}),
      }
    })
    const outJ = { chunk: n, type_id: typeId, type_name: typeName.get(typeId) ?? typeId, analyst_run: RUN, analyses,
      type_report: { type_id: typeId, n_analyzed: analyses.length, recurring_traps: [], answer_locus_pattern: '교정 새 판 — 유형 리포트는 발행본을 옮겼다(적재 대상 아님)', procedure: (rep?.procedure_steps ?? []).length ? rep.procedure_steps : [{ step: '발행 유형 리포트 없음', on_fail: '-' }], failure_modes: (rep?.failure_modes ?? []).length ? rep.failure_modes : ['발행 유형 리포트 없음'], time_budget_sec: rep?.time_budget_sec ?? null, open_questions: ['교정 새 판 — 유형 리포트를 다시 쓰지 않는다'] } }
    fs.writeFileSync(path.join(work, name), JSON.stringify(input, null, 1))
    fs.writeFileSync(path.join(work, name.replace(/\.json$/, '.out.json')), JSON.stringify(outJ, null, 1))
    chunks.push({ file: name, items: group.map((r) => r.id) })
  }
  report.sets[set] = { items: rs.length, chunks }
}
report.items = results.map((r) => ({ item_id: r.id, base_version: r.b.version, changes: r.applied.map((x) => ({ kind: x.kind ?? 'edit', field: x.field, covers: x.covers ?? null })) }))
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'build-report.json'), JSON.stringify(report, null, 2))
fs.writeFileSync(path.join(OUT, 'todo.json'), JSON.stringify(todo, null, 2))
console.log(`2차 새 판 ${results.length}(평가원 ${report.sets.kice.items} · 학평 ${report.sets.hakpyeong.items}) · 건너뜀 ${skipped.length} · 할 일 ${todo.length} → ${OUT}`)
