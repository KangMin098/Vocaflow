// apps/web/src/components/flashcard/__tests__/session-owned-queue.test.tsx
//
// 카드 세션의 새 평가는 **판 주인(viewerId)의 큐**에 남는다 — 전역 대기열 주인이 아직 미정이어도.
// 예전에는 pushPendingResult(전역 주인)만 썼다. 전역 주인은 마운트 뒤 flush-session 이 브라우저 세션을 읽어야 정해지므로,
// 그 전에(또는 세션 읽기가 실패하면) 넣은 평가는 주인 없이 보류되고 T-0172 규칙상 인수되지 않아 영영 반영되지 않았다.
// 훅 드라이버 패턴(실제 컴포넌트 함수 호출 · DOM 없음 · 네트워크 0) + 실제 session-storage(localStorage 대역) · 실제 push-owned.
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FlashcardWord, SRSRating, SessionStats } from '@/types/flashcard'

class MemStorage {
  private m = new Map<string, string>()
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  clear() {
    this.m.clear()
  }
}
;(globalThis as unknown as { window: unknown }).window = globalThis
;(globalThis as unknown as { localStorage: MemStorage }).localStorage = new MemStorage()
;(globalThis as unknown as { sessionStorage: MemStorage }).sessionStorage = new MemStorage()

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

vi.mock('@/lib/scores/record-score', () => ({ useRecordGameScore: () => {}, recordGameScore: vi.fn(), recordGameScoreWithStatus: vi.fn() }))
vi.mock('next/link', () => ({ default: () => null }))
vi.mock('@/components/recommend/NextActionCard', () => ({ NextActionCard: () => null }))
vi.mock('@/components/flashcard/DifficultWordRecall', () => ({ DifficultWordRecall: () => null }))
vi.mock('@/lib/recommend/use-next-action', () => ({ useNextAction: () => undefined }))
vi.mock('@/hooks/useSrsFlushOnLeave', () => ({ useSrsFlushOnLeave: () => {} }))
vi.mock('@/hooks/useSpeechSynthesis', () => ({ useSpeechSynthesis: () => ({ speak: () => {}, cancel: () => {}, isPlaying: false, supported: false }) }))
vi.mock('@/lib/srs/flush-session', () => ({ flushPendingSession: vi.fn(), flushScopedPending: vi.fn() }))
// 세션 훅 — 뒤집힌 카드 하나(평가 가능 상태)
const session = vi.hoisted(() => ({ submitted: [] as string[] }))
vi.mock('@/hooks/useFlashcardSession', () => ({
  useFlashcardSession: () => ({
    currentWord: word, currentIdx: 0, queue: [word], phase: 'flipped', isComplete: false, cardChangeKey: 0, stats,
    transitionToFlippable: () => {}, submitFirstJudge: () => {}, flipCard: () => {}, submitRating: (r: string) => { session.submitted.push(r) }, goToNextCard: () => {},
  }),
}))

import { createNewCard } from '@/lib/srs'
import { setSrsQueueOwner } from '@/lib/srs/session-storage'
import { createInitialSRS } from '@/lib/srs/sm2'

import { FlashcardSession, flashcardQueueOwner } from '../FlashcardSession'
import { SRSBar } from '../SRSBar'

const stats: SessionStats = {
  totalCards: 1, studiedCards: 0, startTime: new Date('2026-11-09T00:00:00Z'), durationSeconds: 0,
  ratingCounts: { again: 0, hard: 0, good: 0, easy: 0 }, difficultWords: [], honestyScore: 0,
}
const word: FlashcardWord = {
  id: 'w1', text: 'harbor', meaning: '항구', pronunciation: '', pos: 'n.', exampleSentence: '', exampleSentenceWithBlank: '',
  textId: 't', textTitle: 'T', textChapter: '',
  srs: createInitialSRS(),
  srsV2: createNewCard('w1', new Date('2026-11-01T00:00:00Z')),
}

type Props = { children?: ReactNode; onJudge?: (r: SRSRating) => void }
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

/** 세션을 그려 평가 단추(SRSBar)의 onJudge 를 꺼낸다 */
function judgeOf(viewerId: string | null | undefined): (r: SRSRating) => void {
  const outer = render(FlashcardSession, { initialWords: [word], backHref: '/flashcard', viewerId })
  const body = find(outer, (el) => typeof el.type === 'function')
  if (!body) throw new Error('세션 본체가 없습니다')
  const tree = render(body.type as (p: unknown) => ReactNode, body.props)
  const bar = find(tree, (el) => el.type === SRSBar)
  if (!bar?.props.onJudge) throw new Error('평가 단추가 없습니다')
  return bar.props.onJudge
}

const raw = () => JSON.parse(localStorage.getItem('srs_pending') ?? '[]') as { word: string; owner?: string; module: string }[]

beforeEach(() => {
  hooks.states = []; hooks.refs = []; session.submitted = []
  localStorage.clear()
  setSrsQueueOwner(null)
})

describe('카드 세션의 새 평가는 판 주인의 큐에 남는다', () => {
  it('전역 주인 미정 + viewerId 있음 → 그 사람 몫으로 명시해 담는다(주인 없는 보류 아님)', () => {
    judgeOf('owner-a')('good')
    expect(raw()).toEqual([expect.objectContaining({ word: 'harbor', module: 'flashcard', owner: 'owner-a' })])
    expect(session.submitted).toEqual(['good'])
  })

  it('전역 주인 = viewerId → 예전과 같이 그 주인으로 담는다', () => {
    setSrsQueueOwner('owner-a')
    judgeOf('owner-a')('again')
    expect(raw()).toEqual([expect.objectContaining({ word: 'harbor', owner: 'owner-a' })])
  })

  it('전역 주인이 다른 사람이면 넣지 않는다 — 그 사람의 큐가 되면 안 된다', () => {
    setSrsQueueOwner('owner-b')
    judgeOf('owner-a')('good')
    expect(raw()).toEqual([])
  })

  it('viewerId 를 모르는 호출(미지정)은 예전 그대로 — 전역 주인으로 담는다', () => {
    setSrsQueueOwner('owner-c')
    judgeOf(undefined)('hard')
    expect(raw()).toEqual([expect.objectContaining({ word: 'harbor', owner: 'owner-c' })])
  })

  it('flashcardQueueOwner — pushOwnedResult 와 같은 자', () => {
    expect(flashcardQueueOwner(null, 'a')).toBe('a')
    expect(flashcardQueueOwner('a', 'a')).toBe('a')
    expect(flashcardQueueOwner('b', 'a')).toBeNull()
    expect(flashcardQueueOwner('b', undefined)).toBe('b')
    expect(flashcardQueueOwner(null, null)).toBeNull()
  })
})
