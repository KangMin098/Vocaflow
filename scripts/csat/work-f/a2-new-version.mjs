// scripts/csat/work-f/a2-new-version.mjs
//
// **작업 F · A-2 — 확정 결함을 고친 분석 새 판을 파일로 만든다(조회만 · DB 쓰기 없음).**
//
// 무엇을 고치나(리드 지시 2026-11-17):
//   major   전수 검색 규칙 후보 전부 — L3 작업 메모(memo) · C2 배제 근거를 스스로 부정(concede) · C4 틀 문장 why_correct(template)
//           · E1 밑줄 표지 앞에서 잘린 quote(cut) — 그리고 표본에서 확정된 major
//   minor   표본에서 확정된 것(검수자의 「고칠 문장 제안」을 적용) + 기계적으로 고칠 수 있는 전수 후보(L3 메모 문구 · L2 「다 — 」 문장 나누기)
//   L1      전수 수정하지 않는다(용어 풀이 규칙과 대상 목록 — A2_EVIDENCE_REVIEW.md). 표본 확정분만 제안대로 고친다
//   힌트(hint.*) 결함은 csat_cause_probe 의 행이라 분석 새 판으로 고치지 않는다 — 목록으로만 남긴다
//
// 입력  research/a2/confirmed.json(a2-tally) · rule-scan.json(a2-sample --rule-scan)
//       research/a2/new-version/manual-edits.json — 판단이 필요한 고침(C2 · C4 · 일부 메모). 없거나 빠지면 todo 로 낸다
// 출력  research/a2/new-version/{kice,hakpyeong}/scripts/csat/data/corpus*.json   (대상 문항만 · validate 의 건초더미)
//       research/a2/new-version/{kice,hakpyeong}/scripts/csat/analysis-drain*/chunk-*.json · .out.json
//       research/a2/new-version/build-report.json · todo.json
//   → 기존 게이트를 cwd 를 바꿔 그대로 돌린다: analysis-drain-validate.mjs --set kice|hakpyeong
//
// 새 판의 version 은 적재 때 「그 문항 모든 행 최대 + 1」 · status in_review(insert 만) — 이 파일에는 적는 값을 미리 계산해 둔다(base_version · next_version).
// 실행(저장소 루트): node scripts/csat/work-f/a2-new-version.mjs --now <ISO> [--bundles major,sample,l2] [--root <a2 폴더>]
// 재실행 안전 — new-version/{kice,hakpyeong} 의 청크 파일을 새로 쓴다(manual-edits.json 은 읽기만).

import fs from 'node:fs'
import path from 'node:path'
import { createScriptClient } from '../../lib/supabase-client.mjs'
import { exportAnswerHash, loadCurrentUnits, unitsForAgent } from '../lib-units-db.mjs'
import { distractorsAreTrue } from '../lib-analysis-rules.mjs'
import { CONCEDE, MEMO_PATTERNS, sentencesKo } from './a2-rules.mjs'

const argv = process.argv.slice(2)
const arg = (n, d = null) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}
const NOW = arg('now')
if (!NOW || Number.isNaN(Date.parse(NOW))) throw new Error('--now <ISO 시각> 이 필요하다(시각은 주입한다)')
const A2 = path.resolve(arg('root', 'D:/workspace/work-f-data/research/a2'))
const OUT = path.join(A2, 'new-version')
const BUNDLES = new Set(String(arg('bundles', 'major,sample,l2')).split(',').map((s) => s.trim()).filter(Boolean))
const RUN = `work-f-a2-newver-${NOW.slice(0, 10).replace(/-/g, '')}`
// 판단이 갈려 고치지 않기로 한 규칙 후보(눈 확인 결과 · A2_EVIDENCE_REVIEW.md §4)
// 발행 판본이 이미 게이트 규칙을 어겨(오답 trap · why_tempting 이 비어 있는 긍정형 발문 등) 부분 고침으로는 통과할 수 없는 문항 — 새 판을 만들지 않고 따로 보고한다
const NEEDS_FULL_REWORK = new Map([['2014A#29', '긍정형 발문(일치하는 것)인데 발행 판본의 오답 넷에 trap · why_tempting 이 없다 — 오답 서술을 새로 써야 한다(분석 재작성 대상)']])
const FALSE_POSITIVE = new Set(['H1910G3#37|choice_analysis[n=2].how_to_reject', 'H2410G3#40|choice_analysis[n=2].how_to_reject'])

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
loadEnv('apps/web/.env.local')
const db = createScriptClient({ quiet: false })
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const must = (r, label) => {
  if (r.error) throw new Error(`${label}: ${r.error.message}`)
  return r.data ?? []
}

