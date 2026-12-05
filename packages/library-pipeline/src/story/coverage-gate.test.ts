// packages/library-pipeline/src/story/coverage-gate.test.ts
import { describe, expect, it, vi } from 'vitest'

import {
  checkEditionTargetCoverage,
  editionSurfaceFrequencies,
  judgeTargetCoverage,
  readableFromCoverage,
} from './coverage-gate'

const cov = { '1': 80, '2': 93, '3': 95.2, '4': 97, '5': 98.5, '6': 99, '7': 99, '8': 99, '9': 99, '10': 99.5 }
const units = (text: string) => ({ units: [{ unit_id: 'u1', order: 1, title: null, text }] as never })

describe('target rung coverage gate (95%)', () => {
  it('passes at or above the first rung reaching 95% and fails below it', () => {
    expect(judgeTargetCoverage(cov, 3)).toMatchObject({ passed: true, coverage_at_target: 95.2, readable_from_v: 3, reason: 'ok' })
    expect(judgeTargetCoverage(cov, 4).passed).toBe(true)
    expect(judgeTargetCoverage(cov, 2)).toMatchObject({ passed: false, coverage_at_target: 93, reason: 'below_threshold' })
  })

  it('treats V0 as 0%, V11 as V10, and missing coverage as a failure, never a pass', () => {
    expect(judgeTargetCoverage(cov, 0)).toMatchObject({ passed: false, coverage_at_target: 0 })
    expect(judgeTargetCoverage(cov, 11)).toMatchObject({ passed: true, coverage_at_target: 99.5 })
    expect(judgeTargetCoverage(null, 4)).toMatchObject({ passed: false, reason: 'no_coverage', readable_from_v: null })
    expect(() => judgeTargetCoverage(cov, 12)).toThrow()
  })

  it('reports 11 when even V10 stays under 95%', () => {
    expect(readableFromCoverage({ '1': 50, '10': 90 })).toBe(11)
    expect(readableFromCoverage({})).toBeNull()
  })

  it('counts surface words, keeps sentence-initial words and drops mid-sentence capitalized names', () => {
    const words = editionSurfaceFrequencies(units('The cat sat. The cat saw Tom and I ran.'))
    expect(words).toContainEqual({ word: 'the', frequency: 2 })
    expect(words).toContainEqual({ word: 'cat', frequency: 2 })
    expect(words.find((w) => w.word === 'tom')).toBeUndefined()
    expect(words).toContainEqual({ word: 'i', frequency: 1 })
  })

  it('uses the injected provider and fails empty text without calling it', async () => {
    const provider = vi.fn(async () => cov)
    const result = await checkEditionTargetCoverage(units('The cat sat.'), 4, provider)
    expect(provider).toHaveBeenCalledOnce()
    expect(result.passed).toBe(true)
    const empty = vi.fn(async () => cov)
    expect((await checkEditionTargetCoverage(units('   '), 4, empty)).reason).toBe('empty_text')
    expect(empty).not.toHaveBeenCalled()
  })
})
