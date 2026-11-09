// apps/web/src/app/(app)/play/wordblitz/__tests__/set-scope-promotion.test.tsx
//
// WordBlitz 는 공용 GamePlayScaffold 를 쓰지 않는 유일한 게임이라 단어별 기록(session.result)을 페이지가 직접 보낸다.
// 그 호출에 「지금 놀고 있는 자료」(content) 가 실려야 record-result 의 lazy 승격(결정 3 · A안)이 성립한다 —
// 빠지면 세트로 들어와 논 단어가 전부 not-mine 으로 끝나 복습 일정에 아무것도 남지 않는다(다른 17종은 scaffold 가 싣는다).
// 훅 드라이버 패턴(dcp-transition-once.test.tsx): 실제 페이지 함수를 호출해 요소 트리의 콜백만 실행한다. DOM · Auth · DB 0.
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { WordScope } from '@/lib/game/use-word-scope'

const hooks = vi.hoisted(() => ({ states: [] as unknown[], refs: [] as { current: unknown }[], stateIndex: 0, refIndex: 0 }))
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useEffect: () => {},
  useMemo: (factory: () => unknown) => factory(),
  useCallback: (fn: unknown) => fn,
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

const doubles = vi.hoisted(() => ({
  scope: null as WordScope | null,
  result: vi.fn(async () => ({ ok: true as const, updated: true as const })),
  recorderInputs: [] as unknown[],
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))
vi.mock('next/dynamic', () => ({ default: () => function WordBlitzGameDouble() { return null } }))
vi.mock('@/components/game/brief/InGameBrief', () => ({ default: () => null, useBriefGate: () => ({ phase: 'ready' }) }))
vi.mock('@/components/game/wordblitz/WordBlitzUI', () => ({ WordBlitzLoading: () => null }))
vi.mock('@/components/game/_shared/PauseControl', () => ({ GamePauseControl: () => null }))
vi.mock('@/components/layout/ResourceContext', () => ({ ResourceContext: () => null }))
vi.mock('@/components/game/GameIdentityNotice', () => ({ GameIdentityNotice: () => null }))
vi.mock('@/lib/game/use-word-scope', () => ({ useGameWordScope: () => doubles.scope }))
vi.mock('@/lib/game/use-session-recorder', () => ({
  useGameSessionRecorder: (input: unknown) => {
    doubles.recorderInputs.push(input)
    return {
      status: 'same',
      flush: () => {},
      countCorrect: () => {},
      countWrong: () => {},
      active: () => true,
      owner: () => 'viewer-a',
      result: doubles.result,
    }
  },
}))

import WordBlitzPage from '../page'

type Props = {
  children?: ReactNode
  scope?: WordScope
  onCorrect?: (word: { en: string; ko: string }, opts?: { assisted?: boolean; chosen?: string }) => void
  onWrong?: (word: { en: string; ko: string }, opts?: { assisted?: boolean; chosen?: string }) => void
}
function find(node: ReactNode, matches: (el: ReactElement<Props>) => boolean): ReactElement<Props> | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<Props>(child)) continue
    if (matches(child)) return child
    const found = find(child.props.children, matches)
    if (found) return found
  }
}

const WORDS = Array.from({ length: 6 }, (_, i) => ({ en: `w${i}`, ko: `뜻${i}` }))
function scopeOf(partial: Partial<WordScope>): WordScope {
  return {
    loading: false,
    kind: 'explicit',
    insufficient: false,
    demo: false,
    words: WORDS,
    title: '세트',
    subtitle: '',
    chapter: null,
    viewerId: 'viewer-a',
    ...partial,
  }
}

/** 페이지 → 라운드(계정 경계 안) → 게임 요소의 콜백 */
function gameCallbacks(): Required<Pick<Props, 'onCorrect' | 'onWrong'>> {
  hooks.stateIndex = 0; hooks.refIndex = 0
  const page = WordBlitzPage()
  const round = find(page, (el) => typeof el.type === 'function' && 'scope' in el.props)
  if (!round) throw new Error('라운드가 마운트되지 않았습니다')
  const roundTree = (round.type as (p: Props) => ReactNode)(round.props)
  const game = find(roundTree, (el) => Boolean(el.props.onCorrect && el.props.onWrong))
  if (!game) throw new Error('게임 요소가 없습니다')
  return { onCorrect: game.props.onCorrect!, onWrong: game.props.onWrong! }
}

beforeEach(() => {
  hooks.states = []; hooks.refs = []
  doubles.result.mockClear()
  doubles.recorderInputs = []
})

describe('WordBlitz 단어별 기록은 지금 놀고 있는 자료를 싣는다(lazy 승격 자격)', () => {
  it('?set= 스코프: 정답 · 오답 기록 모두 content {type:set} 를 싣는다', () => {
    doubles.scope = scopeOf({ set: 'set-1' })
    const { onCorrect, onWrong } = gameCallbacks()
    onCorrect(WORDS[0])
    onWrong(WORDS[1], { chosen: 'w3' })
    expect(doubles.result).toHaveBeenCalledTimes(2)
    expect(doubles.result).toHaveBeenNthCalledWith(1, expect.objectContaining({
      word: 'w0', isCorrect: true, module: 'wordblitz', content: { type: 'set', id: 'set-1' },
    }))
    expect(doubles.result).toHaveBeenNthCalledWith(2, expect.objectContaining({
      word: 'w1', isCorrect: false, module: 'wordblitz', chosen: 'w3', content: { type: 'set', id: 'set-1' },
    }))
  })

  it('?book=&chapter= 스코프: content {type:book, chapter}', () => {
    doubles.scope = scopeOf({ book: 'book-7', chapter: 3 })
    gameCallbacks().onCorrect(WORDS[2], { assisted: true })
    expect(doubles.result).toHaveBeenCalledWith(expect.objectContaining({
      word: 'w2', assisted: true, content: { type: 'book', id: 'book-7', chapter: 3 },
    }))
  })

  it('내 복습 큐(스코프 없음): content {type:mine} — scaffold 와 같은 자', () => {
    doubles.scope = scopeOf({ kind: 'mine', title: '내 복습 단어' })
    gameCallbacks().onWrong(WORDS[4])
    expect(doubles.result).toHaveBeenCalledWith(expect.objectContaining({ word: 'w4', isCorrect: false, content: { type: 'mine' } }))
  })

  it('세션 기록기는 같은 스코프 · wordblitz 모듈로 한 번 만든다(기존 그대로)', () => {
    doubles.scope = scopeOf({ set: 'set-1' })
    gameCallbacks()
    expect(doubles.recorderInputs).toHaveLength(1)
    expect(doubles.recorderInputs[0]).toEqual(expect.objectContaining({ module: 'wordblitz', scope: doubles.scope }))
  })
})