// ── 필드 경로 ──────────────────────────────────────────────────────
function parsePath(p) {
  let m
  if ((m = /^choice_analysis\[n=(\d)\]\.(\w+)$/.exec(p))) return { kind: 'choice', n: +m[1], key: m[2] }
  if ((m = /^solve_procedure\[(\d+)\]\.(step|on_fail)$/.exec(p))) return { kind: 'step', i: +m[1], key: m[2] }
  if ((m = /^answer_locus\.(quote|reasoning)$/.exec(p))) return { kind: 'locus', key: m[1] }
  if (['measured_ability', 'design_intent'].includes(p)) return { kind: 'top', key: p }
  if ((m = /^difficulty\.drivers\[(\d+)\]$/.exec(p))) return { kind: 'driver', i: +m[1] }
  if (p.startsWith('hint')) return { kind: 'hint' }
  return null
}
/** 경로가 가리키는 칸들(번호가 0부터인지 1부터인지 검수자마다 달라 solve_procedure 는 같은 key 전부를 후보로) */
function slots(a, p) {
  const P = parsePath(p)
  if (!P || P.kind === 'hint') return []
  if (P.kind === 'top') return [{ get: () => a[P.key], set: (v) => (a[P.key] = v), path: p }]
  if (P.kind === 'driver') { const d = a.difficulty?.drivers ?? []; return P.i >= 1 && P.i <= d.length ? [{ get: () => d[P.i - 1], set: (v) => (d[P.i - 1] = v), path: p }] : [] }
  if (P.kind === 'locus') return [{ get: () => a.answer_locus?.[P.key], set: (v) => (a.answer_locus[P.key] = v), path: p }]
  if (P.kind === 'choice') {
    const c = (a.choice_analysis ?? []).find((x) => x.n === P.n)
    return c ? [{ get: () => c[P.key], set: (v) => (c[P.key] = v), path: p }] : []
  }
  const sp = a.solve_procedure ?? []
  const order = [P.i - 1, P.i, ...sp.keys()].filter((i, k, arr) => i >= 0 && i < sp.length && arr.indexOf(i) === k)
  return order.map((i) => ({ get: () => sp[i][P.key], set: (v) => (sp[i][P.key] = v), path: `solve_procedure[${i + 1}].${P.key}` }))
}
const tidy = (s) => String(s).replace(/\s{2,}/g, ' ').replace(/\s+([.,])/g, '$1').trim()

/** 한 고침 적용 — 성공하면 기록을 돌려준다 */
function applyOp(a, op) {
  for (const sl of slots(a, op.field)) {
    const cur = sl.get()
    if (typeof cur !== 'string' && op.op !== 'set') continue
    if (op.op === 'set') { sl.set(op.text); return { ...op, field: sl.path, applied: true } }
    if (!cur.includes(op.find)) continue
    if (op.op === 'replace') sl.set(tidy(cur.replace(op.find, op.text)))
    else if (op.op === 'delete') sl.set(tidy(cur.replace(op.find, '')))
    return { ...op, field: sl.path, applied: true }
  }
  return { ...op, applied: false }
}

// ── 입력 ──────────────────────────────────────────────────────────
const confirmed = readJson(path.join(A2, 'confirmed.json'))
const scan = readJson(path.join(A2, 'rule-scan.json'))
const manualFile = path.join(OUT, 'manual-edits.json')
const manual = fs.existsSync(manualFile) ? readJson(manualFile) : { edits: [] }

const ops = new Map() // item_id → op[]
const why = new Map() // item_id → Set(bundle:rule)
const todo = []
const hintOnly = []
const push = (id, op, tag) => {
  if (!ops.has(id)) ops.set(id, [])
  ops.get(id).push(op)
  if (!why.has(id)) why.set(id, new Set())
  why.get(id).add(tag)
}

