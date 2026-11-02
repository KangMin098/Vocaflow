// apps/web/src/components/dictation/__tests__/results-retry-one-missed.test.tsx
// @vitest-environment node
// T-0419 — 문항별 결과 행의 「이 문항만 다시」: 틀림·건너뜀 행에만 · 원 문항 그대로 하나 · 기존 계정 봉투/from/설정 경로 · 넘김은 전체 1회.
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))

import { StoryAuthGuard } from '@/components/library/story/use-story-auth-guard'
import type { SessionDetail } from '@/lib/dictation/persist'
import { dictationFrom, withDictationFrom } from '@/lib/dictation/return'
import { MISSED_RETRY_HREF, MISSED_RETRY_KEY, missedRetryPayload, readMissedRetry, stashMissedRetry } from '@/lib/dictation/retry-missed'
import { ResultAuthEpoch } from '../result-auth-epoch'
import { DictationAttemptRows, handOffMissedRetry, oneMissedRetryPayload } from '../DictationResultsClient'

const BUNDLED = 'She opened the door. Then she waited, quietly.'
type Attempt = SessionDetail['attempts'][number]
const att = (itemIdx: number, expected: string, accuracy: number, skipped = false, userInput: string | null = 'x'): Attempt =>
  ({ itemIdx, expected, accuracy, skipped, userInput, wordResults: [], errorTags: [] }) as unknown as Attempt

function makeDetail(owner = 'actor-a', attempts?: Attempt[]): SessionDetail {
  return {
    session: { id: 'session-a', userId: owner, title: 'Controlled story' },
    attempts: attempts ?? [att(0, 'The sun rose.', 100), att(1, `  ${BUNDLED} `, 62), att(2, 'Birds sang loudly.', 0, true, null)],
  } as unknown as SessionDetail
}

class MemoryStorage {
  map = new Map<string, string>()
  fail = false
  setItem(k: string, v: string) { if (this.fail) throw new Error('quota'); this.map.set(k, v) }
  getItem(k: string) { return this.map.get(k) ?? null }
  removeItem(k: string) { this.map.delete(k) }
}
let storage: MemoryStorage
beforeEach(() => {
  storage = new MemoryStorage()
  ;(globalThis as unknown as { window: unknown }).window = { sessionStorage: storage }
})
afterEach(() => { delete (globalThis as unknown as { window?: unknown }).window })

function harness(detail = makeDetail()) {
  const guard = new StoryAuthGuard(detail.session.userId)
  guard.observe({ event: 'KNOWN', userId: detail.session.userId as string })
  const epoch = new ResultAuthEpoch()
  epoch.baseline(detail.session.userId as string)
  const scope = { active: true, handedOff: false, detail, guard, authEpoch: epoch.gen, guardGeneration: guard.generation }
  const state = { current: scope, live: { guard, detail: detail as SessionDetail | null } }
  const nav: string[] = []
  const from = dictationFrom('/text/t-9?mode=read&unit=2#s3')
  const run = (payload: ReturnType<typeof missedRetryPayload>, s = scope) => handOffMissedRetry({
    scope: s,
    currentScope: () => state.current,
    live: () => state.live,
    authEpoch: () => epoch.gen,
    ownerId: detail.session.userId,
    payload,
    stash: stashMissedRetry,
    navigate: (href) => nav.push(href),
    href: withDictationFrom(MISSED_RETRY_HREF, from),
  })
  return { detail, guard, epoch, scope, state, nav, run, from }
}

