// apps/web/src/app/(main)/flashcard/play/__tests__/hub-auth-read-error.test.tsx
// T-0395 — 일반 진입(/flashcard/play, 범위 없음)에서 로그인 조회가 **실패**한 것을 「로그인이 필요해요」로 위장하지 않는다.
//   조회 오류(AuthSessionMissingError 가 아닌 오류) · 조회 예외 → 같은 범위(limit · from)로 다시 여는 안내 · 단어 조회 0회.
//   세션 없음(AuthSessionMissingError) · 확정 미로그인 · 빈 큐 · 정상 세션은 그대로. owned 경로 회귀는 owned-set-page.test.tsx.
// 대역: @/lib/supabase/server 의 getUser(user · error 통제) · 단어 조회 · 세션 구성 요소. 실제 Auth/DB 없음.
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

const controlled = vi.hoisted(() => ({ user: 'learner-a' as string | null, authError: false, errorName: 'AuthApiError', throws: false, due: [] as Array<{ id: string }>, dueCalls: 0 }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (controlled.throws) throw new Error('controlled getUser rejection')
        return {
          data: { user: controlled.user ? { id: controlled.user } : null },
          error: controlled.authError ? { name: controlled.errorName, message: 'controlled auth read failure' } : null,
        }
      },
    },
  }),
}))
vi.mock('@/lib/flashcard/hub-words', () => ({
  fetchDueFlashcardWords: async () => { controlled.dueCalls++; return controlled.due },
  adaptPersonalFlashcardRows: async () => [],
}))
vi.mock('@/lib/flashcard/scoped-words', () => ({ fetchScopedFlashcardWords: async () => null }))
vi.mock('@/components/flashcard/FlashcardSession', () => ({
  FlashcardSession: ({ initialWords }: { initialWords: Array<{ id: string }> }) => <div data-testid="controlled-card-session" data-ids={initialWords.map((w) => w.id).join(',')} />,
}))
vi.mock('@/components/layout/ResourceContext', () => ({ ResourceContext: () => null }))

import FlashcardPlayPage from '../page'

const source = (known: string | undefined): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: async () => known ?? null, testOnlyKnownUserId: () => known })
const render = (el: ReactElement, known: string | undefined = 'learner-a') =>
  renderToStaticMarkup(<StoryAuthSourceContext.Provider value={source(known)}>{el}</StoryAuthSourceContext.Provider>)
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replaceAll('&amp;', '&'))

beforeEach(() => { controlled.user = 'learner-a'; controlled.authError = false; controlled.errorName = 'AuthApiError'; controlled.throws = false; controlled.due = []; controlled.dueCalls = 0 })

describe('일반 진입 — 로그인 조회 실패는 로그인 필요가 아니다', () => {
  it('조회 오류(user=null): 로그인 안내 없이 같은 범위 다시 열기, 단어 조회 0회', async () => {
    controlled.user = null
    controlled.authError = true
    const html = render(await FlashcardPlayPage({ searchParams: { limit: '20', from: '/wordvault' } }), undefined)
    expect(html).not.toContain('로그인이 필요해요')
    expect(hrefs(html)).not.toContain('/login')
    expect(html).toContain('flashcard-hub-unavailable')
    expect(html).toMatch(/role="alert"/)
    expect(hrefs(html)).toContain('/flashcard/play?limit=20&from=%2Fwordvault')
    expect(controlled.dueCalls).toBe(0)
  })

  it('조회 오류인데 user 가 함께 와도 신뢰하지 않는다 — 다시 열기, 단어 조회 0회', async () => {
    controlled.authError = true
    const html = render(await FlashcardPlayPage({ searchParams: {} }))
    expect(html).toContain('flashcard-hub-unavailable')
    expect(hrefs(html)).toContain('/flashcard/play')
    expect(html).not.toContain('controlled-card-session')
    expect(controlled.dueCalls).toBe(0)
  })

  it('getUser 가 예외로 끝나도(rejected) 다시 열기, 단어 조회 0회', async () => {
    controlled.throws = true
    const html = render(await FlashcardPlayPage({ searchParams: { limit: '20' } }), undefined)
    expect(html).toContain('flashcard-hub-unavailable')
    expect(html).not.toContain('로그인이 필요해요')
    expect(hrefs(html)).toContain('/flashcard/play?limit=20')
    expect(controlled.dueCalls).toBe(0)
  })

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', '%2F%2Fevil.example', 'javascript:alert(1)'])('다시 열기 · 돌아가기 주소는 빠져나가는 from(%s)을 싣지 않는다', async (from) => {
    controlled.user = null
    controlled.authError = true
    const html = render(await FlashcardPlayPage({ searchParams: { limit: '10', from } }), undefined)
    expect(hrefs(html).some((h) => /evil\.example|javascript:/i.test(h))).toBe(false)
    expect(hrefs(html)).toContain('/flashcard/play?limit=10')
  })
})

describe('회귀 — 오류가 아닌 경우는 그대로', () => {
  it('세션 없음(AuthSessionMissingError) = 확정 손님: 기존 로그인 안내, 단어 조회 0회', async () => {
    controlled.user = null
    controlled.authError = true
    controlled.errorName = 'AuthSessionMissingError'
    const html = render(await FlashcardPlayPage({ searchParams: { limit: '20' } }), undefined)
    expect(html).toContain('로그인이 필요해요')
    expect(html).not.toContain('flashcard-hub-unavailable')
    expect(controlled.dueCalls).toBe(0)
  })

  it('진짜 미로그인(오류 없음): 기존 로그인 안내', async () => {
    controlled.user = null
    const html = render(await FlashcardPlayPage({ searchParams: { limit: '20' } }), undefined)
    expect(html).toContain('로그인이 필요해요')
    expect(html).not.toContain('flashcard-hub-unavailable')
    expect(controlled.dueCalls).toBe(0)
  })

  it('로그인 · 단어 0개: 기존 빈 안내', async () => {
    const html = render(await FlashcardPlayPage({ searchParams: {} }))
    expect(html).toContain('복습할 단어가 아직 없어요')
    expect(controlled.dueCalls).toBe(1)
  })

  it('로그인 · 단어 있음: limit 만큼 세션', async () => {
    controlled.due = [{ id: 'w1' }, { id: 'w2' }, { id: 'w3' }]
    const html = render(await FlashcardPlayPage({ searchParams: { limit: '2' } }))
    expect(html).toContain('data-ids="w1,w2"')
    expect(html).not.toContain('flashcard-hub-unavailable')
  })
})
