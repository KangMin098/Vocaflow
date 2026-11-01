// apps/web/src/components/spellforge/__tests__/completion-retype.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const h = vi.hoisted(() => ({ score: vi.fn() }))
vi.mock('@/lib/scores/record-score', () => ({ useRecordGameScore: h.score }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }), usePathname: () => '/spellforge/play' }))
import { MissedWordRow, SpellForgeCompletion } from '../SpellForgeCompletion'

const miss = { word: { id: 'w1', text: 'Resilient', meaning: '회복력 있는' }, kind: 'retried' as const, firstError: 'resilent', vaultSearchHref: '/wordvault/browse?q=Resilient' }
const retypeSession = { key: 'session-a', available: true, canRetype: () => true }
beforeEach(() => { h.score.mockClear(); vi.useFakeTimers().setSystemTime(new Date('2026-11-01T03:00:00Z')) })
afterEach(() => { vi.useRealTimers() })

describe('composed completion optional retype', () => {
  it('keeps old spelling/first-error/vault reveal hidden, with an additional initially collapsed scratch opener', () => {
    const html = renderToStaticMarkup(<ul><MissedWordRow miss={miss} retypeSession={retypeSession} /></ul>)
    expect(html).toContain('철자 확인')
    expect(html).toContain('뜻 보고 다시 써보기')
    expect(html).not.toContain('resilent')
    expect(html).not.toContain('sf-miss-first-error')
    expect(html).not.toContain('sf-miss-vault-search')
    expect(html).not.toContain('sf-miss-retype-input')
    expect(html).not.toContain('>Resilient<')
  })
  it('absence of the live parent capability preserves existing direct callers', () => {
    const html = renderToStaticMarkup(<ul><MissedWordRow miss={miss} /></ul>)
    expect(html).toContain('철자 확인')
    expect(html).not.toContain('sf-miss-retype')
  })
  it('keeps the original completion score payload and back paths unchanged', () => {
    const html = renderToStaticMarkup(<SpellForgeCompletion totalWords={2} correctCount={1} startedAt={new Date('2026-11-01T02:59:00Z')} backHref="/text/same?mode=read" viewerId="viewer-a" missedWords={[miss]} retypeSession={retypeSession} />)
    expect(h.score).toHaveBeenCalledTimes(1)
    expect(h.score).toHaveBeenCalledWith(expect.objectContaining({ module: 'spellforge', score: 1, correctCount: 1, totalQuestions: 2, accuracy: 50, expectedUserId: 'viewer-a' }))
    expect(html).toContain('읽던 글로 돌아가기')
    expect(html).toContain('href="/wordvault"')
    expect(html).toContain('sf-miss-retype-open')
  })
})
