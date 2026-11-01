// output/claude-team/r0-trial-link-pilot-r2-prep/packet/preflight-stages.mjs
//
// T-0374 P1 — 파일럿 브라우저 사전 점검을 닫힌 단계로 나눈다. run.r2.mjs 와 합성 시험이 같은 코드를 쓴다.
//   단계: browser_launch → context_create → probe_navigate → probe_cookie_set_read_remove
//   단계마다 기한이 있고, 실패는 안전한 분류 하나로만 남는다: timeout · security · cookie_rejected · browser_unavailable · unexpected
//   기록에는 단계 · 분류 · 0/무장 해제 계수만 — 브라우저 오류 원문 · 경로 · 쿠키 값 · 토큰 · ID 는 담지 않는다.
//
// 탐침: 정확한 출처의 고유 경로 GET 하나를 Playwright 가 빈 text/html 로 직접 채운다(앱 코드 실행 없음).
//   그 밖의 모든 요청은 끊는다. 그 문서에서 전용 시험 쿠키를 쓰고 · 읽고 · 지운다.
import { randomBytes } from 'node:crypto'

export const STAGES = Object.freeze(['browser_launch', 'context_create', 'probe_navigate', 'probe_cookie_set_read_remove'])
export const ERROR_CLASSES = Object.freeze(['timeout', 'security', 'cookie_rejected', 'browser_unavailable', 'unexpected'])
export const PROBE_COOKIE = '__Host-vf-pilot-probe'

/** 무장 전 계수 — 사전 점검이 끝나기 전에는 항상 이 값이어야 한다 */
export const DISARMED_COUNTERS = Object.freeze({
  armed: false,
  marker_written: false,
  events_total: 0,
  trial_api_calls: 0,
  auth_password_grants: Object.freeze({ A: 0, B: 0 }),
})

class StageTimeout extends Error {
  constructor() {
    super('stage timeout')
    this.name = 'StageTimeout'
  }
}
class CookieRejected extends Error {
  constructor() {
    super('cookie rejected')
    this.name = 'CookieRejected'
  }
}

/** 원문을 남기지 않고 분류 하나로 접는다 */
export function classifyError(stage, err) {
  const name = err && typeof err === 'object' ? String(err.name ?? '') : ''
  if (name === 'StageTimeout' || name === 'TimeoutError') return 'timeout'
  if (name === 'CookieRejected') return 'cookie_rejected'
  if (name === 'SecurityError') return 'security'
  if (stage === 'browser_launch') return 'browser_unavailable'
  return 'unexpected'
}

function withTimeout(promise, ms, setTimer = setTimeout, clearTimer = clearTimeout) {
  let t
  const timer = new Promise((_, reject) => {
    t = setTimer(() => reject(new StageTimeout()), ms)
  })
  return Promise.race([promise, timer]).finally(() => clearTimer(t))
}

/** 브라우저 안에서 실행 — SecurityError 는 이름만 돌려준다(원문 없음) */
function cookieProbeInPage(name) {
  try {
    document.cookie = `${name}=1; Secure; Path=/; SameSite=Lax`
    const read = document.cookie.split('; ').includes(`${name}=1`)
    document.cookie = `${name}=; Secure; Path=/; SameSite=Lax; Max-Age=0`
    const removed = !document.cookie.split('; ').some((c) => c.startsWith(`${name}=`))
    return { error: null, read, removed }
  } catch (e) {
    return { error: e && e.name === 'SecurityError' ? 'SecurityError' : 'other', read: false, removed: false }
  }
}

/**
 * 사전 점검 실행. 성공하면 { ok: true, browser, context, page } — 호출자가 이어서 쓴다(아직 무장 전).
 * 실패하면 { ok: false, stage, error_class } 이고 만든 브라우저는 닫는다.
 * persist(record) 는 단계마다 불린다 — record 는 닫힌 값만.
 */
export async function runPreflightStages({ chromium, origin, timeoutMs = 20000, persist = () => {}, launchOptions = { headless: true }, contextOptions = {} }) {
  const probePath = `/__vf-pilot-probe-${randomBytes(8).toString('hex')}`
  const probeUrl = new URL(probePath, origin).toString()
  const rows = []
  const save = (stage, status, error_class = null) => {
    rows.push({ stage, status, error_class })
    persist({ preflight_stages: rows.map((r) => ({ ...r })), counters: { ...DISARMED_COUNTERS, auth_password_grants: { A: 0, B: 0 } } })
  }
  let browser = null
  let context = null
  let page = null
  let stage = STAGES[0]
  const fail = async (err) => {
    const error_class = classifyError(stage, err)
    save(stage, 'fail', error_class)
    if (browser) await browser.close().catch(() => {})
    return { ok: false, stage, error_class }
  }
  try {
    stage = 'browser_launch'
    // 네이티브 기한(Playwright launch timeout)이 1차 경계다. 바깥 기한은 보조 안전망 — 그 뒤 늦게 성공한 브라우저는 반드시 닫는다(고아 방지)
    const launching = chromium.launch({ ...launchOptions, timeout: timeoutMs })
    try {
      browser = await withTimeout(launching, timeoutMs + 1000)
    } catch (e) {
      launching.then((late) => late?.close?.()).catch(() => {})
      throw e
    }
    save(stage, 'pass')

    stage = 'context_create'
    context = await withTimeout(browser.newContext(contextOptions), timeoutMs)
    // 완전 차단: 탐침 URL 하나만 빈 text/html 로 채우고 나머지는 모두 끊는다
    await withTimeout(
      context.route('**/*', (route) => {
        if (route.request().url() === probeUrl && route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'text/html', body: '' })
        return route.abort('blockedbyclient')
      }),
      timeoutMs,
    )
    save(stage, 'pass')

    stage = 'probe_navigate'
    page = await withTimeout(context.newPage(), timeoutMs)
    const res = await withTimeout(page.goto(probeUrl, { waitUntil: 'load' }), timeoutMs)
    if (!res || res.status() !== 200 || new URL(page.url()).origin !== new URL(origin).origin) throw new Error('probe not served')
    save(stage, 'pass')

    stage = 'probe_cookie_set_read_remove'
    const r = await withTimeout(page.evaluate(cookieProbeInPage, PROBE_COOKIE), timeoutMs)
    if (r?.error === 'SecurityError') {
      const e = new Error('security')
      e.name = 'SecurityError'
      throw e
    }
    if (r?.error) throw new Error('cookie probe error')
    // 지우기 실패도 거부로 본다 — 남은 시험 쿠키를 성공으로 넘기지 않는다
    if (!r?.read || !r?.removed) throw new CookieRejected()
    // 탐침 전용 catch-all route 를 걷어 낸 뒤에만 넘긴다 — 원래의 무장 해제 수집기가 이어받는다(0 → wx 표식 → 무장 → 첫 쓰기 순서 불변)
    await withTimeout(context.unroute('**/*'), timeoutMs)
    save(stage, 'pass')
    return { ok: true, browser, context, page, stages: rows }
  } catch (err) {
    return fail(err)
  }
}

/**
 * 표식 · 무장 · 첫 쓰기 순서 고정. preflights 가 모두 통과해야만 writeMarker → arm → firstWrite 가 불린다.
 * 하나라도 실패하면 셋 다 부르지 않는다.
 */
export async function gatedStart({ preflights, writeMarker, arm, firstWrite }) {
  for (const p of preflights) {
    const r = await p()
    if (!r || r.ok !== true) return { started: false }
  }
  await writeMarker()
  await arm()
  await firstWrite()
  return { started: true }
}
