// apps/web/src/app/kids/_data/__tests__/decode-check-issuer.test.ts
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { buildTrustedDecodeIssue, type TrustedDecodeRow } from '../decode-check-issuer'
import { scoreDecodeCheck } from '@/lib/play-content/decode-check'

const child = '33333333-3333-4333-8333-333333333333'
function completed(attempt: number, prior: TrustedDecodeRow[], correctCount: number): TrustedDecodeRow {
  const items = buildTrustedDecodeIssue(child, attempt, prior)
  const answers = items.map((item, i) => i < correctCount ? item.answer : (item.answer + 1) % 3)
  const score = scoreDecodeCheck(items, answers)
  return { attempt, words: items.map(item => item.word), choices: items.map(item => item.choices), answers, correct: score.correct, wrong_words: score.wrong, passed: score.passed }
}

describe('trusted decode issuance', () => {
  it('reconstructs retries and prioritizes the previous wrong words', () => {
    const first = completed(1, [], 6)
    expect(buildTrustedDecodeIssue(child, 1, [first])).toEqual(buildTrustedDecodeIssue(child, 1, []))
    expect(buildTrustedDecodeIssue(child, 2, [first]).slice(0, 4).map(item => item.word)).toEqual(first.wrong_words)
  })
  it('uses an issued snapshot even when a newer generator would use different choices', () => {
    const original = buildTrustedDecodeIssue(child, 1, [])
    const saved = { attempt: 1, words: original.map(i => i.word), choices: original.map(i => [...i.choices].reverse()) }
    const restored = buildTrustedDecodeIssue(child, 1, [], saved)
    expect(restored.map(i => i.choices)).toEqual(saved.choices)
    expect(restored.map(i => i.answer)).toEqual(saved.choices.map((c, i) => c.indexOf(saved.words[i])))
    const answers = restored.map((item, i) => i < 6 ? item.answer : (item.answer + 1) % 3)
    const score = scoreDecodeCheck(restored, answers)
    const row = { ...saved, answers, correct: score.correct, wrong_words: score.wrong, passed: score.passed }
    expect(buildTrustedDecodeIssue(child, 1, [row])).toEqual(restored)
    expect(buildTrustedDecodeIssue(child, 2, [row]).slice(0, 4).map(i => i.word)).toEqual(score.wrong)
  })
  it('rejects malformed snapshots, altered scores and missing history', () => {
    const row = completed(1, [], 6)
    expect(() => buildTrustedDecodeIssue(child, 2, [{ ...row, correct: 10 }])).toThrow()
    expect(() => buildTrustedDecodeIssue(child, 2, [{ ...row, words: [...row.words].reverse() }])).toThrow()
    expect(() => buildTrustedDecodeIssue(child, 2, [{ ...row, answers: Array(10).fill(null) }])).toThrow()
    expect(() => buildTrustedDecodeIssue(child, 2, [{ ...row, wrong_words: [...row.wrong_words].reverse() }])).toThrow()
    expect(() => buildTrustedDecodeIssue(child, 2, [{ ...row, choices: row.choices.map(() => ['cat', 'cat', 'dog']) }])).toThrow()
    expect(() => buildTrustedDecodeIssue(child, 3, [row])).toThrow()
    expect(() => buildTrustedDecodeIssue(child, 2, [{ ...row, attempt: 2 }])).toThrow()
  })
  it('does not issue a new attempt after a pass but permits reconstruction of that attempt', () => {
    const passed = completed(1, [], 8)
    expect(() => buildTrustedDecodeIssue(child, 2, [passed])).toThrow()
    expect(buildTrustedDecodeIssue(child, 1, [passed])).toEqual(buildTrustedDecodeIssue(child, 1, []))
  })
})
