// apps/web/src/lib/course/__tests__/support-server.test.ts
import { describe, expect, it } from 'vitest'
import { getSupportLesson } from '../support-lessons'
import { bindSupportContent, canonicalSupport, gradeSupportAnswer, projectSupport, supportIdentity, supportReceipts, supportResponse, type SupportBinding, type SupportItem } from '../support-server'
import type { CourseDefinition } from '../model'
import type { SupportStage } from '../support-model'

const lesson = getSupportLesson('reading-2-study-method-v1', 'study-method')!
const passage = `${lesson.sentence} Before it fell, the old tree was the tallest tree in the forest. Its canopy caught most of the light, and the ground beneath stayed dark. Seedlings lived there but grew slowly, and few reached above the knee. Then a storm pushed the tree over across the slope. Light poured into the open space. Within one season the bare ground was covered with young plants. Meanwhile the fallen trunk began to soften. Rain, insects and fungus worked into the wood year after year. The hard trunk turned into soil. Seeds landed on the softened trunk and found it easier than the crowded ground below. Today a line of young trees grows along that trunk.`
const course: CourseDefinition = { id: lesson.courseId, series: 'reading', volume_step: 2, title: 'Test', units: [{ id: lesson.unitId, goal: 'Read', wordTags: [], structureTags: [], steps: [{ id: 'check', activity: 'read', materialId: lesson.sourceArticleId, itemIds: [lesson.checkItemId], minutes: 5 }] }] }
const check: SupportItem = { id: lesson.checkItemId, ref_id: lesson.sourceArticleId, kind: 'article', type: 'topic', v_level: 2, paragraph_idx: 0, payload: { passage, choices: ['one', 'two', 'three', 'four', 'five'], stem_ko: '주제는?' }, answer_key: { answer: 2 } }
const transfer: SupportItem = { ...check, id: lesson.transfer.itemId, ref_id: lesson.transfer.articleId, answer_key: { answer: 3, rationale_ko: '근거를 비교해요.' } }
const input = { userId: 'owner', synthetic: false, parentRecordId: 'parent', course, lesson, band: 2, check, transfer,
  source: { id: lesson.sourceArticleId, title: 'Source', content: passage, status: 'published', display_only: false },
  target: { id: lesson.transfer.articleId, title: 'Target', content: passage, status: 'published', display_only: false } }
function row(binding: SupportBinding, stage: SupportStage, choice: number, id: number) {
  const key = supportIdentity(binding, stage)
  return { id, user_id: binding.userId, synthetic: binding.synthetic, task_key: key.task, activity: 'practice', phase: key.phase, help_level: 'hint', item_ref: key.itemRef,
    content_hash: binding.contentHash, client_mutation_id: key.mutation, response: supportResponse(binding, stage, { choice }), is_correct: true }
}

