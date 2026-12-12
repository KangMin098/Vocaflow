// apps/web/src/components/kids/__tests__/success-cores.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { validRhymeMatch, validSpellPick, type KidsWord } from '../contracts'
import { readPickActivity, rhymeMatchActivity, spellPickActivity, oddOneOutActivity } from '@/lib/play-content/letter-frames'
import { easeActivity, fitEasy } from '@/lib/play-content/ghost-run'
import { PlayCombo } from '../PlayCombo'

const kid = (word: string) => ({ word, ko: `${word}-ko`, kind: 'shape', value: 'sun', audio: `/kids/media/t/${word}.wav` }) as KidsWord
const guide = '/kids/media/t/guide.wav'
const pool = ['cat', 'hat', 'sun', 'dog', 'moon', 'bat', 'bed', 'bus'].map(kid)

describe('adaptive ease', () => {
  it('eases only after a weak last run', () => {
    expect(fitEasy(null)).toBe(false)
    expect(fitEasy({ got: 1, total: 5 })).toBe(true)
    expect(fitEasy({ got: 2, total: 5 })).toBe(false)
  })
  it('keeps the answer and one wrong choice, still valid', () => {
    const spell = easeActivity(spellPickActivity(kid('dog'), 's', guide)!)
    if (spell.kind !== 'spell-pick') throw new Error('kind')
    expect(spell.choices).toHaveLength(2); expect(spell.choices).toContain('dog'); expect(validSpellPick(spell)).toBe(true)
    const rhyme = easeActivity(rhymeMatchActivity(kid('cat'), pool, 'r', guide)!)
    if (rhyme.kind !== 'rhyme-match') throw new Error('kind')
    expect(rhyme.choices).toHaveLength(2); expect(validRhymeMatch(rhyme)).toBe(true)
    const read = easeActivity(readPickActivity(kid('sun'), pool, 'p', guide)!)
    if (read.kind !== 'read-pick') throw new Error('kind')
    expect(read.choices.map(word => word.word)).toContain('sun')
  })
  it('leaves rule-finding frames alone', () => {
    const odd = oddOneOutActivity(pool, 'k', 'o', guide)!
    expect(easeActivity(odd)).toBe(odd)
  })
})

describe('combo sparkles', () => {
  let host: HTMLDivElement, root: Root
  beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
  afterEach(() => { act(() => root.unmount()); host.remove() })
  it('appears from two in a row and caps at five', () => {
    act(() => root.render(<PlayCombo count={1} />)); expect(host.querySelector('.play-combo')).toBeNull()
    act(() => root.render(<PlayCombo count={7} />)); expect(host.querySelectorAll('.play-combo svg')).toHaveLength(5)
    expect(host.querySelector('.play-combo')!.getAttribute('aria-label')).toContain('7번')
  })
})

describe('course combo and review mix', () => {
  it('counts trailing first-try answers, skipping exposure, stopping at a miss or help', async () => {
    const { comboOf } = await import('@/lib/play-content/ghost-run')
    const ok = { firstCorrect: true, assisted: false }, seen = { firstCorrect: null, assisted: false }
    expect(comboOf([ok, ok, seen, ok])).toBe(3)
    expect(comboOf([ok, { firstCorrect: false, assisted: false }, ok, ok])).toBe(2)
    expect(comboOf([ok, { firstCorrect: true, assisted: true }, ok])).toBe(1)
    expect(comboOf([])).toBe(0)
  })
  it('the second due word is met as read-pick with the same choices', async () => {
    const { reviewActivity, reviewActivityAt } = await import('../PlayReview')
    const first = reviewActivityAt(kid('sun'), pool, 3, 0)
    const second = reviewActivityAt(kid('sun'), pool, 3, 1)
    expect(first.kind).toBe('listen')
    expect(second.kind).toBe('read-pick')
    const listen = reviewActivity(kid('sun'), pool, 3)
    if (second.kind !== 'read-pick' || listen.kind !== 'listen') throw new Error('kind')
    expect(second.choices).toEqual(listen.choices)
    expect(reviewActivityAt(kid('ox'), pool, 3, 1).kind).toBe('listen')
  })
})
