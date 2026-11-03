// apps/web/src/app/(main)/library/textbooks/__tests__/shelf-auth-read.test.tsx
// T-0434 — 실제 /library/textbooks page + 실제 fetchMyTextbooks + 실제 ShelfScreen 구성.
//   신원 조회가 실패하면 로그인한 학습자에게 「담으려면 로그인」을 팔지 않고, 공개 서가는 그대로 그린다.
//   서버 클라이언트 · 재고 조회(fetchTextbookShelf)는 대역 — 실제 Auth · DB 요청 0.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Inventory } from '@vocaflow/library-pipeline'

import { buildShelf } from '@/lib/textbook/shelf'

const st = vi.hoisted(() => ({
  mode: 'user' as 'user' | 'guest' | 'auth-error' | 'auth-throws',
  queries: 0,
}))

vi.mock('server-only', () => ({}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
  usePathname: () => '/library/textbooks',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        if (st.mode === 'auth-throws') throw new Error('auth service down')
        if (st.mode === 'auth-error') return { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed', status: 0 } }
        if (st.mode === 'guest') return { data: { user: null }, error: null }
        return { data: { user: { id: 'u1' } }, error: null }
      },
    },
    from: () => {
      st.queries++
      const q = { select: () => q, eq: () => q, order: async () => ({ data: [], error: null }) }
      return q
    },
  }),
}))

const TYPES = ['vocab_choice', 'blank_word', 'grammar_choice', 'order', 'insert', 'irrelevant', 'word_meaning', 'spell_blank', 'word_order', 'unit_vocab', 'unit_grammar', 'grammar_fix', 'rhyme']
const inventory: Inventory = TYPES.flatMap((type) => [1, 2, 3, 4, 5, 6, 7].map((vLevel) => ({ type: type as never, vLevel, count: 900 })))
const sources = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((lv) => [lv, { original: 400, plos: 200, voa: 120 }]))
const explained = Object.fromEntries(TYPES.flatMap((t) => [1, 2, 3, 4, 5, 6, 7].map((lv) => [`${t}|${lv}`, 600])))
const SHELF = buildShelf(inventory, sources, true, undefined, true, explained)

vi.mock('@/lib/textbook/shelf-query', () => ({ fetchTextbookShelf: async () => SHELF }))

import TextbooksPage from '../page'

const LOGIN_CTA = /담으려면 로그인/

beforeEach(() => {
  st.queries = 0
})

describe('/library/textbooks — 신원 조회 실패는 로그인 유도가 아니다', () => {
  it('fixture 서가에 펼칠 수 있는 권이 있다(이 시험이 빈 서가로 통과하지 않게)', () => {
    expect(SHELF.volumes.some((v) => v.status === 'ready')).toBe(true)
  })

  it.each([
    ['resolved 오류(AuthRetryableFetchError)', 'auth-error'],
    ['getUser 거부', 'auth-throws'],
  ] as const)('%s → 서가는 그려지고 「담으려면 로그인」 0 · 담김 조회 0', async (_n, mode) => {
    st.mode = mode
    const html = renderToStaticMarkup(await TextbooksPage())
    expect(html).toContain(SHELF.volumes.find((v) => v.status === 'ready')!.title)
    expect(html).not.toMatch(LOGIN_CTA)
    expect(st.queries).toBe(0)
  })

  it('비로그인(오류 없음) → 기존대로 「담으려면 로그인」 길이 보인다', async () => {
    st.mode = 'guest'
    const html = renderToStaticMarkup(await TextbooksPage())
    expect(html).toMatch(LOGIN_CTA)
  })

  it('로그인 → 로그인 유도 없음 · 담김 조회 1', async () => {
    st.mode = 'user'
    const html = renderToStaticMarkup(await TextbooksPage())
    expect(html).not.toMatch(LOGIN_CTA)
    expect(st.queries).toBe(1)
  })
})