describe('oneMissedRetryPayload — 원 문항 하나를 그대로', () => {
  it('selecting bundled item1 hands off only item1, intact (outer trim only, not split)', () => {
    const d = makeDetail()
    expect(oneMissedRetryPayload(d, d.attempts[1])).toEqual({ title: 'Controlled story · 틀린 문항 다시', items: [BUNDLED] })
  })
  it('selecting skipped item2 does not include item1', () => {
    const d = makeDetail()
    expect(oneMissedRetryPayload(d, d.attempts[2])?.items).toEqual(['Birds sang loudly.'])
  })
  it('correct or blank rows cannot start', () => {
    const d = makeDetail('actor-a', [att(0, 'Fine.', 100), att(1, '   ', 20)])
    expect(oneMissedRetryPayload(d, d.attempts[0])).toBeNull()
    expect(oneMissedRetryPayload(d, d.attempts[1])).toBeNull()
  })
  it('unknown or different identity yields no payload (same itemIdx from another snapshot, absent itemIdx, no detail)', () => {
    const d = makeDetail()
    const other = makeDetail()
    expect(oneMissedRetryPayload(d, other.attempts[1])).toBeNull()
    expect(oneMissedRetryPayload(d, att(7, 'Not in record.', 0))).toBeNull()
    expect(oneMissedRetryPayload(null, d.attempts[1])).toBeNull()
  })
  it('identical expected strings follow the existing canonical trim/dedup (one item)', () => {
    const d = makeDetail('actor-a', [att(0, 'Same line.', 40), att(1, ' Same line. ', 30)])
    expect(oneMissedRetryPayload(d, d.attempts[1])?.items).toEqual(['Same line.'])
    expect(missedRetryPayload('Controlled story', d.attempts)?.items).toEqual(['Same line.'])
  })
})

describe('handOffMissedRetry — owner envelope, from, one navigation', () => {
  it('stashes owner-bound envelope with only item1 and preserves nested from', () => {
    const h = harness()
    expect(h.run(oneMissedRetryPayload(h.detail, h.detail.attempts[1]))).toBe('navigated')
    expect(h.nav).toEqual(['/dictate/setup?retry=missed&from=%2Ftext%2Ft-9%3Fmode%3Dread%26unit%3D2%23s3'])
    expect(readMissedRetry('actor-a')?.items).toEqual([BUNDLED])
    expect(readMissedRetry('actor-b')).toBeNull()
  })
  it('repeated activation across row and all-missed actions gives one successful handoff', () => {
    const h = harness()
    expect(h.run(oneMissedRetryPayload(h.detail, h.detail.attempts[1]))).toBe('navigated')
    expect(h.run(oneMissedRetryPayload(h.detail, h.detail.attempts[1]))).toBe('rejected')
    expect(h.run(oneMissedRetryPayload(h.detail, h.detail.attempts[2]))).toBe('rejected')
    expect(h.run(missedRetryPayload(h.detail.session.title, h.detail.attempts))).toBe('rejected')
    expect(h.nav).toHaveLength(1)
    expect(readMissedRetry('actor-a')?.items).toEqual([BUNDLED])
  })
  it('stash failure: no navigation, no envelope; explicit same-item retry then succeeds once', () => {
    const h = harness()
    storage.fail = true
    expect(h.run(oneMissedRetryPayload(h.detail, h.detail.attempts[1]))).toBe('failed')
    expect(h.nav).toHaveLength(0)
    expect(storage.getItem(MISSED_RETRY_KEY)).toBeNull()
    storage.fail = false
    expect(h.run(oneMissedRetryPayload(h.detail, h.detail.attempts[1]))).toBe('navigated')
    expect(h.nav).toHaveLength(1)
  })
  it('no payload yields no handoff', () => {
    const h = harness()
    expect(h.run(null)).toBe('rejected')
    expect(h.nav).toHaveLength(0)
    expect(storage.getItem(MISSED_RETRY_KEY)).toBeNull()
  })
  it('account A→B→A invalidates the old action', () => {
    const h = harness()
    h.epoch.observe({ event: 'SIGNED_IN', userId: 'actor-b' })
    h.guard.observe({ event: 'SIGNED_IN', userId: 'actor-b' })
    h.epoch.observe({ event: 'SIGNED_IN', userId: 'actor-a' })
    h.guard.observe({ event: 'SIGNED_IN', userId: 'actor-a' })
    expect(h.run(oneMissedRetryPayload(h.detail, h.detail.attempts[1]))).toBe('rejected')
    expect(h.nav).toHaveLength(0)
    expect(storage.getItem(MISSED_RETRY_KEY)).toBeNull()
  })
  it('new result/props (replaced scope) or unmount invalidates the old action and cannot replace a new envelope', () => {
    const h = harness()
    const payload = oneMissedRetryPayload(h.detail, h.detail.attempts[1])
    const newer = makeDetail('actor-a', [att(0, 'New private sentence.', 10)])
    stashMissedRetry('actor-a', { title: 'new', items: ['New private sentence.'] })
    h.state.live = { guard: h.guard, detail: newer }
    h.state.current = { ...h.scope, detail: newer }
    expect(h.run(payload)).toBe('rejected')
    expect(readMissedRetry('actor-a')?.items).toEqual(['New private sentence.'])
    const u = harness()
    u.scope.active = false
    expect(u.run(oneMissedRetryPayload(u.detail, u.detail.attempts[1]))).toBe('rejected')
    expect(u.nav).toHaveLength(0)
  })
  it('late invalidation during stash (scope replaced after stash) does not navigate', () => {
    const h = harness()
    const res = handOffMissedRetry({
      scope: h.scope, currentScope: () => h.state.current, live: () => h.state.live, authEpoch: () => h.epoch.gen,
      ownerId: 'actor-a', payload: oneMissedRetryPayload(h.detail, h.detail.attempts[1]),
      stash: (o, p) => { const ok = stashMissedRetry(o, p); h.scope.active = false; return ok },
      navigate: (href) => h.nav.push(href), href: MISSED_RETRY_HREF,
    })
    expect(res).toBe('rejected')
    expect(h.nav).toHaveLength(0)
  })
})

