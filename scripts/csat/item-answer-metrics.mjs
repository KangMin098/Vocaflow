// scripts/csat/item-answer-metrics.mjs
//
// **판단 먼저의 도달 지표를 DB 에서 센다**(트랙 A · A7). 읽기 전용 — 아무것도 쓰지 않는다. 재실행 안전.
// 계산은 `apps/web/src/lib/csat/attempts/metrics.ts`(순수 함수 · 단위 테스트 있음)가 한다. 이 스크립트는 행을 읽어 넘길 뿐이다.
//
//   적용 정답률 · 같은 오답 재선택률 · 재확인 정답률 · 건너뛰기 비율 · 문항당 소요 시간 — 모두 문항 수 · 학습자 수 · 시도 수와 함께.
//   합성 계정은 뺀다. 개발 확인용으로만 `--include-synthetic`.
//
//   node --tls-max-v1.2 scripts/csat/item-answer-metrics.mjs                      # 실제 학습자(합성 제외)
//   node --tls-max-v1.2 scripts/csat/item-answer-metrics.mjs --include-synthetic  # 합성 포함(배선 확인용)
//   node --tls-max-v1.2 scripts/csat/item-answer-metrics.mjs --json               # JSON 으로
//
// Node 22.18+ 가 필요하다(계산 모듈이 .ts 라 형식 제거로 그대로 불러 쓴다).
// 출력에는 수와 비율뿐이다 — 문항 id · 학습자 id · 지문 · 선지 글자는 나가지 않는다.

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
/** 판단 먼저가 main 에 들어간 시각(2026-11-14 16:05 KST) — 이 앞의 해설 열람은 건너뛰기로 세지 않는다 */
const SINCE = '2026-11-14T07:05:00.000Z'
/** 판단 도구가 붙어 판단 먼저를 받지 않는 유형(`lib/csat/judgment/pilot.ts` FIRST_JUDGMENT_TYPES) */
const TOOL_TYPES = new Set(['R-IRRELEVANT'])
const TASK = 'item-answer'

