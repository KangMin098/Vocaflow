// apps/web/src/app/(main)/spellforge/__tests__/hub-auth-read.test.tsx
// SpellForge 허브(서버 page) — 신원 조회 실패를 「연습할 단어 0개 · 기록 없음」 빈 화면으로 보여 주지 않는다(T-0402).
//   세션이 없을 뿐(AuthSessionMissingError)이면 비로그인 → 기존 빈 화면 그대로. 그 밖의 오류 · 거부는 「불러오지 못함」 + /spellforge 다시 열기.
//   Supabase 서버 클라이언트 · 큐 · 점수 조회는 대역(double)이다 — 실제 Auth · DB 요청 0.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  mode: 'user' as 'user' | 'guest' | 'auth-error' | 'auth-throws' | 'auth-missing',
  queueCalls: 0,
  recentCalls: 0,
  bestCalls: 0,
  words: [] as unknown[],
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => '/spellforge', useSearchParams: () => new URLSearchParams() }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (st.mode === 'auth-throws') throw new Error('auth service down')
        if (st.mode === 'auth-error') return { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed', status: 0 } }
        if (st.mode === 'auth-missing') return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } }
        if (st.mode === 'guest') return { data: { user: null }, error: null }
        return { data: { user: { id: 'u1' } }, error: null }
      },
    },
  }),
}))
vi.mock('@/lib/learner/session-queue-query', () => ({
  fetchSessionQueue: async () => {
    st.queueCalls++
    return { words: st.words, vocabTotal: st.words.length, capped: false }
  },
}))
vi.mock('@/lib/scores/recent', () => ({
  fetchRecentScores: async () => {
    st.recentCalls++
    return []
  },
  fetchBestScore: async () => {
    st.bestCalls++
    return null
  },
}))

import SpellForgeHubPage from '../page'

async function render() {
  return renderToStaticMarkup(await SpellForgeHubPage())
}
const calls = () => st.queueCalls + st.recentCalls + st.bestCalls

beforeEach(() => {
  st.queueCalls = 0
  st.recentCalls = 0
  st.bestCalls = 0
  st.words = []
})

describe('SpellForge 허브 — 신원 조회 실패는 빈 화면이 아니다', () => {
  it.each([
    ['resolved 오류(AuthRetryableFetchError)', 'auth-error'],
    ['getUser 거부', 'auth-throws'],
  ] as const)('%s → 불러오지 못함 · /spellforge 다시 열기 · 큐 · 최근 · 최고 조회 0 · 빈 문구 아님', async (_n, mode) => {
    st.mode = mode
    const html = await render()
    expect(html).toMatch(/불러오지 못했어요/)
    expect(html).toMatch(/href="\/spellforge"/)
    expect(html).not.toMatch(/연습할 단어가 아직 없어요/)
    expect(html).not.toMatch(/아직 이 모듈 기록이 없어요/)
    expect(html).not.toMatch(/0개/)
    expect(calls()).toBe(0)
  })

  it('다시 열기 링크는 44px 이상 높이 클래스 · 보이는 포커스 클래스를 갖는다', async () => {
    st.mode = 'auth-error'
    const a = /<a[^>]*href="\/spellforge"[^>]*>/.exec(await render())?.[0] ?? ''
    expect(a).toMatch(/min-h-11/)
    expect(a).toMatch(/focus-visible:ring/)
  })

  it.each([
    ['세션 없음(AuthSessionMissingError) — 비로그인', 'auth-missing'],
    ['user null · 오류 없음 — 비로그인', 'guest'],
  ] as const)('%s → 기존 빈 화면 그대로 · 조회 0', async (_n, mode) => {
    st.mode = mode
    const html = await render()
    expect(html).not.toMatch(/불러오지 못했어요/)
    expect(html).toMatch(/연습할 단어가 아직 없어요|0개/)
    expect(calls()).toBe(0)
  })

  it('로그인 · 빈 큐 → 기존 빈 화면 · 큐 · 최근 · 최고 각 1회', async () => {
    st.mode = 'user'
    const html = await render()
    expect(html).not.toMatch(/불러오지 못했어요/)
    expect([st.queueCalls, st.recentCalls, st.bestCalls]).toEqual([1, 1, 1])
  })

  it('로그인 · 단어 있음 → 큐 그대로(내 단어 N개)', async () => {
    st.mode = 'user'
    st.words = [
      { id: 'w1', word: 'alpha', meaning: 'a', due: null, state: 'new', stability: null, lastReview: null },
      { id: 'w2', word: 'beta', meaning: 'b', due: null, state: 'new', stability: null, lastReview: null },
    ]
    const html = await render()
    expect(html).toMatch(/내 단어 2개/)
    expect(html).not.toMatch(/불러오지 못했어요/)
  })
})
