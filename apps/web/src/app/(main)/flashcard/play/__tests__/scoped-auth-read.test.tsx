// apps/web/src/app/(main)/flashcard/play/__tests__/scoped-auth-read.test.tsx
// 스코프 진입(/flashcard/play?set= · ?text=) — 로그인 조회가 **실패**하면 비로그인 카드로 열지 않는다.
//   예전에는 오류를 버리고 user=null 로 단어를 읽어, 로그인한 학습자에게 「로그인 상태가 바뀌었어요」(계정 경계)를 보였다 ·
//   조회 예외는 페이지 전체 오류로 터졌다. 이제는 같은 범위로 다시 여는 「불러오지 못함」 · 단어 조회 0회.
//   세션 없음(AuthSessionMissingError) · 확정 미로그인 · 정상 세션은 그대로.
// 대역: @/lib/supabase/server 의 getUser · 스코프 단어 조회 · 세션 구성 요소. 실제 Auth/DB 없음.
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

const c = vi.hoisted(() => ({
  user: 'learner-a' as string | null,
  error: null as null | { name: string; message: string },
  throws: false,
  scopedCalls: [] as Array<string | null>,
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (c.throws) throw new Error('controlled getUser rejection')
        return { data: { user: c.user ? { id: c.user } : null }, error: c.error }
      },
    },
  }),
}))
vi.mock('@/lib/flashcard/hub-words', () => ({ fetchDueFlashcardWords: async () => [], adaptPersonalFlashcardRows: async () => [] }))
vi.mock('@/lib/flashcard/scoped-words', () => ({
  fetchScopedFlashcardWords: async (_cl: unknown, scope: { userId: string | null }) => {
    c.scopedCalls.push(scope.userId)
    return { title: '항해 단어', subtitle: '단어장', words: [{ id: 'w1' }, { id: 'w2' }] }
  },
}))
vi.mock('@/components/flashcard/FlashcardSession', () => ({
  FlashcardSession: ({ initialWords }: { initialWords: Array<{ id: string }> }) => <div data-testid="controlled-card-session" data-ids={initialWords.map((w) => w.id).join(',')} />,
}))
vi.mock('@/components/layout/ResourceContext', () => ({ ResourceContext: () => null }))

import FlashcardPlayPage from '../page'

const SET = '11111111-1111-4111-8111-111111111111'
const source = (known: string | undefined): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: async () => known ?? null, testOnlyKnownUserId: () => known })
const render = (el: ReactElement, known: string | undefined = 'learner-a') =>
  renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source(known)}>{el}</StoryAuthSourceContext.Provider>)
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replaceAll('&amp;', '&'))

beforeEach(() => { c.user = 'learner-a'; c.error = null; c.throws = false; c.scopedCalls = [] })

describe('스코프 진입 — 로그인 조회 실패는 비로그인 카드가 아니다', () => {
  it('조회 오류(세션 없음 아님) → 같은 범위 다시 열기 · 계정 바뀜 안내 없음 · 단어 조회 0회', async () => {
    c.user = null
    c.error = { name: 'AuthRetryableFetchError', message: 'fetch failed' }
    const html = render(await FlashcardPlayPage({ searchParams: { set: SET, limit: '20', from: '/wordvault' } }))
    expect(html).toContain('flashcard-scope-unavailable')
    expect(hrefs(html)).toContain(`/flashcard/play?set=${SET}&limit=20&from=%2Fwordvault`)
    expect(html).not.toContain('로그인 상태가 바뀌었어요')
    expect(html).not.toContain('controlled-card-session')
    expect(c.scopedCalls).toEqual([])
  })

  it('조회 예외 → 페이지가 터지지 않고 같은 범위 다시 열기 · 단어 조회 0회', async () => {
    c.throws = true
    const html = render(await FlashcardPlayPage({ searchParams: { set: SET } }))
    expect(html).toContain('flashcard-scope-unavailable')
    expect(hrefs(html)).toContain(`/flashcard/play?set=${SET}`)
    expect(c.scopedCalls).toEqual([])
  })

  it('세션 없음(AuthSessionMissingError) → 기존 비로그인 경로(userId null 로 조회) 그대로', async () => {
    c.user = null
    c.error = { name: 'AuthSessionMissingError', message: 'Auth session missing!' }
    render(await FlashcardPlayPage({ searchParams: { set: SET } }), undefined)
    expect(c.scopedCalls).toEqual([null])
  })

  it('정상 로그인 → 본인 id 로 조회하고 카드 세션', async () => {
    const html = render(await FlashcardPlayPage({ searchParams: { set: SET } }))
    expect(c.scopedCalls).toEqual(['learner-a'])
    expect(html).toContain('controlled-card-session')
    expect(html).toContain('data-ids="w1,w2"')
  })
})
