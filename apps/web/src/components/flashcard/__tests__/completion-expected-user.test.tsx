// apps/web/src/components/flashcard/__tests__/completion-expected-user.test.tsx
//
// 완료 화면의 scores 적재는 **판의 주인(서버가 단어를 읽은 사람)** 을 expectedUserId 로 싣는다 — SpellForgeCompletion ·
// PairFlip · 아케이드 레코더와 같은 인자. 없으면 저장 시점의 로그인 사용자에게 적재되어, 다른 탭에서 바뀐 계정(B)이
// A 의 세션 점수를 받는다. 훅 드라이버 패턴(실제 컴포넌트 함수 호출 · DOM 없음 · 네트워크 0).
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FlashcardWord, SessionStats } from '@/types/flashcard'

const hooks = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], stateIndex: 0, refIndex: 0 }))
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useEffect: () => {},
  useLayoutEffect: () => {},
  useMemo: (factory: () => unknown) => factory(),
  useCallback: (fn: unknown) => fn,
  useState: (initial: unknown) => {
    const index = hooks.stateIndex++
    if (!(index in hooks.states)) hooks.states[index] = typeof initial === 'function' ? (initial as () => unknown)() : initial
    return [hooks.states[index], (next: unknown) => {
      hooks.states[index] = typeof next === 'function' ? (next as (p: unknown) => unknown)(hooks.states[index]) : next
    }]
  },
  useRef: (initial: unknown) => {
    const index = hooks.refIndex++
    return hooks.refs[index] ?? (hooks.refs[index] = { current: initial })
  },
}))

const captured = vi.hoisted(() => ({ inputs: [] as Record<string, unknown>[] }))
vi.mock('@/lib/scores/record-score', () => ({
  useRecordGameScore: (input: Record<string, unknown> | null) => { if (input) captured.inputs.push(input) },
  recordGameScore: vi.fn(),
  recordGameScoreWithStatus: vi.fn(),
}))
vi.mock('next/link', () => ({ default: () => null }))
vi.mock('@/components/recommend/NextActionCard', () => ({ NextActionCard: () => null }))
vi.mock('@/components/flashcard/DifficultWordRecall', () => ({ DifficultWordRecall: () => null }))
// FlashcardSession 의 주변 훅 — 완료 상태 하나만 만든다
vi.mock('@/hooks/useFlashcardSession', () => ({
  useFlashcardSession: () => ({
    currentWord: null, currentIdx: 1, queue: [], phase: 'recall', isComplete: true, cardChangeKey: 0, stats,
    transitionToFlippable: () => {}, submitFirstJudge: () => {}, flipCard: () => {}, submitRating: () => {}, goToNextCard: () => {},
  }),
}))
vi.mock('@/lib/recommend/use-next-action', () => ({ useNextAction: () => undefined }))
vi.mock('@/hooks/useSrsFlushOnLeave', () => ({ useSrsFlushOnLeave: () => {} }))
vi.mock('@/hooks/useSpeechSynthesis', () => ({ useSpeechSynthesis: () => ({ speak: () => {}, cancel: () => {}, isPlaying: false, supported: false }) }))
vi.mock('@/lib/srs/flush-session', () => ({ flushPendingSession: vi.fn(), flushScopedPending: vi.fn() }))
vi.mock('@/lib/srs/session-storage', () => ({ getPendingResults: () => [], getSrsQueueOwner: () => null, hasPendingResult: () => false, pendingKey: () => '', pushPendingResult: vi.fn(), pushPendingResultAs: vi.fn() }))

import { CompletionState } from '../CompletionState'
import { FlashcardSession } from '../FlashcardSession'

const stats: SessionStats = {
  totalCards: 1, studiedCards: 1, startTime: new Date('2026-11-09T00:00:00Z'), durationSeconds: 60,
  ratingCounts: { again: 0, hard: 0, good: 1, easy: 0 }, difficultWords: [], honestyScore: 0,
}
const word: FlashcardWord = {
  id: 'w1', text: 'harbor', meaning: '항구', pronunciation: '', pos: 'n.', exampleSentence: '', exampleSentenceWithBlank: '',
  textId: 't', textTitle: 'T', textChapter: '',
  srs: { easinessFactor: 2.5, interval: 0, repetitions: 0, nextReviewAt: new Date('2026-11-01T00:00:00Z'), lapses: 0 },
}

type Props = { children?: ReactNode; viewerId?: string | null }
function find(node: ReactNode, matches: (el: ReactElement<Props>) => boolean): ReactElement<Props> | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Props>(child)) continue
    if (matches(child)) return child
    const found = find(child.props.children, matches)
    if (found) return found
  }
}
function render<T>(component: (p: T) => ReactNode, props: T): ReactNode {
  hooks.stateIndex = 0; hooks.refIndex = 0
  return component(props)
}

beforeEach(() => { hooks.states = []; hooks.refs = []; captured.inputs = [] })

describe('Flashcard 완료 화면의 scores 적재는 판의 주인을 expectedUserId 로 싣는다', () => {
  it('CompletionState viewerId → expectedUserId(같은 값)', () => {
    render(CompletionState, { stats, backHref: '/flashcard', onRestart: () => {}, viewerId: 'viewer-a' })
    expect(captured.inputs).toHaveLength(1)
    expect(captured.inputs[0]).toEqual(expect.objectContaining({ module: 'flashcard', expectedUserId: 'viewer-a' }))
  })

  it('로그인 없이 시작한 세션(viewerId null) → expectedUserId null(아무에게도 적재하지 않는다)', () => {
    render(CompletionState, { stats, backHref: '/flashcard', onRestart: () => {}, viewerId: null })
    expect(captured.inputs[0]).toEqual(expect.objectContaining({ expectedUserId: null }))
  })

  it('주인을 모르는 호출(viewerId 생략)은 기존 그대로 — expectedUserId 키 없음', () => {
    render(CompletionState, { stats, backHref: '/flashcard', onRestart: () => {} })
    expect('expectedUserId' in captured.inputs[0]).toBe(false)
  })

  it('FlashcardSession 은 받은 viewerId 를 완료 화면까지 넘긴다', () => {
    const outer = render(FlashcardSession, { initialWords: [word], backHref: '/flashcard', viewerId: 'viewer-a' })
    const body = find(outer, (el) => typeof el.type === 'function')
    if (!body) throw new Error('세션 본체가 없습니다')
    const tree = render(body.type as (p: Props) => ReactNode, body.props)
    const completion = find(tree, (el) => el.type === CompletionState)
    if (!completion) throw new Error('완료 화면이 없습니다')
    expect(completion.props.viewerId).toBe('viewer-a')
    render(CompletionState, completion.props as Parameters<typeof CompletionState>[0])
    expect(captured.inputs.at(-1)).toEqual(expect.objectContaining({ module: 'flashcard', expectedUserId: 'viewer-a' }))
  })
})