describe('course support binding and projection', () => {
  it('binds current original content, item keys and lesson revision using canonical JSON ordering', () => {
    const b = bindSupportContent(input)
    expect(b.contentHash).toMatch(/^[a-f0-9]{64}$/)
    expect(canonicalSupport({ a: 1, b: 2 })).toBe(canonicalSupport({ b: 2, a: 1 }))
    expect(bindSupportContent({ ...input, lesson: { ...lesson, revision: 2 } }).contentHash).not.toBe(b.contentHash)
    expect(bindSupportContent({ ...input, transfer: { ...transfer, answer_key: { answer: 4 } } }).contentHash).not.toBe(b.contentHash)
    expect(bindSupportContent({ ...input, target: { ...input.target, content: `${passage} A new ending.` } }).contentHash).not.toBe(b.contentHash)
  })
  it.each([
    { target: { ...input.target, status: 'ready' } },
    { target: { ...input.target, display_only: true } },
    { band: 4 },
    { source: { ...input.source, content: 'The source was replaced.' } },
    { check: { ...check, payload: { ...check.payload, passage: 'Too short.' } } },
    { transfer: { ...transfer, payload: { ...transfer.payload, choices: [] } } },
    { transfer: { ...transfer, answer_key: { answer: 6 } } },
    { lesson: { ...lesson, transfer: { ...lesson.transfer, articleId: lesson.sourceArticleId } } },
  ])('fails closed for unavailable, changed, wrong-band or malformed sources', patch => {
    expect(() => bindSupportContent({ ...input, ...patch })).toThrow()
  })
  it('never projects answer keys or future exercises before a response', () => {
    const view = projectSupport(bindSupportContent(input), [])
    expect(view).toMatchObject({ stage: 'vocabulary', mini: null, transferItem: null, receipts: [] })
    expect(view.exercise).not.toHaveProperty('answer')
    expect(view.exercise).not.toHaveProperty('explanation')
    expect(view).not.toHaveProperty('probes')
    expect(view).not.toHaveProperty('answer_key')
  })
  it('uses 0-based authored choices and 1-based DCP answers, rejects client correctness and malformed choices', () => {
    const b = bindSupportContent(input)
    expect(gradeSupportAnswer(b, 'vocabulary', { choice: 0 }).correct).toBe(true)
    expect(gradeSupportAnswer(b, 'transfer', { choice: 3 })).toMatchObject({ correct: true, answerKey: { answer: 3 } })
    for (const answer of [{ choice: -1 }, { choice: 0.5 }, { choice: '0' }, { choice: 0, correct: true }, { order: [0, 1] }]) {
      expect(() => gradeSupportAnswer(b, 'vocabulary', answer)).toThrow()
    }
    expect(() => gradeSupportAnswer(b, 'transfer', { choice: 0 })).toThrow()
  })
  it('regrades forged stored correctness and only practices the indicated cause', () => {
    const b = bindSupportContent(input)
    const rows = [row(b, 'vocabulary', 1, 1), row(b, 'structure', 1, 2)]
    const receipts = supportReceipts(b, rows.reverse())
    expect(receipts.map(r => r.correct)).toEqual([false, true])
    expect(projectSupport(b, receipts)).toMatchObject({ stage: 'practice-vocabulary', causes: ['vocabulary'], mini: null })
    rows.push(row(b, 'practice-vocabulary', 0, 3))
    const next = projectSupport(b, supportReceipts(b, rows))
    expect(next.stage).toBe('transfer')
    expect(next.transferItem).not.toHaveProperty('answer_key')
    rows.push(row(b, 'transfer', 2, 4))
    expect(projectSupport(b, supportReceipts(b, rows))).toMatchObject({ stage: 'complete', transferItem: null })
  })
  it('exposes grammar mini only while practicing the observed structure difficulty', () => {
    const b = bindSupportContent(input)
    const receipts = supportReceipts(b, [row(b, 'vocabulary', 0, 1), row(b, 'structure', 0, 2)])
    expect(projectSupport(b, receipts)).toMatchObject({ stage: 'practice-structure', mini: lesson.mini })
  })
  it('resumes historical receipts after account classification changes without rewriting provenance', () => {
    const historical = bindSupportContent(input)
    const stored = row(historical, 'vocabulary', 0, 1)
    const current = bindSupportContent({ ...input, synthetic: true })
    expect(current.contentHash).toBe(historical.contentHash)
    const receipts = supportReceipts(current, [stored])
    expect(projectSupport(current, receipts).stage).toBe('structure')
    expect(stored.synthetic).toBe(false)
    expect(row(current, 'structure', 1, 2).synthetic).toBe(true)
    for (const malformed of [null, undefined, 'false', 0]) {
      expect(() => supportReceipts(current, [{ ...stored, synthetic: malformed }])).toThrow()
    }
  })
  it('rejects gaps, duplicate stages, independent metadata and forged response bindings', () => {
    const b = bindSupportContent(input)
    const valid = row(b, 'vocabulary', 0, 1)
    for (const rows of [
      [row(b, 'structure', 1, 2)], [valid, valid], [valid, row(b, 'transfer', 3, 3)],
      [{ ...valid, help_level: 'independent' }], [{ ...valid, user_id: 'other' }],
      [{ ...valid, client_mutation_id: 'forged' }], [{ ...valid, content_hash: 'old' }],
      [{ ...valid, response: { ...valid.response, parentRecordId: 'other' } }],
      [{ ...valid, response: { ...valid.response, correct: true } }],
    ]) expect(() => supportReceipts(b, rows)).toThrow()
  })
})
