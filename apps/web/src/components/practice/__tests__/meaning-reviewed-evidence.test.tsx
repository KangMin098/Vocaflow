// apps/web/src/components/practice/__tests__/meaning-reviewed-evidence.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ seed: [] as unknown[] }))
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return { ...actual, useState: (init: unknown) => actual.useState(h.seed.length ? h.seed.shift() : init) }
})

import { MeaningEvidence, reviewedEvidenceQuotes } from '../MeaningEvidence'

const ID = '00000000-0000-4000-8000-000000000001'
const SENTS = ['The bakery opens early.', 'People line up because the owner bakes by hand.']
const PASSAGE = SENTS.join(' ')
const QUOTES: [string, string] = ['bakery opens early', 'owner bakes by hand']
const receipt = () => ({ itemId: ID, passageSha256: 'a'.repeat(64), passage: PASSAGE, quotes: [...QUOTES] })
const render = (picked: number | null, open = false, at = 0, quotes: [string, string] | null = QUOTES) => {
  // Existing MeaningEvidence state order is unchanged; the final two states belong to the optional child only.
  h.seed = [picked, false, false, null, null, null, 0, open, at]
  return renderToStaticMarkup(<MeaningEvidence sentences={SENTS} explanation="Existing explanation" chosen={{ n: 1, text: 'a bakery' }} correct choices={['a bakery', 'traffic']} reviewedQuotes={quotes} />).replace(/<!-- -->/g, '')
}
const quoteText = (html: string, id: string) => html.match(new RegExp(`data-testid="${id}">([^<]*)</blockquote>`))?.[1]

describe('reviewed evidence exact revision boundary', () => {
  it('same item and exact passage retain the original quote bytes', () => {
    expect(reviewedEvidenceQuotes(ID, PASSAGE, receipt())).toEqual(QUOTES)
  })
  it.each([
    null, undefined, [], {},
    { ...receipt(), itemId: 'another-item' },
    { ...receipt(), passage: PASSAGE + ' ' },
    { ...receipt(), passageSha256: '' },
    { ...receipt(), passageSha256: 'not-a-hash' },
    { ...receipt(), quotes: [] },
    { ...receipt(), quotes: [QUOTES[0]] },
    { ...receipt(), quotes: [...QUOTES, 'People line up'] },
    { ...receipt(), quotes: ['', QUOTES[1]] },
    { ...receipt(), quotes: ['  ', QUOTES[1]] },
    { ...receipt(), quotes: [QUOTES[0], QUOTES[0]] },
    { ...receipt(), quotes: ['absent quote', QUOTES[1]] },
    { ...receipt(), quotes: [42, QUOTES[1]] },
  ])('missing or malformed optional data falls back without references: %j', evidence => {
    expect(reviewedEvidenceQuotes(ID, PASSAGE, evidence)).toBeNull()
  })
  it('same UUID with one-character or whitespace revision cannot reuse an older receipt', () => {
    expect(reviewedEvidenceQuotes(ID, PASSAGE.replace('early', 'later'), receipt())).toBeNull()
    expect(reviewedEvidenceQuotes(ID, PASSAGE + '\n', receipt())).toBeNull()
    expect(reviewedEvidenceQuotes(ID, undefined, receipt())).toBeNull()
  })
  it('quotes repeated in the source are not presented as unique reference spans', () => {
    const passage = PASSAGE + ' ' + QUOTES[0]
    expect(reviewedEvidenceQuotes(ID, passage, { ...receipt(), passage })).toBeNull()
  })
})

describe('optional reviewed comparison rendered states', () => {
  it('references are not offered before the learner points to a sentence', () => {
    expect(render(null)).not.toContain('meaning-reviewed-evidence')
  })
  it('pointing only offers a collapsed optional comparison and preserves the explanation/alternative task', () => {
    const html = render(0)
    expect(html).toContain('meaning-reviewed-toggle')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('meaning-reviewed-quote')
    expect(html).toContain('Existing explanation')
    expect(html).toContain('meaning-compare-toggle')
  })
  it('reference1/reference2 show one exact quote while preserving the learner sentence', () => {
    const first = render(1, true, 0), second = render(1, true, 1)
    expect(quoteText(first, 'meaning-reviewed-quote')).toBe(QUOTES[0])
    expect(quoteText(second, 'meaning-reviewed-quote')).toBe(QUOTES[1])
    expect(quoteText(first, 'meaning-reviewed-learner')).toBe(SENTS[1])
    expect(quoteText(second, 'meaning-reviewed-learner')).toBe(SENTS[1])
    expect(second).toContain('다른 근거도 가능해요')
    expect(second).toContain('채점하거나 기록하지 않아요')
    expect(second).toContain('role="group" aria-label="근거 예시 선택"')
    const controls = second.match(/<button[^>]*aria-pressed="(?:true|false)"[^>]*>[^]*?근거 예시 [12]<\/button>/g) ?? []
    expect(controls).toHaveLength(2)
    for (const button of controls) { expect(button).toContain('min-h-[44px]'); expect(button).toContain('focus-visible:ring-2') }
  })
  it('changing the pointed sentence updates its text without changing the selected reference', () => {
    const html = render(0, true, 1)
    expect(quoteText(html, 'meaning-reviewed-learner')).toBe(SENTS[0])
    expect(quoteText(html, 'meaning-reviewed-quote')).toBe(QUOTES[1])
  })
  it('absent optional data leaves the original experience available', () => {
    const html = render(0, false, 0, null)
    expect(html).not.toContain('meaning-reviewed-evidence')
    expect(html).toContain('Existing explanation')
    expect(html).toContain('meaning-evidence-compare')
    expect(html).toContain('meaning-compare-toggle')
  })
})
