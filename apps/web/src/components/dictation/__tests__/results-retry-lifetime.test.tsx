// apps/web/src/components/dictation/__tests__/results-retry-lifetime.test.tsx
// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/supabase/client', () => ({ createClient: vi.fn() }))

import { StoryAuthGuard } from '@/components/library/story/use-story-auth-guard'
import type { SessionDetail } from '@/lib/dictation/persist'
import { ResultAuthEpoch } from '../result-auth-epoch'
import { missedRetryAllowed } from '../DictationResultsClient'

function setup(owner: string | null = 'actor-a') {
  const detail = { session: { id: 'session-a', userId: owner }, attempts: [] } as unknown as SessionDetail
  const guard = new StoryAuthGuard(owner)
  if (owner) guard.observe({ event: 'KNOWN', userId: owner })
  const scope = { active: true, handedOff: false, detail, guard, authEpoch: 0, guardGeneration: guard.generation }
  const live = { guard, detail: detail as SessionDetail | null }
  return { detail, guard, scope, live }
}

describe('Missed retry result and confirmed-owner lifetime', () => {
  it('permits the exact current active result and confirmed owner only', () => {
    const x = setup()
    expect(missedRetryAllowed(x.scope, x.scope, x.live, 0)).toBe(true)
  })

  it('rejects a checking guard or unknown result owner', () => {
    const x = setup()
    x.guard.recheck({ currentUserId: () => new Promise(() => {}) })
    expect(missedRetryAllowed(x.scope, x.scope, x.live, 0)).toBe(false)
    const unknown = setup(null)
    expect(missedRetryAllowed(unknown.scope, unknown.scope, unknown.live, 0)).toBe(false)
  })

  it('rejects account replacement immediately, before React cleanup', () => {
    const x = setup()
    x.guard.observe({ event: 'SIGNED_IN', userId: 'actor-b' })
    expect(missedRetryAllowed(x.scope, x.scope, x.live, 0)).toBe(false)
    x.guard.observe({ event: 'SIGNED_IN', userId: 'actor-a' })
    expect(missedRetryAllowed(x.scope, x.scope, x.live, 0)).toBe(false)
  })

  it('cannot borrow a newer confirmed guard for the same owner', () => {
    const x = setup()
    const newer = new StoryAuthGuard('actor-a')
    newer.observe({ event: 'KNOWN', userId: 'actor-a' })
    expect(missedRetryAllowed(x.scope, x.scope, { guard: newer, detail: x.detail }, 0)).toBe(false)
  })

  it('rejects A→B→A even if the current owner again matches A', () => {
    const x = setup()
    const epoch = new ResultAuthEpoch()
    epoch.baseline('actor-a')
    epoch.observe({ event: 'SIGNED_IN', userId: 'actor-b' })
    epoch.observe({ event: 'SIGNED_IN', userId: 'actor-a' })
    expect(epoch.gen).toBe(2)
    expect(missedRetryAllowed(x.scope, x.scope, x.live, epoch.gen)).toBe(false)
    const fresh = { ...x.scope, authEpoch: epoch.gen }
    expect(missedRetryAllowed(fresh, fresh, x.live, epoch.gen)).toBe(true)
  })

  it('rejects prior checking-generation callbacks after the same owner becomes confirmed', async () => {
    const x = setup()
    x.guard.recheck({ currentUserId: () => Promise.resolve('actor-a') })
    await Promise.resolve()
    expect(x.guard.status).toBe('same')
    expect(missedRetryAllowed(x.scope, x.scope, x.live, 0)).toBe(false)
    const fresh = { ...x.scope, guardGeneration: x.guard.generation }
    expect(missedRetryAllowed(fresh, fresh, x.live, 0)).toBe(true)
  })

  it('rejects changed content with the same session ID and a removed/replaced result', () => {
    const x = setup()
    const newer = { ...x.detail, attempts: [{ expected: 'new private sentence' }] } as SessionDetail
    expect(missedRetryAllowed(x.scope, x.scope, { ...x.live, detail: newer }, 0)).toBe(false)
    expect(missedRetryAllowed(x.scope, x.scope, { ...x.live, detail: null }, 0)).toBe(false)
  })

  it('rejects callbacks for an earlier render scope, reload or changed return destination', () => {
    const x = setup()
    const replacement = { ...x.scope }
    expect(missedRetryAllowed(x.scope, replacement, x.live, 0)).toBe(false)
    expect(missedRetryAllowed(replacement, replacement, x.live, 0)).toBe(true)
  })

  it('rejects a disposed or unmounted scope even while identity and result still match', () => {
    const x = setup()
    x.scope.active = false
    expect(missedRetryAllowed(x.scope, x.scope, x.live, 0)).toBe(false)
  })
})
