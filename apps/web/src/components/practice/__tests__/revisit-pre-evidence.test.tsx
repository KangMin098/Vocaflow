// apps/web/src/components/practice/__tests__/revisit-pre-evidence.test.tsx
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { DcpGradeOk, DcpItem } from '@/lib/learner/dcp'
const actions = vi.hoisted(() => ({ gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() }))
vi.mock('@/lib/learner/dcp-actions', () => actions)
import { DcpRevisitView, revisitable, type SeenFeedback } from '../DcpPlayer'
const passage = 'The bakery opens early. People line up because the owner bakes by hand.'
const A: DcpItem = { id: 'a', type: 'title', paragraphIdx: 0, payload: { passage, choices: ['Handmade Bread', 'Cold Mornings', 'City Traffic', 'Online Shops', 'Old Corners'], stemKo: '제목은?', underline: null, summarySentence: null } }
const B: DcpItem = { ...A, id: 'b', type: 'topic' }
const grade = (correct: boolean): DcpGradeOk => ({ ok: true, correct, attemptId: 'local-attempt', answerKey: { answer: 1, explanation_ko: '손으로 굽는 빵 이야기예요.' } })
const html = (entry: SeenFeedback, items = [A, B]) => renderToString(<DcpRevisitView entry={entry} items={items} onBack={() => {}} />)
it.each([true, false])('retains the exact submission snapshot for successful correct=%s with existing feedback', correct => {
  const output = html({ item: A, submitted: { choice: correct ? 1 : 3 }, result: grade(correct), pre: { item: A, sentence: 'The bakery opens early.' } })
  expect(output).toContain('data-testid="pre-evidence-note"'); expect(output).toContain('이번 제출 당시 짚은 문장'); expect(output).toContain('The bakery opens early.')
  expect(output).not.toContain('data-testid="pre-evidence-list"'); expect(output).not.toContain('어떤 점이 어려웠나요')
})
it('explicit nullable snapshot remains truthful while legacy/missing/opt-out entries omit note', () => {
  const base = { item: A, submitted: { choice: 1 }, result: grade(true) }
  expect(html({ ...base, pre: { item: A, sentence: null } })).toContain('이번 제출 때는 본문 문장을 짚지 않았어요.')
  for (const entry of [base, { ...base, pre: null }]) expect(html(entry)).not.toContain('data-testid="pre-evidence-note"')
})
it('same ID new object, another question snapshot and stale items cannot attach an old note', () => {
  const entry: SeenFeedback = { item: A, submitted: { choice: 1 }, result: grade(true), pre: { item: A, sentence: 'OLD-SNAPSHOT' } }
  const replacement = { ...A }
  expect(revisitable([entry], [replacement])).toEqual([])
  expect(html(entry, [replacement])).not.toContain('OLD-SNAPSHOT')
  expect(html({ ...entry, item: replacement }, [replacement])).not.toContain('OLD-SNAPSHOT')
  expect(html({ ...entry, item: B })).not.toContain('OLD-SNAPSHOT')
})
it('unsupported type or ineligible passage does not manufacture snapshot note', () => {
  const unsupported = { ...A, type: 'main_point' } as DcpItem
  const oneSentence = { ...A, payload: { ...A.payload, passage: 'One sentence only.' } } as DcpItem
  for (const item of [unsupported, oneSentence]) expect(html({ item, submitted: { choice: 1 }, result: grade(true), pre: { item, sentence: 'UNSUPPORTED-SNAPSHOT' } }, [item])).not.toContain('UNSUPPORTED-SNAPSHOT')
})
it('two entries and repeated render preserve only their own exact memory snapshot without actions', () => {
  const entries: SeenFeedback[] = [{ item: A, submitted: { choice: 1 }, result: grade(true), pre: { item: A, sentence: 'FIRST-SNAPSHOT' } }, { item: B, submitted: { choice: 3 }, result: grade(false), pre: { item: B, sentence: 'SECOND-SNAPSHOT' } }]
  for (let i = 0; i < 2; i++) { expect(html(entries[0])).toContain('FIRST-SNAPSHOT'); expect(html(entries[0])).not.toContain('SECOND-SNAPSHOT'); expect(html(entries[1])).toContain('SECOND-SNAPSHOT'); expect(html(entries[1])).not.toContain('FIRST-SNAPSHOT') }
  expect(actions.gradeDcpItem).not.toHaveBeenCalled(); expect(actions.recordDcpErrorCause).not.toHaveBeenCalled()
})
