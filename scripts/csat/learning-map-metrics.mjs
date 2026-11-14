// scripts/csat/learning-map-metrics.mjs
//
// **학습지도의 도달 지표를 DB 에서 센다**(트랙 B · B11). 읽기 전용 — 아무것도 쓰지 않는다. 재실행 안전.
// 계산은 `apps/web/src/lib/csat/map/metrics.ts`(순수 함수 · 단위 테스트 있음)가 한다. 이 스크립트는 행을 읽어 넘길 뿐이다.
//
//   목표까지 남은 점수 · 회수한 배점 · 재평가 변화(학습 항목별 이전 → 이번) — 모두 문항 수 · 학습자 수와 함께.
//   합성 계정은 뺀다(앱의 isSyntheticAccount 와 같은 규칙: 예약 메일 도메인 또는 app_metadata 의 개발 실행 표시).
//   개발 확인용으로만 `--include-synthetic`.
//   ⚠️ 내부(개발자 · 운영자) 계정은 가려내지 못한다 — 검증된 실제 학습자 목록이 정해지기 전에는 실사용 지표가 아니다(2026-11-14 실행: 합성 제외 뒤 1명 = 내부 계정으로 보임).
//
//   node --tls-max-v1.2 scripts/csat/learning-map-metrics.mjs                      # 실제 학습자(합성 제외)
//   node --tls-max-v1.2 scripts/csat/learning-map-metrics.mjs --include-synthetic  # 합성 포함(배선 확인용 · 실사용 지표 아님)
//   node --tls-max-v1.2 scripts/csat/learning-map-metrics.mjs --json
//   node --tls-max-v1.2 scripts/csat/learning-map-metrics.mjs --set kice           # 평가원 시험 기록만(기본 all = 평가원 + 학력평가)
//
// 이 스크립트가 **하지 않는 것**(앱 안의 규칙이라 여기서 다시 만들지 않는다):
//   · 항목 상태 분포 — 상태 판정(as-is)은 앱 모듈이 한다. 계산 함수는 상태를 받으면 세지만, 이 스크립트는 넘기지 않는다.
//   · 입력 신뢰도 검사 · 보류 시험 관문 — 실제 응시(live) 기록을 전부 쓴다. 출력은 수뿐이라 문항 내용은 나가지 않는다.
// Node 22.18+ 가 필요하다(계산 모듈과 대응표가 .ts 라 형식 제거로 그대로 불러 쓴다).
// 출력에는 수뿐이다 — 문항 id · 학습자 id · 메일 · 지문 · 선지 글자는 나가지 않는다.

import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { isKiceExam } from './lib-exam-id.mjs'