const { computeItemAnswerMetrics } = await import(pathToFileURL(path.resolve('apps/web/src/lib/csat/attempts/metrics.ts')).href)
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// ⚠️ PostgREST 는 1,000행에서 조용히 끊는다 — 고유 키 커서로 끝까지 읽는다(OFFSET 없음).
const PAGE = 1000
async function readAll(table, columns, keyColumn, filter) {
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
async function readIn(table, columns, column, values) {
  const out = []
  for (let i = 0; i < values.length; i += 150) {
    const { data, error } = await db.from(table).select(columns).in(column, values.slice(i, i + 150)).limit(PAGE)
    if (error) throw new Error(`${table} 조회 실패: ${error.message}`)
    if (data.length >= PAGE) throw new Error(`${table} 한 묶음이 ${PAGE}행 상한에 닿았다 — 묶음 크기를 줄여야 한다`)
    out.push(...data)
  }
  return out
}

const first = await readAll('learning_first_attempts', 'attempt_id, user_id, item_ref, phase, is_correct, help_level, synthetic, answered_at', 'attempt_id', (q) => q.eq('task_key', TASK))
const raw = await readIn('learning_task_attempts', 'id, response, sec', 'id', first.map((r) => r.attempt_id))
const rawById = new Map(raw.map((r) => [String(r.id), r]))
let malformed = 0
const attempts = []
for (const r of first) {
  const x = rawById.get(String(r.attempt_id))
  const resp = x?.response
  const phaseOk = r.phase === 'practice' || r.phase === 'transfer' || r.phase === 'delayed'
  if (!resp || typeof resp.choice !== 'number' || (resp.origin !== 'app' && resp.origin !== 'exam') || typeof r.is_correct !== 'boolean' || !phaseOk) { malformed++; continue }
  attempts.push({
    userId: r.user_id, itemRef: r.item_ref, phase: r.phase, isCorrect: r.is_correct, independent: r.help_level === 'independent', synthetic: r.synthetic === true,
    choice: resp.choice, origin: resp.origin, src: typeof resp.src === 'string' && resp.src ? resp.src : null, sec: typeof x.sec === 'number' ? x.sec : null, answeredAt: new Date(r.answered_at).toISOString(),
  })
}

const sessionRows = await readAll('learning_sessions', 'id, user_id, item_ref, help_level, synthetic, started_at', 'id', (q) => q.eq('activity', 'theater').gte('started_at', SINCE))
const sessions = sessionRows.map((r) => ({ userId: r.user_id, itemRef: r.item_ref, helpLevel: r.help_level, synthetic: r.synthetic === true, startedAt: new Date(r.started_at).toISOString() }))

// 판단 먼저를 받는 문항 — 평가원 회차이고 판단 도구 유형이 아닌 것
const itemIds = [...new Set([...attempts.map((a) => a.itemRef), ...sessions.map((s) => s.itemRef)])]
const typeRows = itemIds.length ? await readIn('csat_items', 'id, type_id', 'id', itemIds) : []
const typeOf = new Map(typeRows.map((r) => [r.id, r.type_id]))
const judgeable = (id) => isKiceExam(id.split('#')[0]) && typeOf.has(id) && !TOOL_TYPES.has(typeOf.get(id))

// 오답 계열 — 지표에 든 문항의 것만
const trapRows = itemIds.length ? await readIn('csat_dx_option_trap', 'item_id, option_no, trap_key', 'item_id', itemIds) : []
const traps = new Map(trapRows.map((r) => [`${r.item_id}:${r.option_no}`, r.trap_key]))

const m = computeItemAnswerMetrics({ attempts, sessions, traps, judgeable, since: SINCE, includeSynthetic: INCLUDE_SYNTHETIC })
const read = { firstAttempts: first.length, malformed, theaterSessionsSince: sessions.length, trapRows: trapRows.length }

if (JSON_OUT) {
  console.log(JSON.stringify({ since: SINCE, includeSynthetic: INCLUDE_SYNTHETIC, read, metrics: m }, null, 2))
} else {
  const pct = (r) => (r == null ? '—(분모 0)' : `${(r * 100).toFixed(1)}%`)
  const line = (name, r, extra = '') => console.log(`${name.padEnd(14)} ${pct(r.rate).padStart(10)}   ${r.hits}/${r.attempts}건 · 문항 ${r.items} · 학습자 ${r.learners}${extra}`)
  console.log(`판단 먼저 지표 — ${INCLUDE_SYNTHETIC ? '합성 계정 포함(배선 확인용 · 실사용 지표 아님)' : '합성 계정 제외'} · 도입 시각 ${SINCE}`)
  console.log(`읽은 행: 첫 시도 ${read.firstAttempts} · 모양 이상 ${read.malformed} · 극장 세션 ${read.theaterSessionsSince} · 오답 계열 ${read.trapRows}`)
  console.log(`지표에 든 독립 첫 시도: 처음 ${m.counted.practice} · 적용 ${m.counted.transfer} · 재확인 ${m.counted.delayed} (문항 ${m.counted.items} · 학습자 ${m.counted.learners})`)
  console.log(`제외: 합성 ${m.excluded.synthetic} · 독립 아님 ${m.excluded.notIndependent} · 원 문항 판단 없는 적용/재확인 ${m.excluded.noSourceAttempt}`)
  console.log('')
  line('처음 정답률', m.practiceAccuracy)
  line('적용 정답률', m.transferAccuracy)
  line('같은 오답 재선택', m.sameTrapReselect, ` · 계열 모름 ${m.sameTrapReselect.unknownTrap}건 제외`)
  line('재확인 정답률', m.delayedAccuracy)
  console.log(`${'건너뛰기 비율'.padEnd(14)} ${pct(m.skip.rate).padStart(10)}   건너뜀 ${m.skip.skipped} / (판단 ${m.skip.judged} + 건너뜀 ${m.skip.skipped}) · 문항 ${m.skip.items} · 학습자 ${m.skip.learners}`)
  console.log(`${'문항당 소요'.padEnd(14)} ${(m.secPerItem.median == null ? '—' : `${m.secPerItem.median}초`).padStart(10)}   중앙값 · ${m.secPerItem.attempts}건(앱에서 고른 처음 판단)`)
}
