// apps/web/src/components/spellforge/__tests__/missed-word-retype.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { canCompareRetypeEnter, compareMissedInput, MissedWordRetype } from '../MissedWordRetype'

const word = { id: 'w1', text: 'Resilient', meaning: '회복력 있는' }
const session = { key: 'same-session', available: true, canRetype: () => true }

describe('fresh missed-word spelling comparison', () => {
  it.each(['Resilient', 'resilient', ' RESILIENT '])('uses existing case/outer-space comparison, retaining the exact typed receipt %j', submitted => {
    expect(compareMissedInput(submitted, word.text)).toEqual({ submitted, correct: true })
  })
  it('different spelling is a truthful comparison, without accuracy/score/game fields', () => {
    const result = compareMissedInput('resilent', word.text)
    expect(result).toEqual({ submitted: 'resilent', correct: false })
    expect(Object.keys(result!)).toEqual(['submitted', 'correct'])
  })
  it.each(['', ' ', '\n\t'])('empty input has no comparison or disclosed target: %j', submitted => {
    expect(compareMissedInput(submitted, word.text)).toBeNull()
  })
  it('inner spaces are not silently removed and typed markup remains plain data', () => {
    expect(compareMissedInput('resi lient', word.text)?.correct).toBe(false)
    expect(compareMissedInput('<img src=x>', word.text)).toEqual({ submitted: '<img src=x>', correct: false })
  })
})

describe('native recap Enter boundary', () => {
  it('accepts one ordinary Enter and leaves Space as typing', () => {
    expect(canCompareRetypeEnter({ key: 'Enter' }, false)).toBe(true)
    expect(canCompareRetypeEnter({ key: ' ' }, false)).toBe(false)
  })
  it.each([
    [{ key: 'Enter', isComposing: true }, false], [{ key: 'Enter', keyCode: 229 }, false],
    [{ key: 'Enter' }, true], [{ key: 'Enter', repeat: true }, false],
  ] as const)('suppresses IME/repeated Enter %j, composing=%j', (event, composing) => {
    expect(canCompareRetypeEnter(event, composing)).toBe(false)
  })
})

describe('new recap initially hidden and capability-bound', () => {
  it('initially renders only the optional opener, no input/result or registered spelling', () => {
    const html = renderToStaticMarkup(<MissedWordRetype word={word} session={session} hideSpelling={() => {}} />)
    expect(html).toContain('뜻 보고 다시 써보기')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('sf-miss-retype-input')
    expect(html).not.toContain('sf-miss-retype-result')
    expect(html).not.toContain(word.text)
  })
  it('invalid/checking/changed capability exposes no new recap controls', () => {
    expect(renderToStaticMarkup(<MissedWordRetype word={word} session={{ ...session, available: false }} hideSpelling={() => {}} />)).toBe('')
  })
})