describe('DictationAttemptRows — row action rendering', () => {
  const d = makeDetail()
  const render = (reviewEnabled: boolean, failedIdx: number | null = null, withAction = true) =>
    renderToString(<DictationAttemptRows attempts={d.attempts} reviewEnabled={reviewEnabled} voiceAvailable onRetryOne={withAction ? () => {} : undefined} retryOneFailedIdx={failedIdx} />)
  const buttons = (html: string) => html.match(/<button[^>]*data-testid="attempt-retry-one"[^>]*>/g) ?? []

  it('renders a labelled 44px focus-visible button only on missed rows while review is permitted', () => {
    const html = render(true)
    const b = buttons(html)
    expect(b).toHaveLength(2)
    expect(b[0]).toContain('aria-label="2번 문항만 다시 받아쓰기"')
    expect(b[1]).toContain('aria-label="3번 문항만 다시 받아쓰기"')
    for (const x of b) {
      expect(x).toContain('type="button"')
      expect(x).toContain('min-h-[44px]')
      expect(x).toContain('focus-visible:ring-2')
      expect(x).not.toContain('disabled')
    }
    expect(html).toContain('이 문항만 다시')
  })
  it('renders none when review is not permitted or no action is provided', () => {
    expect(buttons(render(false))).toHaveLength(0)
    expect(buttons(render(true, null, false))).toHaveLength(0)
  })
  it('shows an honest status only at the failed row with explicit retry', () => {
    const html = render(true, 1)
    expect(html.match(/data-testid="attempt-retry-one-status"/g)).toHaveLength(1)
    const status = html.match(/<p[^>]*id="attempt-retry-one-status-1"[^>]*>(.*?)<\/p>/)?.[0] ?? ''
    expect(status).toContain('role="status"')
    expect(status).toContain('이 문항 다시 받아쓰기를 준비하지 못했어요')
    expect(status).not.toContain('저장했')
    expect(buttons(html)[0]).toContain('aria-describedby="attempt-retry-one-status-1"')
    expect(buttons(html)[1]).not.toContain('aria-describedby')
  })
  it('does not split or paraphrase the item text in the row', () => {
    expect(render(true)).toContain(BUNDLED)
  })
})
