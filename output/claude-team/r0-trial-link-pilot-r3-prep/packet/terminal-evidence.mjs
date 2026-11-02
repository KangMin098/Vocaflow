// output/claude-team/r0-trial-link-pilot-r3-prep/packet/terminal-evidence.mjs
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

/** 멈춘 단계 이후 단계 목록 — NOT_RUN */
export function notRunAfter(stopPhase) {
  const i = FLOW.indexOf(stopPhase)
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
  proof.flow = { stopped_at: stopped ? (proof.stop?.phase ?? 'UNKNOWN') : null, not_run: stopped ? notRunAfter(proof.stop?.phase) : [] }
  return proof
}
