// apps/web/src/components/practice/__tests__/dcp-reviewed-evidence.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DcpGradeOk, DcpItem } from '@/lib/learner/dcp'
import type { ComponentProps } from 'react'
type CapturedEvidence = ComponentProps<typeof import('../MeaningEvidence').MeaningEvidence>

const h = vi.hoisted(() => ({ seed: [] as unknown[], captured: null as CapturedEvidence | null, actions: { gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() } }))
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return { ...actual, useState: (init: unknown) => actual.useState(h.seed.length ? h.seed.shift() : init) }
})
vi.mock('@/lib/learner/dcp-actions', () => h.actions)
vi.mock('../MeaningEvidence', async () => {
  const actual = await vi.importActual<typeof import('../MeaningEvidence')>('../MeaningEvidence')
  return { ...actual, MeaningEvidence: (props: CapturedEvidence) => { h.captured = props; return null } }
})

import { DcpPlayer, revisitable } from '../DcpPlayer'

const ID = '00000000-0000-4000-8000-000000000001'
const PASSAGE = 'The bakery opens early. People line up because the owner bakes by hand.'
const item: DcpItem = { id: ID, type: 'title', paragraphIdx: 0, payload: { passage: PASSAGE, choices: ['a bakery', 'traffic'], stemKo: '제목은?', underline: null, summarySentence: null } }
const result = (correct = true): DcpGradeOk => ({ ok: true, correct, attemptId: '00000000-0000-4000-8000-000000000002', answerKey: { answer: 1, explanation_ko: 'Existing explanation' }, reviewedEvidence: { itemId: ID, passageSha256: 'a'.repeat(64), passage: PASSAGE, quotes: ['bakery opens early', 'owner bakes by hand'] } })
const render = (phase: string, feedback = result(), current = item) => {
  h.seed = [0, phase, feedback, null, null, { choice: 1 }]
  return renderToStaticMarkup(<DcpPlayer items={[current]} causeChips={false} />)
}

beforeEach(() => { h.captured = null; h.seed = []; vi.clearAllMocks() })

describe('DcpPlayer same-feedback optional reference plumbing', () => {
  it.each(['answering', 'grading'])('no reference path before/while submit (%s)', phase => {
    render(phase)
    expect(h.captured).toBeNull()
    expect(h.actions.gradeDcpItem).not.toHaveBeenCalled()
  })
  it.each([true, false])('successful correct/incorrect feedback passes only validated quotes (%s)', correct => {
    const html = render('graded', result(correct))
    expect(h.captured!.reviewedQuotes).toEqual(['bakery opens early', 'owner bakes by hand'])
    expect(h.captured!.correct).toBe(correct)
    expect(html).toContain('Existing explanation')
    expect(h.actions.gradeDcpItem).not.toHaveBeenCalled()
    expect(h.actions.recordDcpErrorCause).not.toHaveBeenCalled()
  })
  it('an older same-ID passage or wrong item never supplies references to new feedback material', () => {
    render('graded', result(), { ...item, payload: { ...item.payload, passage: PASSAGE + ' ' } })
    expect(h.captured!.reviewedQuotes).toBeNull()
    render('graded', { ...result(), reviewedEvidence: { ...result().reviewedEvidence!, itemId: 'another-item' } })
    expect(h.captured!.reviewedQuotes).toBeNull()
  })
  it('legacy feedback has its original explanation and no optional references', () => {
    const legacy = { ...result() }
    delete legacy.reviewedEvidence
    const html = render('graded', legacy)
    expect(h.captured!.reviewedQuotes).toBeNull()
    expect(html).toContain('Existing explanation')
  })
  it('the existing seen-feedback object boundary rejects a replacement same-ID item', () => {
    const entry = { item, result: result(), submitted: { choice: 1 } }
    expect(revisitable([entry], [{ ...item }])).toEqual([])
    expect(revisitable([entry], [item])).toEqual([entry])
  })
})