for (const f of ['apps/web/.env.local', '.env.local']) {
  try {
    for (const line of fs.readFileSync(path.resolve(f), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch {
    /* 없으면 다음 후보 */
  }
}

const INCLUDE_SYNTHETIC = process.argv.includes('--include-synthetic')
const JSON_OUT = process.argv.includes('--json')
/** 어느 시험의 기록을 셀지 — all(기본 · 앱의 지도와 같다: 평가원 + 학력평가 응시 기록) | kice(평가원만) */
const SET = process.argv.includes('--set') ? process.argv[process.argv.indexOf('--set') + 1] : 'all'
if (SET !== 'all' && SET !== 'kice') throw new Error('--set 은 all 또는 kice')
const inSet = (examId) => SET === 'all' || isKiceExam(examId)
const TASK = 'item-answer'
/** 앱의 SYNTHETIC_EMAIL_DOMAINS(lib/knowledge/practice.ts)와 같은 값 */
const SYNTHETIC_DOMAINS = new Set(['vocaflow.dev', 'vocaflow.local', 'example.com'])

const load = (rel) => import(pathToFileURL(path.resolve(rel)).href)
const { computeMapMetrics } = await load('apps/web/src/lib/csat/map/metrics.ts')
const { V4_DATA } = await load('apps/web/src/lib/csat/map/v4/definition.data.ts')
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// 유형 → 학습 항목(보류 항목 제외 — 앱의 evidenceTaskOfType 과 같은 규칙)
const hold = new Set(V4_DATA.tasks.filter((x) => x.status === 'hold').map((x) => x.id))
const taskOfType = Object.fromEntries(Object.entries(V4_DATA.questionTypeEvidence).flatMap(([type, v]) => (v.primary && !hold.has(v.primary) ? [[type, v.primary]] : [])))
const taskName = new Map(V4_DATA.tasks.map((x) => [x.id, x.name]))

// ⚠️ PostgREST 는 1,000행에서 조용히 끊는다 — 고유 키 커서로 끝까지 읽는다(OFFSET 없음).
const PAGE = 1000
async function readAll(table, columns, keyColumn, filter = (q) => q) {
  const out = []
  let cursor = null
  for (;;) {
    let q = filter(db.from(table).select(columns))
    if (cursor != null) q = q.gt(keyColumn, cursor)
    const { data, error } = await q.order(keyColumn, { ascending: true }).limit(PAGE)
    if (error) throw new Error(`${table} 조회 실패: ${error.message}`)
    out.push(...data)
    if (data.length < PAGE) return out
    cursor = data[data.length - 1][keyColumn]
  }
}
async function readIn(table, columns, column, values, size = 20) {
  const out = []
  for (let i = 0; i < values.length; i += size) {
    const { data, error } = await db.from(table).select(columns).in(column, values.slice(i, i + size)).limit(PAGE)
    if (error) throw new Error(`${table} 조회 실패: ${error.message}`)
    if (data.length >= PAGE) throw new Error(`${table} 한 묶음이 ${PAGE}행 상한에 닿았다 — 묶음 크기를 줄여야 한다`)
    out.push(...data)
  }
  return out
}

// 합성 계정 — 인증 계정 목록에서 판정한다(메일은 판정에만 쓰고 출력하지 않는다)
const synthetic = new Set()
let accounts = 0
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
  if (error) throw new Error(`계정 목록 조회 실패: ${error.message}`)
  for (const u of data.users) {
    accounts++
    const domain = String(u.email ?? '').toLowerCase().split('@')[1] ?? ''
    const app = u.app_metadata && typeof u.app_metadata === 'object' ? u.app_metadata : {}
    if (SYNTHETIC_DOMAINS.has(domain) || (app.vfc_actor === 'ai_development' && typeof app.vfc_dev_run === 'string' && app.vfc_dev_run.trim())) synthetic.add(u.id)
  }
  if (data.users.length < 1000) break
}

const first = await readAll('learning_first_attempts', 'attempt_id, user_id, item_ref, phase, is_correct, help_level, synthetic, answered_at', 'attempt_id', (q) => q.eq('task_key', TASK))
const sessions = (await readAll('csat_dx_session', 'id, user_id, exam_id, mode, taken_at, created_at, raw_score', 'id', (q) => q.eq('mode', 'live').not('exam_id', 'is', null))).filter((s) => inSet(s.exam_id))
const responses = await readIn('csat_dx_response', 'session_id, item_no, is_correct', 'session_id', sessions.map((s) => s.id))
const goals = await readAll('csat_map_goal_version', 'id, user_id, target_score', 'id')

const examIds = [...new Set([...sessions.map((s) => s.exam_id), ...first.map((r) => String(r.item_ref).split('#')[0])])]
const items = await readIn('csat_items', 'id, exam_id, no, type_id', 'exam_id', examIds, 10)
const keys = await readIn('csat_dx_answer_key', 'exam_id, no, points', 'exam_id', examIds, 10)
const typeOf = new Map(items.map((i) => [`${i.exam_id}#${i.no}`, i.type_id]))
const pointsOf = new Map(keys.map((k) => [`${k.exam_id}#${k.no}`, k.points]))

const byUser = new Map()
const of = (userId) => {
  if (!byUser.has(userId)) byUser.set(userId, { userId, synthetic: synthetic.has(userId), goal: null, exams: [], facts: [] })
  return byUser.get(userId)
}
// 목표 — id 가 큰 것이 최신
for (const g of [...goals].sort((a, b) => Number(a.id) - Number(b.id))) of(g.user_id).goal = g.target_score
const sessionById = new Map(sessions.map((s) => [s.id, s]))
for (const s of sessions) of(s.user_id).exams.push({ id: s.id, examId: s.exam_id, takenAt: String(s.taken_at), enteredAt: new Date(s.created_at).toISOString(), raw: s.raw_score })
let skipped = 0
for (const r of responses) {
  const s = sessionById.get(r.session_id)
  if (!s || r.item_no < 18 || typeof r.is_correct !== 'boolean') { skipped++; continue }
  const itemRef = `${s.exam_id}#${r.item_no}`
  of(s.user_id).facts.push({ itemRef, typeId: typeOf.get(itemRef) ?? null, isCorrect: r.is_correct, answeredAt: new Date(s.created_at).toISOString(), points: pointsOf.get(itemRef) ?? null })
}
let notIndependent = 0
for (const r of first) {
  if (!inSet(String(r.item_ref).split('#')[0])) continue
  if (r.help_level !== 'independent' || typeof r.is_correct !== 'boolean') { notIndependent++; continue }
  const l = of(r.user_id)
  // 시도 줄의 합성 표시도 함께 본다(계정 규칙이 바뀌기 전의 기록)
  if (r.synthetic === true) l.synthetic = true
  l.facts.push({ itemRef: r.item_ref, typeId: typeOf.get(r.item_ref) ?? null, isCorrect: r.is_correct, answeredAt: new Date(r.answered_at).toISOString(), points: pointsOf.get(r.item_ref) ?? null })
}

const m = computeMapMetrics({ learners: [...byUser.values()], taskOfType, includeSynthetic: INCLUDE_SYNTHETIC })
const read = { accounts, syntheticAccounts: synthetic.size, firstAttempts: first.length, notIndependent, liveSessions: sessions.length, responses: responses.length, responsesSkipped: skipped, goals: goals.length }

if (JSON_OUT) {
  console.log(JSON.stringify({ set: SET, includeSynthetic: INCLUDE_SYNTHETIC, read, metrics: m }, null, 2))
} else {
  console.log(`집합: ${SET === 'kice' ? '평가원만' : '평가원 + 학력평가'}`)
  console.log(`학습지도 지표 — ${INCLUDE_SYNTHETIC ? '합성 계정 포함(배선 확인용 · 실사용 지표 아님)' : '합성 계정 제외'}`)
  console.log(`읽은 행: 계정 ${read.accounts}(합성 ${read.syntheticAccounts}) · 독립 첫 풀이 ${read.firstAttempts}(독립 아님 ${read.notIndependent} 제외) · 실제 응시 ${read.liveSessions} · 답안 ${read.responses}(듣기 등 ${read.responsesSkipped} 제외) · 목표 이력 ${read.goals}`)
  console.log(`지표에 든 학습자: ${m.learners.counted}명 · 합성이라 뺀 학습자 ${m.learners.excludedSynthetic}명`)
  console.log('주의: 합성 계정 규칙만 적용한다 — 내부(개발자 · 운영자) 계정은 가려내지 못한다. 검증된 실제 학습자 목록이 정해지기 전에는 이 수를 실사용 지표로 쓰지 않는다.')
  console.log('')
  console.log(`목표까지 남은 점수   중앙값 ${m.goalGap.medianRemaining ?? '—(학습자 0)'} · 목표와 기록이 있는 학습자 ${m.goalGap.learners} · 목표 점수에 닿은 학습자 ${m.goalGap.reached} · 목표만 ${m.goalGap.withGoalOnly} · 기록만 ${m.goalGap.withRecordOnly}`)
  console.log(`회수한 배점         ${m.recovered.points}점 · 기회 ${m.recovered.opportunities}문항 중 ${m.recovered.correct} 맞음 · 배점 모름 ${m.recovered.unknownPoints} · 학습자 ${m.recovered.learners} · 유형 ${m.recovered.types}`)
  console.log(`재평가 변화         실제 응시가 둘 이상인 학습자 ${m.reassess.learners}(같은 시험지 ${m.reassess.samePaper})`)
  for (const [task, r] of Object.entries(m.reassess.byTask)) {
    console.log(`  ${(taskName.get(task) ?? task).padEnd(14)} 이전 ${r.before.items}문항 중 ${r.before.correct} → 이번 ${r.after.items}문항 중 ${r.after.correct} · 학습자 ${r.learners}`)
  }
  console.log('항목 상태 분포       이 스크립트는 세지 않는다(상태 판정은 앱 안에 있다 — 머리말 참조)')
}
