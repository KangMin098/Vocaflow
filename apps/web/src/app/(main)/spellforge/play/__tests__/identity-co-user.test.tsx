// apps/web/src/app/(main)/spellforge/play/__tests__/identity-co-user.test.tsx
// @vitest-environment node
// T-0486 — getUser 가 user 와 세션 없음이 아닌 오류(AuthApiError)를 함께 돌려줘도 그 user 를 믿지 않는다:
//   일반 진입 = 계정 확인 불가 안내 · 큐 조회 0, 범위 진입 = 조회 불가 안내 · 범위 조회 0. 대역은 scope-read.test.tsx 와 같다.
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  auth: { data: { user: { id: 'u1' } as { id: string } | null }, error: null as null | { name: string; message: string } } as unknown,
  authReject: false,
  scoped: null as null | { words: unknown[]; title: string },
  scopedThrows: false,
  due: [] as unknown[],
  calls: [] as string[],
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: () => {
        st.calls.push('getUser')
        return st.authReject ? Promise.reject(new Error('network')) : Promise.resolve(st.auth)
      },
    },
  }),
}))
vi.mock('@/lib/spellforge/scoped-words', () => ({
  fetchScopedSpellForgeWords: async (_c: unknown, scope: Record<string, unknown>) => {
    st.calls.push(`scoped:${JSON.stringify(scope)}`)
    return st.scoped
  },
}))
vi.mock('@/lib/spellforge/hub-words', () => ({
  fetchDueSpellForgeWords: async () => {
    st.calls.push('due')
    return st.due
  },
}))
vi.mock('@/components/spellforge/SpellForge', () => ({ SpellForge: (p: { textTitle: string; words: unknown[] }) => <div data-testid="session">{p.textTitle}:{p.words.length}</div> }))
vi.mock('@/components/game/GameViewerGate', () => ({ GameViewerGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock('@/components/layout/ResourceContext', () => ({ ResourceContext: () => null }))

import SpellForgePlayPage from '../page'

const render = async (sp: Record<string, string>) => renderToString(await SpellForgePlayPage({ searchParams: sp }))
const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1].replaceAll('&amp;', '&'))
const EMPTY = '연습할 단어가 아직 없어요'
const LOGIN = '로그인이 필요해요'
const UNAVAILABLE = '이 자료의 단어를 지금 불러오지 못했어요'
const W = { id: 'w1', text: 'apple', meaning: '사과', pronunciation: '', pos: 'noun', status: 'new', exampleSentence: '' }

beforeEach(() => {
  st.auth = { data: { user: { id: 'u1' } }, error: null }
  st.authReject = false
  st.scoped = null
  st.due = []
  st.calls = []
})

const CO_USER = () => { st.auth = { data: { user: { id: 'u1' } }, error: { name: 'AuthApiError', message: 'invalid claim' } } }

describe('SpellForge play — user 와 Auth 오류가 함께 와도 신원 확인 불가 (T-0486)', () => {
  it('(a) 일반 진입 · user+AuthApiError → 계정 확인 불가 안내 · 큐 조회 0 · 세션 없음', async () => {
    CO_USER()
    st.due = [W]
    const html = await render({})
    expect(html).toContain('지금 확인하지 못했어요')
    expect(html).not.toContain(LOGIN)
    expect(html).not.toContain(EMPTY)
    expect(html).not.toContain('data-testid="session"')
    expect(hrefs(html)[0]).toBe('/spellforge/play')
    expect(st.calls).toEqual(['getUser'])
  })
  it('(b) 범위 진입 ?set=s1 · user+AuthApiError → 조회 불가 안내 · 범위 조회 0 · 세션 없음', async () => {
    CO_USER()
    st.scoped = { words: [W], title: 'Set' }
    const html = await render({ set: 's1' })
    expect(html).toContain(UNAVAILABLE)
    expect(html).not.toContain('data-testid="session"')
    expect(hrefs(html)[0]).toBe('/spellforge/play?set=s1')
    expect(st.calls).toEqual(['getUser'])
  })
  it('대조: AuthSessionMissingError → 기존 로그인 안내', async () => {
    st.auth = { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } }
    expect(await render({})).toContain(LOGIN)
    expect(st.calls).not.toContain('due')
  })
  it('대조: user · 오류 없음 → 큐 조회 1 · 세션', async () => {
    st.due = [W]
    const html = await render({})
    expect(html).toContain('data-testid="session"')
    expect(st.calls).toEqual(['getUser', 'due'])
  })
  it('대조: 범위 진입 user · 오류 없음 → 범위 조회(userId u1) · 세션', async () => {
    st.scoped = { words: [W], title: 'Set' }
    const html = await render({ set: 's1' })
    expect(html).toContain('data-testid="session"')
    expect(st.calls).toContain('scoped:{"set":"s1","chapter":null,"userId":"u1"}')
  })
})