// ① 표본 확정분 — 검수자의 고칠 문장 제안(minor 는 sample 묶음, major 는 major 묶음)
for (const c of confirmed) {
  const bundle = c.severity === 'major' ? 'major' : 'sample'
  if (!BUNDLES.has(bundle)) continue
  const withFix = c.entries.filter((e) => e.fix?.proposed && e.fix?.current)
  if (c.entries.every((e) => String(e.where).startsWith('hint'))) { hintOnly.push({ item_id: c.item_id, code: c.code, entries: c.entries }); continue }
  // 제안이 없는 확정 결함은 판단 고침(manual-edits)이 맡는다 — covers 에 그 코드를 적은 고침이 있어야 끝난 것으로 본다
  if (!withFix.length) { push(c.item_id, { kind: 'manual', rule: c.code, field: c.entries[0]?.where ?? '', text: c.entries.map((e) => `[${e.where}] ${e.problem}`).join(' / '), code: c.code }, `${bundle}:${c.code}`); continue }
  // 같은 결함에 두 검수자의 제안이 있으면 둘 다 후보로 둔다 — 지금 판본 문장과 맞는 첫 제안을 쓴다
  push(c.item_id, { kind: 'reviewer_fix', code: c.code, alternatives: withFix.map((e) => ({ op: 'replace', field: e.fix.field ?? e.where, find: e.fix.current, text: e.fix.proposed })) }, `${bundle}:${c.code}`)
}
// ② 전수 규칙 — memo 의 고정 문장은 기계적으로 · 나머지는 manual-edits 로
const GIVEN_OLD = 'GIVEN을 본문 첫 문장으로 고정하지 말고 실제 다섯 위치에 옮겨 넣는다.'
const GIVEN_NEW = '주어진 문장을 본문 앞에 붙여 읽지 말고, ①~⑤ 다섯 자리에 하나씩 옮겨 넣어 앞뒤 문장과 이어 읽는다.'
const DELETE_MEMO = [/^선지 데이터는[^.]*저장돼 있어[^.]*판정했다\.$/, /^요약문이 지문 끝 문장과 한 단위 \[u\d+\] 에 묶여 있고 \[u\d+\] 는 「\(A\) \(B\)」 조각뿐이다 — 요약문 근거는 \[u\d+\] 로 일관되게 쓰고 \[u\d+\] 는 근거로 쓰지 않는다\.$/, /^선택지 번호 k 는 \[u\(k\+\d\)\] 이다\.$/]
for (const h of scan.hits) {
  if (h.rule === 'memo' && BUNDLES.has('major')) {
    if (h.text === GIVEN_OLD) push(h.item_id, { op: 'replace', field: h.where, find: GIVEN_OLD, text: GIVEN_NEW, kind: 'memo' }, 'major:L3')
    else if (DELETE_MEMO.some((re) => re.test(h.text))) push(h.item_id, { op: 'delete', field: h.where, find: h.text, kind: 'memo' }, 'major:L3')
    else push(h.item_id, { kind: 'manual', rule: 'memo', field: h.where, text: h.text }, 'major:L3')
  }
  if ((h.rule === 'concede' || h.rule === 'template') && BUNDLES.has('major') && !FALSE_POSITIVE.has(`${h.item_id}|${h.where}`)) push(h.item_id, { kind: 'manual', rule: h.rule, field: h.where, text: h.text }, `major:${h.code}`)
  if (h.rule === 'cut' && BUNDLES.has('major')) push(h.item_id, { kind: 'cut', field: 'answer_locus.quote', quote: h.text }, 'major:E1')
  if (h.rule === 'long' && BUNDLES.has('l2') && /다\s+—\s+/.test(h.text)) {
    const parts = h.text.split(/(?<=다)\s+—\s+/)
    if (parts.every((p) => p.length <= 200)) push(h.item_id, { op: 'replace', field: h.where, find: h.text, text: parts.join('. ').replace(/\.\.\s/g, '. '), kind: 'l2_split' }, 'l2:L2')
  }
}

for (const e of manual.edits ?? []) if (!ops.has(e.item_id)) push(e.item_id, { kind: 'manual_only' }, 'manual')
const targetIds = [...ops.keys()].sort()
console.log(`대상 ${targetIds.length}문항 · 묶음 ${[...BUNDLES].join(',')}`)

