// output/claude-team/r0-trial-account-bridge/pc/harness.tsx
// T-0359 C 격리 PC 하네스 — 실제 TrialLinkConsent · ReadingTrial 을 마운트하고 TrialLinkClient 만 window 제어 대역으로 바꾼다.
//   로그인 · DB · 서버 라우트 없음. ?view=consent | trial-off | trial-on
import { useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { TrialLinkConsent } from '@/components/textfit/TrialLinkConsent'
import { ReadingTrial } from '@/components/textfit/ReadingTrial'
import type { TrialLinkClient, TrialLinkSummary } from '@/lib/textfit/trial-link-contract'

type Op = keyof TrialLinkClient
type W = {
  __CALLS__: Op[]
  /** 연산별 다음 응답 대기열 — 비면 기본 성공 */
  __Q__: Partial<Record<Op, unknown[]>>
  __HOLD__: Partial<Record<Op, boolean>>
  __RELEASE__: (() => void) | null
  __FETCH_CALLS__: string[]
}
const w = window as unknown as W
w.__CALLS__ = []
w.__Q__ = {}
w.__HOLD__ = {}
w.__RELEASE__ = null
w.__FETCH_CALLS__ = []
const realFetch = window.fetch.bind(window)
window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  w.__FETCH_CALLS__.push(String(input))
  return realFetch(input, init)
}) as typeof fetch

const summary: TrialLinkSummary = {
  module: 'fit-reading-trial',
  itemId: 'fit-trial-1' as TrialLinkSummary['itemId'],
  recordCount: 1,
  responseCount: 2,
  firstAt: '2026-11-01T01:00:00.000Z',
  lastAt: '2026-11-01T01:03:00.000Z',
  latestCorrect: true,
  assistance: 'guided',
  consentVersion: 'fit-trial-link-consent/v1',
  scope: 'fit-reading-trial:guided-record:v1',
  pendingExpiresAt: '2026-11-01T01:18:00.000Z',
}
const DEFAULTS: Record<Op, unknown> = {
  record: { ok: true, recordId: 'r-1', recordedAt: '2026-11-01T01:03:00.000Z', version: 1, correct: true, answerKey: { explanation_ko: '해설' }, responseCount: 1, assistance: 'guided' },
  prepare: { ok: true, summary },
  claim: { ok: true, status: 'linked', linkId: 'l-1', linkedAt: '2026-11-01T01:04:00.000Z', recordId: 'r-1', replayed: false },
  decline: { ok: true, status: 'declined' },
  abandon: { ok: true, status: 'abandoned' },
  withdraw: { ok: true, status: 'withdrawn', linkId: 'l-1', withdrawnAt: '2026-11-01T01:10:00.000Z', replayed: false },
  result: {
    ok: true,
    records: [{ recordId: 'r-1', linkId: 'l-1', itemId: 'fit-trial-1', choice: 1, correct: true, responseCount: 2, firstAt: summary.firstAt, lastAt: summary.lastAt, linkedAt: '2026-11-01T01:04:00.000Z', assistance: 'guided', consentVersion: summary.consentVersion }],
  },
}

function op(name: Op) {
  return async () => {
    w.__CALLS__.push(name)
    if (w.__HOLD__[name]) await new Promise<void>((r) => (w.__RELEASE__ = r))
    const q = w.__Q__[name]
    const next = q && q.length ? q.shift() : DEFAULTS[name]
    if (next === 'throw') throw new Error('harness: network')
    return next as never
  }
}
const client: TrialLinkClient = {
  record: op('record'),
  prepare: op('prepare'),
  claim: op('claim'),
  decline: op('decline'),
  abandon: op('abandon'),
  result: op('result'),
  withdraw: (async (linkId: string) => {
    ;(window as unknown as { __WITHDRAW_ARGS__: string[] }).__WITHDRAW_ARGS__ = [...((window as unknown as { __WITHDRAW_ARGS__?: string[] }).__WITHDRAW_ARGS__ ?? []), linkId]
    return op('withdraw')()
  }) as TrialLinkClient['withdraw'],
}

const view = new URLSearchParams(location.search).get('view') ?? 'consent'
/** U02 — 마운트 토글(대기 중 언마운트 검사) */
let mounted = true
const mountSubs = new Set<() => void>()
;(window as unknown as { __SET_MOUNTED__: (v: boolean) => void }).__SET_MOUNTED__ = (v) => {
  mounted = v
  mountSubs.forEach((f) => f())
}
function App() {
  const isMounted = useSyncExternalStore((f) => (mountSubs.add(f), () => mountSubs.delete(f)), () => mounted)
  return (
    <main style={{ maxWidth: 720, margin: '24px auto', padding: '0 24px' }}>
      {view === 'consent' && isMounted && <TrialLinkConsent client={client} />}
      {view === 'trial-off' && <ReadingTrial />}
      {view === 'trial-on' && <ReadingTrial linkEnabled linkClient={client} />}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
