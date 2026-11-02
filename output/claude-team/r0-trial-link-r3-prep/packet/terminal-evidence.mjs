// output/claude-team/r0-trial-link-r3-prep/packet/terminal-evidence.mjs
//
// R3 (R0-TRIAL-LINK-R3-BOUNDARY-PROOF-PREP-20261102) — 실행 경로의 끝 증거. run.pilot.mjs 와 합성 시험이 같은 코드를 쓴다.
//   R2 결함: RECORD 403 에서 멈췄을 때 결과에 종료 시각 · 최종 수집기 계수가 없어 경계 검증을 할 수 없었다.
//   R3: 어떤 종료 경로든 ① 소유 브라우저/컨텍스트 정리 → ② 종료 시각 → ③ 정제된 계수 · HTTP 관측을 남긴다.
//   남기는 것은 닫힌 값뿐 — 원 JSON · ID · 쿠키 · 토큰 · URL · 오류 문구를 저장하지 않는다.
//   본문이 없거나 읽을 수 없으면 UNKNOWN 이다. 코드를 추정해 채우지 않는다(옛 R2 403 본문에 사후 라벨을 붙이지 않는다).

/** 서버 오류 코드 허용 목록 — trial-link-contract.ts 의 TrialLinkErrorCode(eb74a88f)와 같아야 한다 */
export const SERVER_ERROR_CODES = Object.freeze([
  'gate_disabled', 'bad_origin', 'bad_request', 'duplicate_cookie', 'rate_limited', 'unauthenticated', 'no_chain', 'chain_frozen',
  'chain_closed', 'expired', 'pending_missing', 'pending_other_account', 'already_linked_other', 'consent_required', 'store_unavailable',
  'link_missing', 'link_other_account', 'link_withdrawn',
])
export const UNKNOWN = Object.freeze({ BODY_MISSING: 'UNKNOWN_BODY_MISSING', BODY_UNREADABLE: 'UNKNOWN_BODY_UNREADABLE', NOT_ALLOWED: 'UNKNOWN_CODE_NOT_ALLOWED', NO_CODE: 'UNKNOWN_NO_CODE' })

/** 흐름 단계 — 멈춘 단계 뒤는 NOT_RUN(성공한 예산 일치가 아니다) */
export const FLOW = Object.freeze(['RECORD', 'LOGIN_A', 'PREPARE', 'CLAIM', 'B', 'WITHDRAW_A', 'RESULT_A', 'BUDGET'])

/**
 * HTTP 응답 하나를 닫힌 관측으로 접는다. response 는 { status(): number, text(): Promise<string> } 모양(Playwright · 시험 공통).
 * @returns {Promise<{ phase: string, http_status: number|null, code: string|null, code_source: 'body'|'unknown'|'none' }>}
 */
export async function observeHttp(phase, response) {
  let status = null
  try {
    const s = response?.status?.()
    status = Number.isInteger(s) ? s : null
  } catch {
    status = null
  }
  let text
  try {
    text = await response.text()
  } catch {
    return { phase, http_status: status, code: UNKNOWN.BODY_UNREADABLE, code_source: 'unknown' }
  }
  if (typeof text !== 'string' || text.length === 0) return { phase, http_status: status, code: UNKNOWN.BODY_MISSING, code_source: 'unknown' }
  let body
  try {
    body = JSON.parse(text)
  } catch {
    return { phase, http_status: status, code: UNKNOWN.BODY_UNREADABLE, code_source: 'unknown' }
  }
  if (body && body.ok === true) return { phase, http_status: status, code: null, code_source: 'none' }
  const c = body?.code
  if (typeof c !== 'string') return { phase, http_status: status, code: UNKNOWN.NO_CODE, code_source: 'unknown' }
  if (!SERVER_ERROR_CODES.includes(c)) return { phase, http_status: status, code: UNKNOWN.NOT_ALLOWED, code_source: 'unknown' }
  return { phase, http_status: status, code: c, code_source: 'body' }
}

/** 수집기 계수에서 숫자 · 닫힌 키만 복사한다 */
export function sanitizeCounts(counts) {
  const num = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => Number.isInteger(v)).map(([k, v]) => [k, v]))
  return {
    events: num(counts?.events),
    events_total: Number.isInteger(counts?.events_total) ? counts.events_total : 0,
    trial_api: num(counts?.trial_api),
    auth_password_grants: { A: counts?.auth_password_grants?.A === 1 ? 1 : 0, B: counts?.auth_password_grants?.B === 1 ? 1 : 0 },
    blocked: num(counts?.blocked),
  }
}

/** 러너의 B 로그인 단계 이름(LOGIN_B)은 흐름 단계 B 로 정규화한다 — 러너 · 종료 증거 · 검증기가 같은 함수를 쓴다 */
export const canonicalPhase = (p) => (p === 'LOGIN_B' ? 'B' : p)

/** 멈춘 단계 이후 단계 목록 — NOT_RUN */
export function notRunAfter(stopPhase) {
  const i = FLOW.indexOf(canonicalPhase(stopPhase))
  if (i < 0) return [...FLOW]
  return FLOW.slice(i + 1)
}

