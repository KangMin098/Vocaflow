// apps/web/src/components/practice/__tests__/dcp-transition-once.test.tsx
import { Children, isValidElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DcpGradeOk, DcpGradeResult, DcpItem } from '@/lib/learner/dcp'
import { DcpPlayer } from '../DcpPlayer'

// Keep hook values between explicit renders and batch callback calls before rendering.
// Only the real player's element callbacks run; no DOM, server action or network.
const hooks = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], stateIndex: 0, refIndex: 0 }))
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useEffect: () => {},
  useState: (initial: unknown) => {
    const index = hooks.stateIndex++
    if (!(index in hooks.states)) hooks.states[index] = initial
    return [hooks.states[index], (next: unknown) => {
      hooks.states[index] = typeof next === 'function' ? next(hooks.states[index]) : next
    }]
  },
  useRef: (initial: unknown) => {
    const index = hooks.refIndex++
    return hooks.refs[index] ?? (hooks.refs[index] = { current: initial })
  },
}))
vi.mock('@/lib/learner/dcp-actions', () => ({ gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() }))

type Props = { children?: ReactNode; onSubmit?: (answer: Record<string, unknown>) => Promise<void>; onNext?: () => void; 'aria-label'?: string }
function find(node: ReactNode, matches: (props: Props) => boolean): Props | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Props>(child)) continue
    if (matches(child.props)) return child.props
    const found = find(child.props.children, matches)
    if (found) return found
  }
}
const items: DcpItem[] = ['a', 'b', 'c'].map((id) => ({ id, type: 'order', paragraphIdx: 0, payload: { presented: ['First.', 'Second.', 'Third.'] } }))
const success: DcpGradeOk = { ok: true, correct: true, attemptId: 'synthetic-attempt', answerKey: null }
const answer = { order: [0, 1, 2] }
const grade = vi.fn<[string, Record<string, unknown>], Promise<DcpGradeResult>>()
const onGraded = vi.fn()
const doneCopy = vi.fn(({ total, correct }: { total: number; correct: number }) => ({ title: '연습 완료', body: `${correct}/${total}` }))
function render() {
  hooks.stateIndex = 0; hooks.refIndex = 0
  return DcpPlayer({ items, grade, onGraded, doneCopy, revisit: true })
}
function submit() {
  const callback = find(render(), (props) => Boolean(props.onSubmit))?.onSubmit
  if (!callback) throw new Error('제출할 문항이 없습니다')
  return callback
}
function next() {
  const callback = find(render(), (props) => Boolean(props.onNext))?.onNext
  if (!callback) throw new Error('채점 피드백이 없습니다')
  return callback
}
beforeEach(() => {
  hooks.states = []; hooks.refs = []
  vi.clearAllMocks(); grade.mockReset(); grade.mockResolvedValue(success)
})

describe('실제 DcpPlayer 제출과 다음 전환은 한 번씩 소비한다', () => {
  it('같은 렌더의 제출이 겹쳐도 grade와 성공 통지는 한 번이다', async () => {
    const run = submit()
    await Promise.all([run(answer), run(answer)])
    expect(grade).toHaveBeenCalledTimes(1)
    expect(onGraded).toHaveBeenCalledTimes(1)
    expect(grade).toHaveBeenCalledWith('a', answer)
  })

  it('성공 피드백 뒤 오래된 제출 callback은 다시 채점하지 않는다', async () => {
    const run = submit()
    await run(answer)
    render()
    await run(answer)
    expect(grade).toHaveBeenCalledTimes(1)
    expect(onGraded).toHaveBeenCalledTimes(1)
  })

  it('같은 다음 callback을 두 번 실행해도 미채점 두 번째 문항을 건너뛰지 않는다', async () => {
    await submit()(answer)
    const advance = next()
    advance(); advance()
    expect(find(render(), (props) => props['aria-label'] === '2번 문항')).toBeDefined()
    await submit()(answer)
    expect(grade.mock.calls.map(([id]) => id)).toEqual(['a', 'b'])
  })

  it('다음 문항에 도착하면 이전 제출과 이전 다음 callback을 다시 사용할 수 없다', async () => {
    const oldSubmit = submit()
    await oldSubmit(answer)
    const oldNext = next()
    oldNext()
    await oldSubmit(answer)
    expect(grade).toHaveBeenCalledTimes(1)
    await submit()(answer)
    oldNext()
    expect(find(render(), (props) => props['aria-label'] === '2번 문항')).toBeDefined()
    expect(grade.mock.calls.map(([id]) => id)).toEqual(['a', 'b'])
    next()()
    expect(find(render(), (props) => props['aria-label'] === '3번 문항')).toBeDefined()
  })

  it.each(['reject', 'failed', 'unknown'] as const)('채점 %s 후에는 고른 답을 명시적으로 다시 제출할 수 있다', async (failure) => {
    if (failure === 'reject') grade.mockRejectedValueOnce(new Error('Synthetic failure'))
    else grade.mockResolvedValueOnce({ ok: false, error: 'Synthetic failure', ...(failure === 'unknown' ? { outcomeUnknown: true } : {}) })
    await submit()(answer)
    expect(onGraded).not.toHaveBeenCalled()
    expect(find(render(), (props) => Boolean(props.onNext))).toBeUndefined()
    await submit()(answer)
    expect(grade).toHaveBeenCalledTimes(2)
    expect(grade.mock.calls[0]).toEqual(grade.mock.calls[1])
    expect(onGraded).toHaveBeenCalledTimes(1)
  })

  it('세 문항을 각각 채점한 완료 집계와 성공 통지는 중복되지 않는다', async () => {
    for (const item of items) {
      const run = submit()
      await Promise.all([run(answer), run(answer)])
      expect(grade).toHaveBeenLastCalledWith(item.id, answer)
      const advance = next()
      advance(); advance()
    }
    render()
    expect(doneCopy).toHaveBeenLastCalledWith({ total: 3, correct: 3 })
    expect(grade).toHaveBeenCalledTimes(3)
    expect(onGraded).toHaveBeenCalledTimes(3)
  })
})
