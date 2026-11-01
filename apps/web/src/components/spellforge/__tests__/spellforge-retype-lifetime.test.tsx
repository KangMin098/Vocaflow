// apps/web/src/components/spellforge/__tests__/spellforge-retype-lifetime.test.tsx
import { describe, expect, it, vi } from 'vitest'
import { hasRetypeWord, mayRetype, missedRetypeMaterial, missedRetypeScope } from '../MissedWordRetype'

const word = { id: 'w1', text: 'resilient', meaning: '회복력 있는' }
const other = { id: 'w2', text: 'brave', meaning: '용감한' }
const content = { type: 'text', id: 'source-a' }
const key = missedRetypeMaterial('source-a', content, [word, other])
const live = () => ({ key, available: true, words: [word, other], sessionWords: [word, other], ownsSession: vi.fn(() => true) })

describe('recap source material and row lifetime', () => {
  it('value-equal copies and unrelated statistics retain the initial material', () => {
    expect(missedRetypeMaterial('source-a', { ...content }, [{ ...word }, { ...other }])).toBe(key)
    const withStats = [{ ...word, attemptsThisSession: 4 }, { ...other, hintsUsedThisSession: 2 }]
    expect(missedRetypeMaterial('source-a', content, withStats)).toBe(key)
  })
  it.each([{ text: 'resilience' }, { meaning: '탄력 있는' }, { id: 'w3' }])('same-position source revision changes lifetime: %j', revision => {
    expect(missedRetypeMaterial('source-a', content, [{ ...word, ...revision }, other])).not.toBe(key)
  })
  it('source/text/list order and membership changes invalidate the initial material', () => {
    expect(missedRetypeMaterial('source-b', content, [word, other])).not.toBe(key)
    expect(missedRetypeMaterial('source-a', { ...content, id: 'source-b' }, [word, other])).not.toBe(key)
    expect(missedRetypeMaterial('source-a', content, [other, word])).not.toBe(key)
    expect(missedRetypeMaterial('source-a', content, [word])).not.toBe(key)
  })
  it('row kind/meaning/material/availability reset only the child scope', () => {
    const original = missedRetypeScope(key, word, 'retried', true)
    expect(missedRetypeScope(key, { ...word }, 'retried', true)).toBe(original)
    expect(missedRetypeScope(key, { ...word, meaning: '바뀐 뜻' }, 'retried', true)).not.toBe(original)
    expect(missedRetypeScope(key, word, 'skipped', true)).not.toBe(original)
    expect(missedRetypeScope(key, word, 'retried', false)).not.toBe(original)
    expect(missedRetypeScope('new-first-error-key', word, 'retried', true)).not.toBe(original)
  })
})

describe('live parent capability at event time', () => {
  it('requires exact id/text/meaning in both current props and the completed session', () => {
    const current = live()
    expect(mayRetype(current, key, word, true)).toBe(true)
    for (const mismatch of [{ ...word, id: 'unknown' }, { ...word, text: 'Resilient' }, { ...word, meaning: '새 뜻' }]) expect(hasRetypeWord(current.words, mismatch)).toBe(false)
    expect(mayRetype({ ...current, words: [other] }, key, word, true)).toBe(false)
    expect(mayRetype({ ...current, sessionWords: [other] }, key, word, true)).toBe(false)
    expect(mayRetype(current, key, { ...word, meaning: ' ' }, true)).toBe(false)
    expect(mayRetype(current, key, { ...word, text: '' }, true)).toBe(false)
  })
  it('old key, inactive child, or invalid actor/material cannot compare', () => {
    const current = live()
    expect(mayRetype(current, 'old-session-key', word, true)).toBe(false)
    expect(mayRetype(current, key, word, false)).toBe(false)
    expect(mayRetype({ ...current, available: false }, key, word, true)).toBe(false)
  })
  it('rechecks the current ownsSession including a queue-owner flip, rather than trusting old availability', () => {
    const current = live()
    expect(mayRetype(current, key, word, true)).toBe(true)
    current.ownsSession.mockReturnValue(false)
    expect(mayRetype(current, key, word, true)).toBe(false)
  })
})
