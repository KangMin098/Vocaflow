// apps/web/src/components/course/__tests__/course-unit-check.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DcpGradeResult } from '@/lib/learner/dcp'
import type { SupportReady, SupportSubmitResult } from '@/lib/course/support-model'
import { CourseUnitCheck } from '../CourseUnitCheck'

const mocks = vi.hoisted(() => ({ load: vi.fn(), submit: vi.fn(), track: vi.fn(), status: 'same', guard: { token: () => 0, isCurrent: vi.fn() } }))
vi.mock('@/lib/course/support-actions', () => ({ getCourseSupport: mocks.load, submitCourseSupport: mocks.submit }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('@/components/library/story/use-story-auth-guard', () => ({ useStoryAuthGuard: () => ({ guard: mocks.guard, status: mocks.status }) }))
vi.mock('@/components/practice/DcpPlayer', () => ({
  DcpPlayer: function MockDcp({ grade, doneSlot, items }: { grade: (id: string, answer: Record<string, unknown>) => Promise<DcpGradeResult>; doneSlot: React.ReactNode; items: { id: string }[] }) {
    const [graded, setGraded] = React.useState(false)
    const [done, setDone] = React.useState(false)
    return <div data-testid="transfer-player">{!graded && <button onClick={async () => { const result = await grade(items[0].id, { choice: 1 }); if (result.ok) setGraded(true) }}>새 글 답 제출</button>}{graded && !done && <><p>DCP 채점 피드백이 남아 있어요</p><button onClick={() => setDone(true)}>피드백 읽었어요</button></>}{done && doneSlot}</div>
  },
}))

const initial: SupportReady = {
  state: 'ready', courseId: 'reading-1', unitId: 'u1', parentRecordId: 'parent-receipt', contentHash: 'reviewed-revision', sentence: 'Rain made the path slippery.', stage: 'vocabulary', causes: [], receipts: [],
  exercise: { sentence: 'Rain made the path slippery.', prompt: 'slippery의 뜻은?', choices: ['미끄러운', '튼튼한'], focus: 'slippery' }, mini: null, transferItem: null,
}
function success(support: SupportReady, correct = false): Extract<SupportSubmitResult, { ok: true }> {
  return { ok: true, support, feedback: { correct, explanation: '준비된 근거를 다시 살펴봐요.', recordId: 'receipt', answerKey: null } }
}
const props = { owner: 'owner', courseId: 'reading-1', unitId: 'u1', budget: 20 as const }
let root: Root | null = null
let container: HTMLDivElement
;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
async function render(node: React.ReactNode = <CourseUnitCheck {...props} />) {
  if (!root) { container = document.createElement('div'); document.body.append(container); root = createRoot(container) }
  await act(async () => { root?.render(node) })
}
function button(label: string) {
  const value = [...container.querySelectorAll('button')].find(item => item.textContent === label)
  if (!value) throw new Error(`Missing button ${label}`)
  return value
}
async function click(label: string) { await act(async () => button(label).click()) }
beforeEach(() => {
  vi.clearAllMocks(); mocks.status = 'same'; mocks.guard.isCurrent.mockImplementation(() => mocks.status === 'same')
  mocks.load.mockResolvedValue({ ok: true, support: structuredClone(initial) })
})
afterEach(async () => { if (root) await act(async () => root?.unmount()); root = null; container?.remove() })

describe('Course unit support', () => {
  it('renders nothing while the original unit check has no receipt', async () => {
    mocks.load.mockResolvedValue({ ok: true, support: { state: 'waiting' } })
    await render()
    expect(container.textContent).toBe('')
  })

  it('can finish loading after StrictMode replays its effects', async () => {
    await render(<React.StrictMode><CourseUnitCheck {...props} /></React.StrictMode>)
    expect(button('오답 원인 짧게 확인').disabled).toBe(false)
  })

  it('resumes vocabulary practice without adding structure practice', async () => {
    mocks.load.mockResolvedValue({ ok: true, support: { ...initial, stage: 'practice-vocabulary', causes: ['vocabulary'], receipts: [{ stage: 'vocabulary', answer: { choice: 1 }, correct: false, recordId: 'vocab-receipt' }] } })
    await render(); await click('확인하던 곳 이어하기')
    expect(container.querySelector('[data-testid="support-stage"]')?.getAttribute('data-stage')).toBe('practice-vocabulary')
    expect(container.textContent).toContain('낱말 확인에서 걸린 부분')
    expect(container.textContent).not.toContain('구조 확인에서 걸린 부분')
  })

  it('describes a correct original answer without generalizing to mastery', async () => {
    mocks.load.mockResolvedValue({ ok: true, support: { state: 'correct' } })
    await render()
    expect(container.textContent).toContain('이번 문항을 맞혔어요')
    expect(container.textContent).toContain('전체 숙달을 판단하지 않아요')
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('retains the current probe and its feedback until explicit next', async () => {
    const next = { ...initial, stage: 'structure' as const, causes: ['vocabulary' as const], receipts: [{ stage: 'vocabulary' as const, answer: { choice: 1 }, correct: false, recordId: 'probe' }], exercise: { ...initial.exercise!, prompt: '누가 무엇을 바꾸었나요?' } }
    mocks.submit.mockResolvedValue(success(next))
    await render()
    expect(container.textContent).not.toContain('slippery의 뜻은?')
    await click('오답 원인 짧게 확인')
    await click('튼튼한')
    await click('응답 확인')
    expect(mocks.submit).toHaveBeenCalledWith('owner', 'reading-1', 'u1', 'parent-receipt', 'reviewed-revision', 'vocabulary', { choice: 1 })
    expect(container.textContent).toContain('준비된 근거를 다시 살펴봐요')
    expect(container.textContent).toContain('slippery의 뜻은?')
    expect(container.textContent).not.toContain('누가 무엇을 바꾸었나요?')
    await click('다음 확인으로')
    expect(container.textContent).toContain('누가 무엇을 바꾸었나요?')
    expect(mocks.track).toHaveBeenCalledWith({ name: 'course_action', props: { action: 'next', budget: 20 } })
  })

  it('resumes the server practice and changes grammar focus without submitting', async () => {
    const support: SupportReady = { ...initial, stage: 'practice-structure', causes: ['structure'], receipts: [{ stage: 'structure', answer: { choice: 0 }, correct: false, recordId: 'structure-receipt' }], mini: { title: '무엇이 어떻게 바뀌었나요?', parts: [{ text: 'Rain', label: '원인', explanation: '비가 변화를 일으켜요.' }, { text: 'the path slippery', label: '변화', explanation: '길이 미끄러워졌어요.' }] } }
    mocks.load.mockResolvedValue({ ok: true, support })
    await render(); await click('확인하던 곳 이어하기')
    expect(container.textContent).toContain('구조 확인에서 걸린 부분')
    expect(container.textContent).not.toContain('낱말 확인에서 걸린 부분')
    await click('Rain')
    expect(button('Rain').getAttribute('aria-pressed')).toBe('true')
    expect(container.textContent).toContain('비가 변화를 일으켜요.')
    await click('the path slippery')
    expect(button('Rain').getAttribute('aria-pressed')).toBe('false')
    expect(container.textContent).toContain('길이 미끄러워졌어요.')
    expect(container.textContent).not.toContain('비가 변화를 일으켜요.')
    expect(mocks.submit).not.toHaveBeenCalled()
  })

  it('keeps DcpPlayer feedback mounted until its done-slot transition', async () => {
    const transfer: SupportReady = { ...initial, stage: 'transfer', exercise: null, receipts: ['vocabulary', 'structure'].map(stage => ({ stage: stage as 'vocabulary' | 'structure', answer: { choice: 0 }, correct: true, recordId: stage })), transferItem: { id: 'new-passage', type: 'order', paragraphIdx: 0, payload: { presented: ['New text A.', 'New text B.'] } } }
    mocks.load.mockResolvedValue({ ok: true, support: transfer })
    mocks.submit.mockResolvedValue(success({ ...transfer, stage: 'complete', transferItem: null, receipts: [...transfer.receipts, { stage: 'transfer', answer: { choice: 1 }, correct: true, recordId: 'transfer-receipt' }] }, true))
    await render(); await click('확인하던 곳 이어하기')
    expect(container.textContent).toContain('글 전체 흐름에서 놓쳤을 가능성')
    await click('새 글 답 제출')
    expect(mocks.submit).toHaveBeenLastCalledWith('owner', 'reading-1', 'u1', 'parent-receipt', 'reviewed-revision', 'transfer', { choice: 1 })
    expect(container.textContent).toContain('DCP 채점 피드백이 남아 있어요')
    expect(container.textContent).not.toContain('지원 뒤 새 글 재확인을 마쳤어요')
    await click('피드백 읽었어요'); await click('재확인 결과 보기')
    expect(container.textContent).toContain('지원 뒤 새 글 재확인을 마쳤어요')
    expect(container.textContent).toContain('도움받은 수행')
  })

  it('does not guess unknown outcomes and resumes from reloaded receipts', async () => {
    mocks.submit.mockResolvedValue({ ok: false, outcomeUnknown: true, error: '응답 결과를 확인하지 못했어요.' })
    await render(); await click('오답 원인 짧게 확인'); await click('미끄러운'); await click('응답 확인')
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('정오를 추정하지 않아요')
    expect(button('응답 확인').disabled).toBe(true)
    expect(container.textContent).not.toContain('이번 확인에서 맞혔어요.')
    mocks.load.mockResolvedValue({ ok: true, support: { ...initial, stage: 'structure', receipts: [{ stage: 'vocabulary', answer: { choice: 0 }, correct: true, recordId: 'recovered' }] } })
    await click('원래 평가 다시 확인')
    expect(container.querySelector('h3')?.textContent).toBe('구조 확인')
    expect(mocks.submit).toHaveBeenCalledOnce()
  })

  it('resumes a confirmed transfer receipt after closing during feedback', async () => {
    const transfer: SupportReady = { ...initial, stage: 'transfer', exercise: null, transferItem: { id: 'new-passage', type: 'order', paragraphIdx: 0, payload: { presented: ['A.', 'B.'] } } }
    mocks.load.mockResolvedValue({ ok: true, support: transfer })
    mocks.submit.mockResolvedValue(success({ ...transfer, stage: 'complete', transferItem: null, receipts: [{ stage: 'transfer', answer: { choice: 1 }, correct: false, recordId: 'confirmed' }] }))
    await render(); await click('오답 원인 짧게 확인'); await click('새 글 답 제출')
    await click('나중에 이어하기'); await click('지원 결과 다시 보기')
    expect(container.querySelector('[data-testid="support-complete"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="transfer-player"]')).toBeNull()
    expect(mocks.submit).toHaveBeenCalledOnce()
  })

  it('discards a late response after the account changes', async () => {
    let resolve!: (value: unknown) => void
    mocks.load.mockReturnValue(new Promise(done => { resolve = done }))
    await render()
    mocks.status = 'changed'
    await render()
    await act(async () => resolve({ ok: true, support: initial }))
    expect(container.textContent).toContain('계정이 바뀌었어요')
    expect(container.textContent).not.toContain('Rain made')
    expect(container.querySelector('button')).toBeNull()
  })
})
