// .vfc-runs/execution-control/reading-goal-live-qa/preparation/lib/driver.mjs
//
// 실제 브라우저 드라이버(T-0384 run 2) — Playwright chromium 으로 실제 C 결합(T-0382 f276ccf0) 화면을 조작한다.
//   결속 근거(추측 없음, source-pin.json 의 blob 으로 고정):
//   - 경로: apps/web/src/app/(main)/library/scripts/page.tsx — <SavedReadingGoalsEntry viewer={goalViewer} /> 를 /library/scripts 에 그린다
//   - 포트: SavedReadingGoalsEntry.readingGoalActionsPort → actions.ts 의 서버 액션 3개
//           loadReadingGoalsAction(expectedOwnerId) · appendReadingGoalAction(expectedOwnerId, req) · readingGoalStatusAction(expectedOwnerId, requestKey)
//           → T-0381 createReadingGoalRepository(호출마다 getUser · expectedOwnerId 비교 · RPC 1회)
//   - 선택자: SavedReadingGoals.tsx 의 section[data-reading-goals] · 버튼 이름 「이 목표 저장하기」「저장」「잠시 멈추기」「다시 시작하기」
//             · ul[aria-label="목표"] > li · 「바뀐 기록」 ol > li
//   - 로그인: tests/e2e/utils/auth.ts attemptLogin 과 같은 일반 비밀번호 폼(input[type=email|password] · button[type=submit]) — 단 재시도 · 상태 파일 재사용 없음
//   서버 액션 식별: 브라우저가 실제로 보낸 POST(Next-Action 머리 · 인자 배열 모양)에서 관측한다. 상태 액션 id 는 load · append 와 같은 클라이언트 청크의
//   나머지 하나로만 정한다(정확히 하나가 아니면 STOP — 추측하지 않는다).
//   출처 허용 목록: 앱 출처 + Supabase 출처만. 그 밖과 분석(/api/analytics/event · posthog · sendBeacon)은 첫 탐색 전에 막는다.
//   원응답 · id · 쿠키 · 토큰은 메모리에서만 비교하고 공개 기록에 싣지 않는다.
import { createHash } from 'node:crypto'

import { isAnalyticsRequest, createAnalyticsBlocker } from './guards.mjs'

export const SELECTORS = Object.freeze({
  section: 'section[data-reading-goals]',
  goalItems: 'ul[aria-label="목표"] > li',
  create: { role: 'button', name: '이 목표 저장하기' },
  confirm: { role: 'button', name: '저장' },
  pause: { role: 'button', name: '잠시 멈추기' },
  resume: { role: 'button', name: '다시 시작하기' },
  login: { email: 'input[type="email"]', password: 'input[type="password"]', submit: 'button[type="submit"]' },
})
export const PAGE_PATH = '/library/scripts'
export const LOGIN_PATH = `/login?next=${encodeURIComponent(PAGE_PATH)}`

const h = (s) => createHash('sha256').update(String(s)).digest('hex')

/** Next 서버 액션 응답(text/x-component) — 줄마다 `<id>:<json>`. 결과 객체(status 또는 state 키)를 찾는다 */
export function parseFlight(text) {
  for (const line of String(text).split('\n')) {
    const m = /^[0-9a-f]+:(.*)$/i.exec(line.trim())
    if (!m) continue
    try {
      const v = JSON.parse(m[1])
      if (v && typeof v === 'object' && !Array.isArray(v) && ('status' in v || 'state' in v)) return v
    } catch {
      /* 다른 줄 */
    }
  }
  return null
}

/** 요청 인자 배열 모양으로 액션을 분류 */
export function classifyAction(args) {
  if (!Array.isArray(args)) return null
  if (args.length === 1 && typeof args[0] === 'string') return 'load'
  if (args.length === 2 && typeof args[0] === 'string' && args[1] && typeof args[1] === 'object') return 'append'
  if (args.length === 2 && typeof args[0] === 'string' && typeof args[1] === 'string') return 'status'
  return null
}

