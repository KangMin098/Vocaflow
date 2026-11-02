// D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/r0-trial-link-pilot-prep/collector.pilot.mjs
// R0-TRIAL-LINK-LOOPBACK-PILOT-20261101-2D3E3440-ISOLATED — 네트워크 정책 · 예산 계수기(순수 함수). run.pilot.mjs 가 쓴다.
// PREPARED ONLY. 기록은 닫힌 코드 · 수 · 불리언만 — URL 쿼리 · 본문 · 쿠키 · 토큰 · 사용자 식별자를 담지 않는다.
import { createHash } from 'node:crypto'

export const sha = (v) => createHash('sha256').update(v).digest('hex')

/** 닫힌 차단 · 중단 코드 */
export const CODES = Object.freeze([
  'AUTH_OUTSIDE_EXACT_BUDGET',
  'AUTH_REFRESH_BLOCKED',
  'AUTH_OTHER_BLOCKED',
  'BACKEND_WRITE_BLOCKED',
  'EVENT_NOT_ALLOWED',
  'EVENT_OVER_BUDGET',
  'EVENT_BAD_BODY',
  'EXTERNAL_BLOCKED',
  'TRIAL_API_OVER_BUDGET',
  'OUT_OF_SCOPE_BLOCKED',
  'PRE_ARM_BLOCKED',
])

/** 이벤트 예산 — D2 적용 여부에 따라 고정 */
export function eventBudget(d2Applied) {
  const base = { fit_viewed: 1, fit_trial_opened: 1, fit_trial_answered: 1 }
  return d2Applied
    ? { ...base, fit_trial_link_opened: 2, 'fit_trial_link_action:claim': 1, 'fit_trial_link_action:withdraw': 1, max_total: 7 }
    : { ...base, max_total: 3 }
}

/** /api/fit/trial 호출 예산 — 키는 「메서드 op 행위자」 */
export const TRIAL_API_BUDGET = Object.freeze({
  'POST record anon': 1,
  'POST prepare A': 1,
  'POST claim A': 1,
  'POST withdraw A': 1,
  'POST withdraw B': 1,
  'GET result A': 2,
  'GET result B': 1,
})

/**
 * 정책 판정기. decide(req) → { action: 'continue' | 'abort', code? , count? }
 * req = { origin, pathname, method, grantType, eventBody, actor, trialOp }
 *   actor: 이 요청을 낸 브라우저 문맥('anon' | 'A' | 'B') — run 이 문맥별로 넘긴다
 *   authExpect: run 이 로그인 직전에만 세우는 「이 행위자의 password grant 1회 허용」 표식
 */
