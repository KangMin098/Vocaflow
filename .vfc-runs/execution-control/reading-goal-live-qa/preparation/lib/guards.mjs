// .vfc-runs/execution-control/reading-goal-live-qa/preparation/lib/guards.mjs
//
// R0-READING-GOAL-LIVE-QA-PREP-20261102 v1 — 준비 전용 순수 관문 · 수집기 · 위생 처리(T-0384).
//   이 파일은 네트워크 · Auth · DB 를 열지 않는다. 실제 실행은 별도 사용자 승인(실행 SHA 결속) 뒤에만, 주입된 드라이버로.
//   원칙: 재시도 · 재무장 없음 · 옛 토큰/승인 재사용 없음 · 삭제/수정 없음 · 부분 정지를 전체 PASS 로 바꾸지 않음.
import { createHash } from 'node:crypto'

export const CONTRACT = 'R0-READING-GOAL-LIVE-QA-PREP-20261102 v1'
export const APPROVED_SQL_SHA256 = '11ac517186b7ab2b804c85987fc595f70bf8eef707980afb9cdb2f747088e9cb'
/** A 원장에 새로 생길 수 있는 최대 행 — create · pause · resume */
export const BUDGET = Object.freeze({ A_NEW_LEDGER_ROWS: 3, B_NEW_LEDGER_ROWS: 0, OTHER_APP_WRITES: 0 })
export const PHASES = Object.freeze(['preflight', 'source_pin', 'server_proof', 'analytics_block', 'attempt_marker', 'login_a', 'a_existing_check', 'create', 'reload_1', 'pause', 'resume', 'reload_history', 'login_b', 'b_isolation', 'verify'])

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

// ── 원본 고정 ─────────────────────────────────────────────────────────────
/**
 * manifest: { commit, provisional, files: { path: sha256 }, required: [path] }
 * actual:   { commit, files: { path: sha256 | null } }  (null = 그 커밋에 파일 없음)
 * 하나라도 다르거나 필수 파일이 없으면 STOP — 쓰기 전에.
 */
export function checkSourcePin(manifest, actual) {
  const problems = []
  if (!manifest || !actual) return { ok: false, problems: ['manifest_or_actual_missing'] }
  if (manifest.commit !== actual.commit) problems.push('commit_mismatch')
  for (const [p, h] of Object.entries(manifest.files ?? {})) {
    const a = actual.files?.[p]
    if (a == null) problems.push(`missing:${p}`)
    else if (a !== h) problems.push(`hash_mismatch:${p}`)
  }
  for (const p of manifest.required ?? []) if (actual.files?.[p] == null) problems.push(`required_absent:${p}`)
  if (manifest.files?.['supabase/migrations/20261101235535_r0_reading_goal_revision.sql'] !== APPROVED_SQL_SHA256) problems.push('sql_pin_not_approved_sha')
  if (manifest.provisional) problems.push('pin_provisional')
  return { ok: problems.length === 0, problems }
}

// ── 범위 ─────────────────────────────────────────────────────────────────
/** 승인 범위(미래) 와 지금 실행하려는 범위가 정확히 같아야 한다 — 키 순서 무관 비교 */
export function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`
  return JSON.stringify(v)
}
export function checkScope(approved, run) {
  if (!approved || !run) return { ok: false, problems: ['scope_missing'] }
  return canonical(approved) === canonical(run) ? { ok: true, problems: [] } : { ok: false, problems: ['scope_mismatch'] }
}

// ── 분석 차단 ─────────────────────────────────────────────────────────────
/** MainLayout ScreenViewTracker → /api/analytics/event(fetch · sendBeacon) 와 posthog 를 탐색 전에 막는다 */
export const ANALYTICS_BLOCK_PATTERNS = Object.freeze([/\/api\/analytics\/event(\?|$)/, /posthog/i, /\/(e|decide|batch|capture)\/?(\?|$)/])
export function isAnalyticsRequest(url) {
  return ANALYTICS_BLOCK_PATTERNS.some((r) => r.test(String(url)))
}
/** 한 브라우저 컨텍스트의 차단기 상태 — 탐색 전에 무장돼 있어야 한다 */
export function createAnalyticsBlocker() {
  const st = { armed: false, armedBeforeNavigation: null, blocked: 0, navigations: 0 }
  return {
    arm() {
      st.armed = true
      if (st.armedBeforeNavigation === null) st.armedBeforeNavigation = st.navigations === 0
    },
    onNavigate() {
      if (!st.armed && st.armedBeforeNavigation === null) st.armedBeforeNavigation = false
      st.navigations++
    },
    /** @returns true 면 요청을 막았다 */
    onRequest(url) {
      if (!isAnalyticsRequest(url)) return false
      if (st.armed) st.blocked++
      return st.armed
    },
    state: () => ({ ...st }),
  }
}

// ── 수집기 · 예산 ─────────────────────────────────────────────────────────
/** before/after 는 계정별 원장 행 수(읽기 전용 검증). 예산을 넘거나 B 가 늘면 위반 */
export function checkBudget(before, after, expectedA) {
  const dA = after.A - before.A
  const dB = after.B - before.B
  const problems = []
  if (dA < 0 || dB < 0) problems.push('ledger_shrank')
  if (dA > BUDGET.A_NEW_LEDGER_ROWS) problems.push('a_over_budget')
  if (dA !== expectedA) problems.push('a_count_unexpected')
  if (dB !== BUDGET.B_NEW_LEDGER_ROWS) problems.push('b_wrote')
  return { ok: problems.length === 0, dA, dB, problems }
}

// ── 공개 증거 위생 ────────────────────────────────────────────────────────
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const JWT = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
const COOKIE = /(sb-[a-z0-9]+-auth-token[^=]*|__Host-[A-Za-z0-9-]+)=(?!\[cookie\])[^;\s"]+/gi
const ALLOWED_KEYS = new Set(['contract', 'phase', 'result', 'stopReason', 'startedAt', 'endedAt', 'counters', 'analytics', 'budget', 'authEffects', 'unknowns', 'phasesCompleted', 'pass', 'cleanup'])
export function scrubString(s) {
  return String(s).replace(JWT, '[jwt]').replace(COOKIE, '$1=[cookie]').replace(UUID, '[id]').replace(EMAIL, '[email]')
}
/** 허용 키만 남기고 문자열은 비식별화 — 원응답 본문 · id · 쿠키 · 토큰이 공개 증거로 나가지 않는다 */
export function sanitizeTerminal(rec) {
  const walk = (v) => {
    if (typeof v === 'string') return scrubString(v)
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
    return v
  }
  return Object.fromEntries(Object.entries(rec).filter(([k]) => ALLOWED_KEYS.has(k)).map(([k, v]) => [k, walk(v)]))
}
export function containsSecretLike(json) {
  const s = JSON.stringify(json)
  return [UUID, JWT, EMAIL, COOKIE].some((r) => {
    r.lastIndex = 0
    return r.test(s)
  })
}