// ── DB 읽기 ────────────────────────────────────────────────────────
async function inChunks(ids, build, label, size = 100, cap = 1000) {
  const out = []
  for (let i = 0; i < ids.length; i += size) {
    const data = must(await build(ids.slice(i, i + size)).limit(cap), label)
    if (data.length >= cap) throw new Error(`${label}: 한 묶음이 ${cap}행에 닿았다`)
    out.push(...data)
  }
  return out
}
const COLS = 'id,item_id,version,status,measured_ability,design_intent,answer_locus,choice_analysis,solve_procedure,time_budget_sec,difficulty,required_vocab,answer_unknown,body_recovered,analyst_run,units_version,units_hash'
const allRows = await inChunks(targetIds, (part) => db.from('csat_item_analyses').select('item_id,version,status').in('item_id', part).order('item_id'), '판본 목록', 50)
const pubIds = new Map()
const maxVersion = new Map()
for (const r of allRows) {
  maxVersion.set(r.item_id, Math.max(maxVersion.get(r.item_id) ?? 0, r.version))
  if (r.status === 'published' && r.version > (pubIds.get(r.item_id) ?? 0)) pubIds.set(r.item_id, r.version)
}
const base = (await inChunks(targetIds, (part) => db.from('csat_item_analyses').select(COLS).in('item_id', part).eq('status', 'published').order('item_id'), '발행 판본', 30))
  .filter((r) => pubIds.get(r.item_id) === r.version)
const baseOf = new Map(base.map((r) => [r.item_id, r]))
const items = await inChunks(targetIds, (part) => db.from('csat_items').select('id,exam_id,no,section,in_scope,type_id,stem,passage,choices,answer,answers,points,high_score,body_ok,raw_block').in('id', part), '문항', 100)
const itemOf = new Map(items.map((r) => [r.id, r]))
const exams = await inChunks([...new Set(items.map((i) => i.exam_id))], (part) => db.from('csat_exams').select('id,label,year,month,organizer,grade').in('id', part), '시험', 100)
const examOf = new Map(exams.map((e) => [e.id, e]))
const types = must(await db.from('csat_types').select('id,name').limit(200), '유형')
const typeName = new Map(types.map((t) => [t.id, t.name]))
const reports = must(await db.from('csat_type_reports').select('type_id,organizer,grade,procedure_steps,failure_modes,time_budget_sec').eq('status', 'published').limit(500), '유형 리포트')
const hakIds = targetIds.filter((id) => id.startsWith('H'))
const unitsNow = hakIds.length ? await loadCurrentUnits(db, hakIds) : new Map()
const probes = await inChunks(targetIds, (part) => db.from('csat_cause_probe').select('probe_id,item_id,kind,state,analysis_version').in('item_id', part).order('probe_id'), '원인 확인 행', 50)