export function createPolicy({ pilotOrigin, backendOrigin, d2Applied }) {
  const budget = eventBudget(d2Applied)
  const counts = {
    events: {},
    events_total: 0,
    trial_api: {},
    auth_password_grants: { A: 0, B: 0 },
    blocked: {},
  }
  let authExpect = null
  /** F01 — 1회 표식이 생기기 전에는 쓰기 가능 요청을 모두 막는다(이벤트 · 체험 API · Auth token · 백엔드 쓰기) */
  let armed = false
  const block = (code) => {
    counts.blocked[code] = (counts.blocked[code] ?? 0) + 1
    return { action: 'abort', code }
  }
  return {
    counts,
    budget,
    arm() {
      armed = true
    },
    get armed() {
      return armed
    },
    expectLogin(actor) {
      authExpect = actor
    },
    decide({ origin, pathname, method, grantType, eventBody, actor, trialOp }) {
      if (!armed) {
        const writeCapable =
          (origin === backendOrigin && (pathname.startsWith('/auth/v1/token') || !['GET', 'HEAD'].includes(method))) ||
          (origin === pilotOrigin && (pathname === '/api/analytics/event' || pathname === '/api/fit/trial' || !['GET', 'HEAD'].includes(method)))
        if (writeCapable) return block('PRE_ARM_BLOCKED')
      }
      // ── Supabase Auth ──
      if (origin === backendOrigin && pathname.startsWith('/auth/v1/')) {
        if (pathname === '/auth/v1/token' && method === 'POST') {
          if (grantType === 'refresh_token') return block('AUTH_REFRESH_BLOCKED')
          if (grantType !== 'password' || !authExpect || authExpect !== actor || counts.auth_password_grants[actor] !== 0) return block('AUTH_OUTSIDE_EXACT_BUDGET')
          counts.auth_password_grants[actor] = 1
          authExpect = null
          return { action: 'continue' }
        }
        if (pathname === '/auth/v1/user' && method === 'GET') return { action: 'continue' }
        return block('AUTH_OTHER_BLOCKED') // logout · signup · recover · otp · user update · revoke
      }
      // ── Supabase REST/RPC from the browser: reads only ──
      if (origin === backendOrigin) return method === 'GET' || method === 'HEAD' ? { action: 'continue' } : block('BACKEND_WRITE_BLOCKED')
      // ── everything that is not the pilot server is external (PostHog · fonts · CDNs) ──
      if (origin !== pilotOrigin) return block('EXTERNAL_BLOCKED')
      // ── analytics receiver: allowlist + exact budget ──
      if (pathname === '/api/analytics/event') {
        if (method !== 'POST') return block('OUT_OF_SCOPE_BLOCKED')
        const name = eventBody?.name
        if (typeof name !== 'string') return block('EVENT_BAD_BODY')
        const key = name === 'fit_trial_link_action' ? `${name}:${eventBody?.props?.action}` : name
        if (!(key in budget) || key === 'max_total') return block('EVENT_NOT_ALLOWED')
        if ((counts.events[key] ?? 0) >= budget[key] || counts.events_total >= budget.max_total) return block('EVENT_OVER_BUDGET')
        counts.events[key] = (counts.events[key] ?? 0) + 1
        counts.events_total += 1
        return { action: 'continue' }
      }
      // ── the trial API: exact per-actor budget ──
      if (pathname === '/api/fit/trial') {
        const key = `${method} ${method === 'GET' ? 'result' : trialOp} ${actor}`
        if (!(key in TRIAL_API_BUDGET) || (counts.trial_api[key] ?? 0) >= TRIAL_API_BUDGET[key]) return block('TRIAL_API_OVER_BUDGET')
        counts.trial_api[key] = (counts.trial_api[key] ?? 0) + 1
        return { action: 'continue' }
      }
      // ── pages and static assets on the pilot origin: GET/HEAD only, no server actions ──
      if (method === 'GET' || method === 'HEAD') {
        if (['/fit', '/fit/link', '/login'].includes(pathname) || pathname.startsWith('/_next/') || /\.(?:css|js|woff2?|png|jpg|webp|svg|ico|json|txt)$/.test(pathname)) return { action: 'continue' }
      }
      return block('OUT_OF_SCOPE_BLOCKED')
    },
  }
}

/** 최종 예산 판정 — 정확 일치(초과 · 미달 모두 실패) */
export function budgetsExact(counts, budget) {
  const ev = Object.entries(budget).filter(([k]) => k !== 'max_total').every(([k, n]) => (counts.events[k] ?? 0) === n)
  const api = Object.entries(TRIAL_API_BUDGET).every(([k, n]) => (counts.trial_api[k] ?? 0) === n)
  const auth = counts.auth_password_grants.A === 1 && counts.auth_password_grants.B === 1
  return { events_exact: ev && counts.events_total === budget.max_total, trial_api_exact: api, auth_exact: auth }
}

const lf = (s) => s.replace(/\r\n/g, '\n')
/** F03 — 서빙 산출물의 인라인 소스맵(sourcesContent)에서 rel 로 끝나는 원본들 */
export function compiledSources(text, rel) {
  const suffix = '/' + rel.replace(/^apps\/web\//, '')
  const found = []
  for (const m of text.matchAll(/sourceMappingURL=data:application\/json[^,]*;base64,([A-Za-z0-9+/=]+)/g)) {
    let map
    try {
      map = JSON.parse(Buffer.from(m[1], 'base64').toString('utf8'))
    } catch {
      continue
    }
    for (let i = 0; i < (map.sources ?? []).length; i++) {
      const source = String(map.sources[i]).replaceAll('\\', '/').split('?')[0]
      if (source.endsWith(suffix) && typeof map.sourcesContent?.[i] === 'string') found.push(map.sourcesContent[i])
    }
  }
  return found
}
/** 산출물 하나가 rel 들을 모두 담고, 담긴 원본이 디스크 원본(LF 정규화)과 모두 같은가 */
export function attestServed(artifactText, rels, diskText) {
  return rels.map((rel) => {
    const expected = sha(lf(diskText(rel)))
    const observed = [...new Set(compiledSources(artifactText, rel).map((s) => sha(lf(s))))]
    return { source_path: rel, expected_sha256: expected, observed_sha256: observed, pass: observed.length > 0 && observed.every((h) => h === expected) }
  })
}