/**
 * 종료 증거 확정. 정리(cleanup) → finished_at → 계수 순서. 정리가 실패 · 기한 초과여도 나머지는 남긴다.
 * @param {object} proof 변경되는 결과 객체
 * @param {{ cleanup: () => Promise<void>, counts: () => object|null, now?: () => Date, cleanupTimeoutMs?: number }} a
 */
export async function finalizeTerminal(proof, { cleanup, counts, now = () => new Date(), cleanupTimeoutMs = 10000 }) {
  let cleanup_status = 'done'
  let t
  try {
    await Promise.race([
      Promise.resolve().then(cleanup),
      new Promise((_, reject) => {
        t = setTimeout(() => reject(Object.assign(new Error('cleanup timeout'), { name: 'CleanupTimeout' })), cleanupTimeoutMs)
      }),
    ])
  } catch (e) {
    cleanup_status = e?.name === 'CleanupTimeout' ? 'timeout' : 'error'
  } finally {
    clearTimeout(t)
  }
  proof.cleanup_status = cleanup_status
  proof.finished_at = now().toISOString()
  proof.counts = sanitizeCounts(counts?.() ?? null)
  const stopped = proof.status !== 'BROWSER_FLOW_PASS_AWAIT_DB_VERIFY'
  proof.flow = { stopped_at: stopped ? (canonicalPhase(proof.stop?.phase) ?? 'UNKNOWN') : null, not_run: stopped ? notRunAfter(proof.stop?.phase) : [] }
  // R3 F01: a stop before the preflight span ran is recorded truthfully — NOT_RUN for PREARM, UNKNOWN when the phase itself is unknown
  if (stopped && (proof.preflight?.length ?? 0) === 0) proof.preflight_status = proof.stop?.phase === 'PREARM' ? 'NOT_RUN' : 'UNKNOWN'
  return proof
}

/**
 * R3 F01 — 승인 소진 뒤의 무장 전(PREARM) 확인. before.json 원문과 승인을 받아 검사한다.
 * 실패는 닫힌 코드 하나로 던진다(원문 · 경로를 담지 않는다). run.pilot.mjs 는 이것을 종료 경계(try/finally) 안에서 부른다.
 */
export const PREARM_CODES = Object.freeze(['BEFORE_SNAPSHOT_UNREADABLE', 'NOT_READY_TABLES_ABSENT', 'NOT_READY_FUNCTIONS_UNEXPECTED', 'NOT_READY_RPCS_ABSENT', 'NOT_READY_INTERNAL_FUNCTIONS_EXPOSED', 'COHORT_NOT_PRESENT', 'D2_STATE_UNKNOWN', 'D2_STATE_DIFFERS_FROM_APPROVAL', 'D2_EXPECTED_APPLIED', 'D2_DEFINITION_CHANGED', 'BROWSER_DEPENDENCY_UNAVAILABLE'])
const D2_DEF_SHA = '2f8653c2d7a55beb0172139b0232c4124ab6f9c1b9a1ec9c0868dbcde5a0530b'
export function prearmChecks(beforeText, approval) {
  const fail = (code) => { throw new Error(code) }
  let before
  try {
    before = JSON.parse(beforeText)
  } catch {
    fail('BEFORE_SNAPSHOT_UNREADABLE')
  }
  if (!before || typeof before !== 'object') fail('BEFORE_SNAPSHOT_UNREADABLE')
  if (!(Object.values(before.tables_present ?? {}).every(Boolean) && Object.keys(before.tables_present ?? {}).length === 5)) fail('NOT_READY_TABLES_ABSENT')
  const fns = before.fit_trial_functions ?? {}
  if (!(fns.total === 10 && fns.service_role_exec === 8 && fns.anon_or_authenticated_exec === 0)) fail('NOT_READY_FUNCTIONS_UNEXPECTED')
  if (!(Object.keys(fns.rpcs_service_role ?? {}).length === 8 && Object.values(fns.rpcs_service_role).every(Boolean))) fail('NOT_READY_RPCS_ABSENT')
  if (!(Object.keys(fns.internal_not_service_role ?? {}).length === 2 && Object.values(fns.internal_not_service_role).every(Boolean))) fail('NOT_READY_INTERNAL_FUNCTIONS_EXPOSED')
  if (!(before.fit_trial_rows?.records >= 0)) fail('NOT_READY_TABLES_ABSENT')
  if (!(before.cohort_learners_present >= 2)) fail('COHORT_NOT_PRESENT')
  if (typeof before.d2_link_events_allowed !== 'boolean') fail('D2_STATE_UNKNOWN')
  if (before.d2_link_events_allowed !== approval.d2_link_events_allowed) fail('D2_STATE_DIFFERS_FROM_APPROVAL')
  if (before.d2_link_events_allowed !== true) fail('D2_EXPECTED_APPLIED')
  if (before.funnel_check_sha256 !== D2_DEF_SHA) fail('D2_DEFINITION_CHANGED')
  return before
}