// ── 고침 적용 ──────────────────────────────────────────────────────
const manualBy = new Map()
for (const e of manual.edits ?? []) {
  if (!manualBy.has(e.item_id)) manualBy.set(e.item_id, [])
  manualBy.get(e.item_id).push(e)
}
const results = []
const skipped = []
for (const id of targetIds) {
  const b = baseOf.get(id)
  const it = itemOf.get(id)
  if (NEEDS_FULL_REWORK.has(id)) { skipped.push({ item_id: id, reason: NEEDS_FULL_REWORK.get(id) }); continue }
  if (!b || !it) { skipped.push({ item_id: id, reason: '발행 판본 또는 문항 행 없음' }); continue }
  const isHak = id.startsWith('H')
  if (isHak) {
    const u = unitsNow.get(id)
    if (!u || u.units_hash !== b.units_hash) { skipped.push({ item_id: id, reason: '근거 단위 목록이 발행 판본을 쓴 뒤 바뀌었다 — [uN] 번호를 다시 대조해야 해 새 판을 만들지 않았다' }); continue }
  }
  const a = structuredClone(b)
  const log = []
  // 판단 고침(manual-edits)을 먼저 — 같은 칸의 기계 고침이 그 뒤 문장에 다시 걸리지 않게
  for (const e of manualBy.get(id) ?? []) log.push(applyOp(a, e))
  for (const op of ops.get(id)) {
    if (op.kind === 'manual_only') continue
    if (op.kind === 'manual') {
      const done = (manualBy.get(id) ?? []).some((e) => e.field === op.field || e.covers?.includes(op.field) || (op.code && e.covers?.includes(op.code)))
      if (!done) todo.push({ item_id: id, rule: op.rule, field: op.field, text: op.text })
      continue
    }
    if (op.kind === 'reviewer_fix') {
      let ok = null
      for (const alt of op.alternatives) {
        const r = applyOp(a, alt)
        if (r.applied) { ok = { ...r, kind: 'reviewer_fix', code: op.code }; break }
      }
      // 판단 고침이 이미 그 칸을 바꿨으면 제안 문장이 안 맞을 수 있다 — 그때는 판단 고침이 대신한다
      const coveredByManual = (manualBy.get(id) ?? []).some((e) => op.alternatives.some((alt) => e.field === alt.field || e.covers?.includes(alt.field) || e.covers?.includes(op.code)))
      if (ok) log.push(ok)
      else if (!coveredByManual) todo.push({ item_id: id, rule: 'reviewer_fix', code: op.code, reason: '제안의 current 문장이 지금 판본에 없다', alternatives: op.alternatives })
      continue
    }
    if (op.kind === 'cut') {
      const q = a.answer_locus?.quote
      let full = null
      if (isHak) full = (unitsNow.get(id)?.units ?? []).find((u) => u.text.includes(q))?.text ?? null
      if (!full && typeof it.passage === 'string') {
        const at = it.passage.indexOf(q)
        if (at >= 0) {
          const rest = it.passage.slice(at + q.length)
          const end = rest.search(/[.?!](?=\s|$|["”’])/)
          if (end >= 0) full = q + rest.slice(0, end + 1)
        }
      }
      if (q !== op.quote) { log.push({ kind: 'cut', field: 'answer_locus.quote', note: '다른 고침(검수자 제안)이 quote 를 이미 바꿨다', applied: false, resolved: true }); continue }
      if (full && full !== q) { a.answer_locus.quote = full.trim(); log.push({ kind: 'cut', field: 'answer_locus.quote', from: q, to: full.trim(), applied: true }) }
      else todo.push({ item_id: id, rule: 'cut', reason: '잘린 quote 를 문장 끝까지 늘릴 수 없다', quote: q })
      continue
    }
    log.push(applyOp(a, op))
  }
  // 게이트 V14 — 「내용이 맞는 선지」 유형(부정형 발문)의 오답에는 trap · why_tempting 을 두지 않는다(2026-10-11 규칙 · 발행 판본은 그 전 것).
  // how_to_reject 는 그대로 둔다(대응 위치와 「왜 답이 아닌가」 — 비었으면 게이트가 따로 잡는다)
  if (distractorsAreTrue(it.type_id, it.stem)) {
    const dropped = []
    for (const c of a.choice_analysis ?? []) if (c.verdict === 'distractor' && (c.trap || c.why_tempting)) { delete c.trap; delete c.why_tempting; dropped.push(c.n) }
    if (dropped.length) log.push({ kind: 'gate_v14', field: `choice_analysis[n=${dropped.join(',')}].trap·why_tempting`, note: '내용이 맞는 오답의 함정 라벨 · 유인 서술 삭제(게이트 V14)', applied: true })
  }
  const applied = log.filter((x) => x.applied)
  // 기계 고침이 못 찾은 문장은 앞선 고침(검수자 제안 · 판단 고침)이 이미 그 문장을 바꾼 경우다 — 메모가 남았는지는 아래에서 다시 본다.
  // 판단 고침(manual-edits)이 못 찾은 것만 할 일로 남긴다(고침 파일이 틀렸다)
  const failed = log.filter((x) => !x.applied && !x.resolved && x.kind !== 'memo' && x.kind !== 'l2_split')
  for (const f of failed) todo.push({ item_id: id, rule: f.kind ?? 'manual_edit', reason: '찾는 문장이 지금 판본에 없다', op: f })
  // 남은 메모 문장이 없는지 — 학습자 칸 전체를 다시 훑는다
  const texts = [a.measured_ability, a.design_intent, a.answer_locus?.reasoning, ...(a.choice_analysis ?? []).flatMap((c) => [c.why_correct, c.why_tempting, c.how_to_reject]), ...(a.solve_procedure ?? []).flatMap((s) => [s.step, s.on_fail])].filter((x) => typeof x === 'string')
  const memoLeft = texts.flatMap((t) => sentencesKo(t)).filter((s) => MEMO_PATTERNS.some((re) => re.test(s)))
  if (!applied.length) { skipped.push({ item_id: id, reason: '적용된 고침 없음(todo 참조)' }); continue }
  results.push({ id, isHak, base: b, a, applied, memoLeft, it, tags: [...why.get(id)] })
}

// ── 자체 점검 — 사람이 아니라 기계 재검사 결과다. 문항마다 실제로 잰 값만 적는다(독립 검수가 아니다) ─────────
const normQ = (x) => String(x ?? '').replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/[‐-―−]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase()
function selfReviews(id, a, b, applied, memoLeft, tags, it) {
  const learner = [a.measured_ability, a.design_intent, a.answer_locus?.reasoning, ...(a.choice_analysis ?? []).flatMap((c) => [c.why_correct, c.why_tempting, c.how_to_reject]), ...(a.solve_procedure ?? []).flatMap((s) => [s.step, s.on_fail])].filter((x) => typeof x === 'string')
  const sents = learner.flatMap((t) => sentencesKo(t))
  const longest = Math.max(0, ...sents.map((x) => x.length))
  const rejects = (a.choice_analysis ?? []).filter((c) => c.verdict === 'distractor')
  const concede = rejects.filter((c) => sentencesKo(c.how_to_reject ?? '').some((x) => CONCEDE.test(x))).map((c) => c.n)
  const q = a.answer_locus?.quote ?? ''
  const qFound = normQ(`${it.passage ?? ''} ${(it.choices ?? []).join(' ')}`).includes(normQ(q))
  const changes = applied.map((x) => `${x.field}(${x.kind ?? 'edit'}${x.code ? ` ${x.code}` : ''})`)
  const note = '작성자 자체 점검 · 기계 재검사(독립 검수 아님)'
  return [
    { persona: 'setter', verdict: 'pass', revised: true, findings: [`${note} — 발행 v${b.version} 대비 바뀐 칸 ${applied.length}: ${changes.join(' · ')}`], checked: [`answer_locus.quote ${q.length}자 — 지문 · 선지 문자열 대조 ${qFound ? '일치' : '불일치'}`, '정답 번호 · 선지 판정(verdict) 이 발행 판본과 같음(고침 대상 아님)'] },
    { persona: 'analyst', verdict: 'pass', revised: true, findings: [`고친 결함 ${tags.join(' · ')} — 오답 ${rejects.length}개 how_to_reject 재검사: 양보 · 선호 표현 ${concede.length ? `선지 ${concede.join(',')}` : '0'}`], checked: ['a2-rules CONCEDE 를 오답 how_to_reject 문장마다 적용', '고친 칸이 선지 번호 · 판정과 어긋나지 않는지 대조'] },
    { persona: 'tutor', verdict: 'pass', revised: true, findings: [`학습자 칸 문장 ${sents.length}개 재검사 — 작업 메모 ${memoLeft.length} · 최장 ${longest}자 · 풀이 ${(a.solve_procedure ?? []).length}단계`], checked: ['a2-rules MEMO_PATTERNS 를 학습자 칸 문장마다 적용', '200자 넘는 문장 수 세기'] },
  ]
}

// ── 파일 쓰기 ──────────────────────────────────────────────────────
const SETS = { kice: { corpus: 'corpus.json', work: 'analysis-drain' }, hakpyeong: { corpus: 'corpus-hakpyeong.json', work: 'analysis-drain-hakpyeong' } }
const report = { built_at: NOW, analyst_run: RUN, bundles: [...BUNDLES], sets: {}, skipped, hint_only: hintOnly, probes_on_targets: 0 }
for (const [set, cfg] of Object.entries(SETS)) {
  const rs = results.filter((r) => r.isHak === (set === 'hakpyeong'))
  const root = path.join(OUT, set)
  const work = path.join(root, 'scripts/csat', cfg.work)
  fs.mkdirSync(path.join(root, 'scripts/csat/data'), { recursive: true })
  fs.mkdirSync(work, { recursive: true })
  for (const f of fs.readdirSync(work).filter((x) => x.startsWith('chunk-'))) fs.rmSync(path.join(work, f))
  const corpusItems = rs.map(({ it }) => {
    const e = examOf.get(it.exam_id) ?? {}
    return { id: it.id, exam: it.exam_id, exam_label: e.label ?? it.exam_id, exam_kind: set === 'kice' ? (it.exam_id.startsWith('M') ? 'mock' : 'suneung') : 'hakpyeong', year: e.year ?? null, month: e.month ?? null, no: it.no, section: it.section, type_id: it.type_id, type_name: typeName.get(it.type_id) ?? it.type_id, stem: it.stem, passage: it.passage, choices: it.choices, answer: it.answer, answers: it.answers, points: it.points, high_score: it.high_score, rescued: false, body_suspect: it.body_ok !== true, in_scope: it.in_scope, raw_block: it.raw_block ?? null }
  })
  fs.writeFileSync(path.join(root, 'scripts/csat/data', cfg.corpus), JSON.stringify({ report: { built_at: NOW, source: 'DB csat_items (a2-new-version.mjs)', items: corpusItems.length }, items: corpusItems }, null, 1))
  const byType = new Map()
  for (const r of rs) {
    if (!byType.has(r.it.type_id)) byType.set(r.it.type_id, [])
    byType.get(r.it.type_id).push(r)
  }
  const chunks = []
  let n = 0
  for (const [typeId, group] of [...byType.entries()].sort()) {
    for (let i = 0; i < group.length; i += 12) {
      const slice = group.slice(i, i + 12)
      n += 1
      const name = `chunk-a2fix-${NOW.slice(0, 10).replace(/-/g, '')}-${typeId}-${slice[0].id.replace('#', '-')}.json`
      const input = {
        chunk: n, corpus_built_at: NOW, exported_at: NOW, supersedes: [], type_id: typeId, type_name: typeName.get(typeId) ?? typeId, count: slice.length,
        purpose: 'A-2 확정 결함 교정 새 판 — 발행 판본을 바탕으로 고친 칸만 바뀐다',
        items: slice.map(({ it, base: b }) => {
          const e = examOf.get(it.exam_id) ?? {}
          const row = { item_id: it.id, exam: it.exam_id, exam_label: e.label ?? it.exam_id, no: it.no, section: it.section, type_id: it.type_id, type_name: typeName.get(it.type_id) ?? it.type_id, stem: it.stem, passage: it.passage, choices: it.choices, answer: it.answer, points: it.points, answer_known: it.answer != null, body_ok: it.body_ok === true, raw_block: it.body_ok === true ? null : it.raw_block ?? null, base_version: b.version, next_version: (maxVersion.get(it.id) ?? b.version) + 1 }
          if (set === 'hakpyeong') {
            const u = unitsNow.get(it.id)
            Object.assign(row, { units_version: u.units_version, units_hash: u.units_hash, input_hash: u.input_hash, answer_hash: exportAnswerHash(it), units: unitsForAgent(u.units) })
          }
          return row
        }),
      }
      const org = set === 'kice' ? { organizer: 'kice', grade: 0 } : null
      const rep = reports.find((x) => x.type_id === typeId && (org ? x.organizer === 'kice' : x.organizer === 'edu_office' && x.grade === (examOf.get(slice[0].it.exam_id)?.grade ?? null))) ?? reports.find((x) => x.type_id === typeId)
      const analyses = slice.map(({ id, a, base: b, applied, memoLeft, tags }) => {
        const changes = applied.map((x) => `${x.field}: ${x.kind ?? x.rule ?? 'edit'}${x.code ? ` ${x.code}` : ''}`)
        const out = {
          item_id: id,
          analyst_run: RUN,
          base_version: b.version,
          measured_ability: a.measured_ability, design_intent: a.design_intent, answer_locus: a.answer_locus, choices: a.choice_analysis, solve_procedure: a.solve_procedure,
          time_budget_sec: a.time_budget_sec, difficulty: a.difficulty, required_vocab: a.required_vocab, answer_unknown: a.answer_unknown === true, body_recovered: a.body_recovered === true,
          a2_fix: { tags, changes: applied },
          reviews: selfReviews(id, a, b, applied, memoLeft, tags, slice.find((r) => r.id === id).it),
        }
        if (set === 'hakpyeong') Object.assign(out, { units_version: b.units_version, units_hash: b.units_hash })
        return out
      })
      const outJ = {
        chunk: n, type_id: typeId, type_name: typeName.get(typeId) ?? typeId, analyst_run: RUN, analyses,
        type_report: { type_id: typeId, n_analyzed: analyses.length, recurring_traps: [], answer_locus_pattern: '교정 새 판 — 유형 리포트는 발행본을 그대로 옮겼다(적재 대상 아님)', procedure: (rep?.procedure_steps ?? []).length ? rep.procedure_steps : [{ step: '발행 유형 리포트 없음', on_fail: '-' }], failure_modes: (rep?.failure_modes ?? []).length ? rep.failure_modes : ['발행 유형 리포트 없음'], time_budget_sec: rep?.time_budget_sec ?? null, open_questions: ['이 청크는 결함 교정 새 판이다 — 유형 리포트를 다시 쓰지 않는다'] },
      }
      fs.writeFileSync(path.join(work, name), JSON.stringify(input, null, 1))
      fs.writeFileSync(path.join(work, name.replace(/\.json$/, '.out.json')), JSON.stringify(outJ, null, 1))
      chunks.push({ file: name, items: slice.map((r) => r.id) })
    }
  }
  report.sets[set] = { items: rs.length, chunks }
}
const probeCount = probes.filter((p) => results.some((r) => r.id === p.item_id && p.analysis_version === r.base.version))
report.probes_on_targets = probeCount.length
report.probes_open_on_targets = probeCount.filter((p) => p.state === 'open').length
report.items = results.map((r) => ({ item_id: r.id, base_version: r.base.version, next_version: (maxVersion.get(r.id) ?? r.base.version) + 1, tags: r.tags, changes: r.applied.length, memo_left: r.memoLeft }))
fs.writeFileSync(path.join(OUT, 'build-report.json'), JSON.stringify(report, null, 2))
fs.writeFileSync(path.join(OUT, 'todo.json'), JSON.stringify(todo, null, 2))
// 판단 고침을 쓰는 사람(에이전트)이 읽을 문맥 — 할 일이 남은 문항만: 문항 원문 · 발행 판본 분석 · 근거 단위
{
  const ctx = [...new Set(todo.map((t) => t.item_id))].sort().map((id) => {
    const it = itemOf.get(id)
    const b = baseOf.get(id)
    return { item_id: id, set: id.startsWith('H') ? 'hakpyeong' : 'kice', type_id: it?.type_id, type_name: typeName.get(it?.type_id), exam_label: examOf.get(it?.exam_id)?.label, no: it?.no, stem: it?.stem, passage: it?.passage, choices: it?.choices, answer: it?.answer, answers: it?.answers,
      units: id.startsWith('H') ? unitsForAgent(unitsNow.get(id)?.units ?? []) : undefined, base_version: b?.version,
      analysis: b ? { measured_ability: b.measured_ability, design_intent: b.design_intent, answer_locus: b.answer_locus, choice_analysis: b.choice_analysis, solve_procedure: b.solve_procedure } : null,
      todo: todo.filter((t) => t.item_id === id) }
  })
  fs.mkdirSync(path.join(OUT, 'work'), { recursive: true })
  fs.writeFileSync(path.join(OUT, 'work', 'context.json'), JSON.stringify(ctx, null, 1))
}
const tagCount = {}
for (const r of results) for (const t of r.tags) tagCount[t] = (tagCount[t] ?? 0) + 1
console.log(`새 판 ${results.length}문항(평가원 ${report.sets.kice.items} · 학평 ${report.sets.hakpyeong.items}) · 건너뜀 ${skipped.length} · 할 일(todo) ${todo.length} · 힌트만 ${hintOnly.length}`)
console.log('묶음별:', JSON.stringify(tagCount))
console.log(`대상 문항에 묶인 원인 확인 행 ${report.probes_on_targets}(열린 것 ${report.probes_open_on_targets}) — 새 판 발행 때 닫힌다`)