/** 같은 청크 안의 액션 id 들 중 관측한 load · append 를 뺀 나머지가 정확히 하나일 때만 상태 액션 id */
export function deriveStatusActionId(chunks, loadId, appendId) {
  const found = new Set()
  for (const src of chunks) {
    if (!src.includes(loadId) || !src.includes(appendId)) continue
    for (const m of src.matchAll(/["']([0-9a-f]{40,42})["']/g)) if (m[1] !== loadId && m[1] !== appendId) found.add(m[1])
  }
  return found.size === 1 ? [...found][0] : null
}

/**
 * @param o { chromium, appOrigin, supabaseOrigin, accounts: { A: {email,password}, B: {...} }, timeoutMs, minSessionMarginMinutes, now }
 */
export function createBrowserDriver(o) {
  let browser = null
  const ctxs = {}
  const appOrigin = new URL(o.appOrigin).origin
  const sbOrigin = new URL(o.supabaseOrigin).origin
  const T = o.timeoutMs ?? 20_000
  const auth = { refreshGrants: 0, rotation: false }
  /** 같은 빌드의 서버 액션 id — 컨텍스트끼리 공유(B 는 append 를 보내지 않으므로 A 가 관측한 id 를 쓴다) */
  const ids = {}

  async function newContext(account) {
    browser ??= await o.chromium.launch()
    const context = await browser.newContext({ baseURL: appOrigin, viewport: { width: 1280, height: 900 } })
    const blocker = createAnalyticsBlocker()
    const st = { leaked: 0, external: 0, actions: [], chunks: [], owner: null, cookieStart: null, lastLoad: null }
    // ① 첫 탐색 전 — 네트워크 관문 + sendBeacon 가로채기
    await context.addInitScript(() => {
      const w = window
      w.__beaconBlocked = 0
      if (navigator.sendBeacon) navigator.sendBeacon = function () { w.__beaconBlocked++; return true }
    })
    await context.route('**/*', async (route) => {
      const req = route.request()
      const url = req.url()
      const origin = new URL(url).origin
      if (isAnalyticsRequest(url)) {
        if (!blocker.onRequest(url)) st.leaked++
        return route.abort('blockedbyclient')
      }
      if (origin !== appOrigin && origin !== sbOrigin) {
        st.external++
        return route.abort('blockedbyclient')
      }
      if (origin === sbOrigin && /\/auth\/v1\/token/.test(url) && /grant_type=refresh_token/.test(url)) auth.refreshGrants++
      return route.continue()
    })
    blocker.arm()
    const page = await context.newPage()
    page.on('framenavigated', (f) => {
      if (f === page.mainFrame()) blocker.onNavigate()
    })
    page.on('response', async (res) => {
      const req = res.request()
      try {
        if (req.resourceType() === 'script' && new URL(req.url()).origin === appOrigin) st.chunks.push(await res.text())
        const id = req.headers()['next-action']
        if (req.method() !== 'POST' || !id) return
        const args = JSON.parse(req.postData() ?? 'null')
        const kind = classifyAction(args)
        if (!kind) return
        ids[kind] = id
        st.owner ??= args[0]
        const entry = { kind, args, ok: res.ok(), body: null }
        entry.body = parseFlight(await res.text().catch(() => ''))
        st.actions.push(entry)
      } catch {
        /* 관측 실패는 결과를 만들지 않는다 — 아래 대기가 unconfirmed 로 본다 */
      }
    })
    page.on('requestfailed', (req) => {
      const id = req.headers()['next-action']
      if (req.method() === 'POST' && id) {
        try {
          const args = JSON.parse(req.postData() ?? 'null')
          const kind = classifyAction(args)
          if (kind) st.actions.push({ kind, args, ok: false, body: null })
        } catch {
          /* 무시 */
        }
      }
    })

    const authCookie = async () => (await context.cookies(appOrigin)).filter((c) => /^sb-[a-z0-9]+-auth-token/.test(c.name)).map((c) => c.value).join('|')
    const waitAction = async (kind, from) => {
      const t0 = Date.now()
      while (Date.now() - t0 < T) {
        const hit = st.actions.slice(from).find((x) => x.kind === kind)
        if (hit) return hit
        await page.waitForTimeout(50)
      }
      return null
    }
    const sendsSince = (kind, from) => st.actions.slice(from).filter((x) => x.kind === kind).length
    const loadNow = async (from) => {
      const r = await waitAction('load', from)
      const b = r?.body
      if (!r || !r.ok || !b || typeof b.state !== 'string') return { state: 'unavailable', goals: [], history: [] }
      st.lastLoad = b
      return { state: b.state, goals: Array.isArray(b.goals) ? b.goals : [], history: Array.isArray(b.history) ? b.history : [] }
    }
    const write = async (kind, click) => {
      const from = st.actions.length
      await click()
      const r = await waitAction('append', from)
      await page.waitForTimeout(300) // 같은 프레임 중복 전송 관측 창
      const attempted = sendsSince('append', from)
      const b = r?.body
      const outcome = !r ? 'unconfirmed' : !r.ok || !b || typeof b.status !== 'string' ? 'unconfirmed' : b.status
      return { outcome, sends: attempted, goalId: b?.revision?.goalId ?? null, requestKey: r?.args?.[1]?.requestKey ?? null, kind }
    }
    const btn = (s, scope) => (scope ?? page).getByRole(s.role, { name: s.name, exact: true })

    const c = {
      account,
      blocker,
      unblockedAnalytics: () => st.leaked,
      externalBlocked: () => st.external,
      close: async () => {
        await context.close()
      },
      freshLogin: async () => {
        const cred = o.accounts?.[account]
        if (!cred?.email || !cred?.password) return false
        await page.goto(LOGIN_PATH)
        await page.fill(SELECTORS.login.email, cred.email)
        await page.fill(SELECTORS.login.password, cred.password)
        await page.click(SELECTORS.login.submit)
        try {
          await page.waitForURL((u) => u.pathname === PAGE_PATH, { timeout: T })
        } catch {
          return false
        }
        st.cookieStart = h(await authCookie())
        return true
      },
      sessionMarginMinutes: async () => {
        for (const ck of await context.cookies(appOrigin)) {
          if (!/^sb-[a-z0-9]+-auth-token/.test(ck.name)) continue
          try {
            const raw = decodeURIComponent(ck.value).replace(/^base64-/, '')
            const j = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'))
            if (typeof j.expires_at === 'number') return Math.floor((j.expires_at * 1000 - Date.now()) / 60_000)
          } catch {
            /* 다음 쿠키 */
          }
        }
        return null
      },
      navigate: async () => {
        /* 로그인 next 가 이미 PAGE_PATH 로 데려왔다 — 추가 탐색 없음 */
      },
      load: async () => loadNow(0),
      reload: async () => {
        const from = st.actions.length
        await page.reload()
        return loadNow(from)
      },
      create: async () => {
        await btn(SELECTORS.create).click({ timeout: T })
        return write('create', () => btn(SELECTORS.confirm, page.getByRole('group', { name: '목표 저장 확인' })).click({ timeout: T }))
      },
      pause: async () => write('pause', () => btn(SELECTORS.pause).click({ timeout: T })),
      resume: async () => write('resume', () => btn(SELECTORS.resume).click({ timeout: T })),
      /** 같은 출처 · B 쿠키로 실제 상태 액션을 한 번 — id 는 관측 · 청크에서만 */
      statusByRequestKey: async (requestKey) => {
        const id = ids.status ?? (ids.load && ids.append ? deriveStatusActionId(st.chunks, ids.load, ids.append) : null)
        if (!id || !st.owner) return { status: 'action_unresolved' }
        const text = await page.evaluate(
          async ([path, actionId, body]) => {
            try {
              const r = await fetch(path, { method: 'POST', headers: { 'Next-Action': actionId, Accept: 'text/x-component', 'Content-Type': 'text/plain;charset=UTF-8' }, body })
              return r.ok ? await r.text() : null
            } catch {
              return null
            }
          },
          [PAGE_PATH, id, JSON.stringify([st.owner, requestKey])],
        )
        const b = text == null ? null : parseFlight(text)
        return b && typeof b.status === 'string' ? { status: b.status } : { status: 'unavailable' }
      },
      displayContainsForeign: async () => {
        const shown = await page.locator(SELECTORS.goalItems).count()
        return shown !== (st.lastLoad?.goals?.length ?? 0)
      },
      /** 이 컨텍스트의 append 를 받기 전 모든 액션 결과 · 자기 원장 행 수 */
      ownLedgerCount: () => (Array.isArray(st.lastLoad?.history) ? st.lastLoad.history.length : null),
      endAuth: async () => {
        if (st.cookieStart && h(await authCookie()) !== st.cookieStart) auth.rotation = true
      },
    }
    ctxs[account] = c
    return c
  }

  return {
    pagePath: PAGE_PATH,
    sourceActual: o.sourceActual,
    newContext,
    ledgerCounts: async () => {
      const a = await ctxs.A.reload()
      const b = await ctxs.B.reload()
      return { A: a.state === 'own' ? a.history.length : NaN, B: b.state === 'own' ? b.history.length : NaN }
    },
    authObservations: () => ({ refreshObserved: auth.refreshGrants > 0, tokenRotationObserved: auth.rotation, refreshGrantRequests: auth.refreshGrants }),
    endAuth: async () => {
      for (const c of Object.values(ctxs)) await c.endAuth()
    },
    dispose: async () => {
      await browser?.close()
    },
  }
}
