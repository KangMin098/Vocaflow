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
