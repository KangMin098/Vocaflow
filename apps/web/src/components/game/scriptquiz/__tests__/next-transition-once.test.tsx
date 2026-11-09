// apps/web/src/components/game/scriptquiz/__tests__/next-transition-once.test.tsx
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { QuizSession } from '../types'

// Reuse the deterministic hook driver pattern from dcp-transition-once.test.tsx.
// Batch the real component's callbacks before rendering; no browser, Auth or DB.
const hooks = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], stateIndex: 0, refIndex: 0 }))
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useEffect: () => {},
  useMemo: (factory: () => unknown) => factory(),
  useContext: () => ({}),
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
vi.mock('@/components/library/story/use-story-auth-guard', () => ({
  StoryAuthSourceContext: {},
  browserStoryAuthSource: () => ({}),
  useStoryAuthGuard: () => ({ status: 'same', guard: {
    status: 'same', generation: 1, token: () => 1, isCurrent: (generation: number) => generation === 1,
    subscribe: () => () => {}, recheck: () => {},
  } }),
}))
vi.mock('@/lib/recommend/use-next-action', () => ({ useNextAction: () => null }))
vi.mock('@/lib/scriptquiz/grade-actions', () => ({ gradeScriptQuizAnswer: vi.fn() }))
vi.mock('@/lib/scores/record-score', () => ({ recordGameScoreWithStatus: vi.fn() }))
vi.mock('@/lib/srs/session-storage', () => ({ pushPendingTextResult: vi.fn() }))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))

import { gradeScriptQuizAnswer } from '@/lib/scriptquiz/grade-actions'
import { recordGameScoreWithStatus } from '@/lib/scores/record-score'
import { pushPendingTextResult } from '@/lib/srs/session-storage'
import { ScriptQuiz } from '../ScriptQuiz'

type Props = {
  children?: ReactNode
  questionIdx?: number
  onStart?: () => void
  onSelect?: (index: number) => Promise<void>
  onNext?: () => void
  onRetry?: () => void
  totalQ?: number
  gradeError?: string | null
  selectedIdx?: number | null
}
const session: QuizSession = {
  textTitle: 'Synthetic chapter', source: { kind: 'book', bookId: 'book', chapterIdx: 1 },
  questions: ['q1', 'q2', 'q3'].map(id => ({ id, type: 'multiple', question: id, options: [{ text: 'A' }, { text: 'B' }] })),
}
let renderSession: (props: object) => ReactElement
let boundProps: object
function render() {
  hooks.stateIndex = 0; hooks.refIndex = 0
  return renderSession(boundProps)
}
function find(node: ReactNode, matches: (props: Props) => boolean): Props | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Props>(child)) continue
    if (matches(child.props)) return child.props
    const hit = find(child.props.children, matches)
    if (hit) return hit
  }
}
const question = () => {
  const props = find(render(), props => props.onSelect !== undefined)
  if (!props?.onSelect || !props.onNext) throw new Error('Question missing')
  return props as Props & { onSelect: (index: number) => Promise<void>; onNext: () => void }
}
beforeEach(() => {
  hooks.states = []; hooks.refs = []; hooks.stateIndex = 0; hooks.refIndex = 0
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-09T00:00:00Z'))
  vi.stubGlobal('window', { setTimeout, clearTimeout })
  vi.mocked(gradeScriptQuizAnswer).mockReset().mockResolvedValue({ ok: true, correct: true, correctIndex: 0, sourceSnippet: '' })
  vi.mocked(recordGameScoreWithStatus).mockReset().mockResolvedValue('accepted')
  vi.mocked(pushPendingTextResult).mockReset()
  const element = ScriptQuiz({ viewerId: 'learner', session }) as ReactElement<object>
  renderSession = element.type as typeof renderSession
  boundProps = element.props
  find(render(), props => props.onStart !== undefined)?.onStart?.()
})
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('ScriptQuiz consumes each feedback transition once', () => {
  it('two next actions from one feedback do not skip an unanswered question', async () => {
    await question().onSelect(0)
    const next = question().onNext
    next(); next()
    expect(question().questionIdx).toBe(1)
    await question().onSelect(1)
    expect(vi.mocked(gradeScriptQuizAnswer).mock.calls.map(([, id]) => id)).toEqual(['q1', 'q2'])
  })

  it('old feedback cannot advance a later question after it has been graded', async () => {
    await question().onSelect(0)
    const oldNext = question().onNext
    oldNext()
    await question().onSelect(1)
    oldNext()
    expect(question().questionIdx).toBe(1)
    question().onNext()
    expect(question().questionIdx).toBe(2)
  })

  it('three graded questions finish with one score and one pending result', async () => {
    for (let i = 0; i < session.questions.length; i++) {
      expect(question().questionIdx).toBe(i)
      await question().onSelect(0)
      const next = question().onNext
      next(); next()
    }
    await vi.waitFor(() => expect(pushPendingTextResult).toHaveBeenCalledTimes(1))
    expect(recordGameScoreWithStatus).toHaveBeenCalledTimes(1)
    expect(recordGameScoreWithStatus).toHaveBeenCalledWith(expect.objectContaining({ totalQuestions: 3, correctCount: 3 }))
    expect(pushPendingTextResult).toHaveBeenCalledTimes(1)
    expect(gradeScriptQuizAnswer).toHaveBeenCalledTimes(3)
    expect(find(render(), props => props.totalQ === 3)).toBeDefined()
  })

  it('retry starts a fresh round without reviving callbacks from the previous round', async () => {
    let oldFirstNext!: () => void
    for (let i = 0; i < session.questions.length; i++) {
      await question().onSelect(0)
      const next = question().onNext
      if (i === 0) oldFirstNext = next
      next()
    }
    await vi.waitFor(() => expect(pushPendingTextResult).toHaveBeenCalledTimes(1))
    const retry = find(render(), props => props.onRetry !== undefined)?.onRetry
    expect(retry).toBeDefined()
    retry!()
    await question().onSelect(0)
    oldFirstNext()
    expect(question().questionIdx).toBe(0)
    question().onNext()
    expect(question().questionIdx).toBe(1)
    expect(recordGameScoreWithStatus).toHaveBeenCalledTimes(1)
  })

  it('a thrown grading action shows learner copy, not raw text, and stays unanswered', async () => {
    vi.mocked(gradeScriptQuizAnswer).mockRejectedValueOnce(new Error('PGRST internal: relation leaked'))
    await question().onSelect(1)
    const q = question()
    expect(q.gradeError).toBe('지금은 채점할 수 없어요. 다시 시도해 주세요.')
    expect(q.selectedIdx).toBeNull()
    expect(q.questionIdx).toBe(0)
    await q.onSelect(0)
    expect(question().gradeError).toBeNull()
    expect(gradeScriptQuizAnswer).toHaveBeenCalledTimes(2)
  })
})
