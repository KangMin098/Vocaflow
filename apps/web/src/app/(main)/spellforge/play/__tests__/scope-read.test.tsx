// apps/web/src/app/(main)/spellforge/play/__tests__/scope-read.test.tsx
// @vitest-environment node
// T-0401 — SpellForge 연습 진입: 자료 조회 불가(null)는 「연습할 단어가 아직 없어요」가 아니고, 계정 확인 오류는 「로그인이 필요해요」가 아니다.
// 실제 page(서버 컴포넌트)를 renderToString 으로 그리고 Supabase 서버 클라이언트 · 범위/큐 조회 · 세션 화면만 대역으로 둔다(실제 Auth · DB 없음).
// null = 자료를 불러오지 못함(조회 오류 · 안 보임 — 원인은 단정하지 않는다) → 중립 안내 + 같은 범위 다시 열기(범위 값과 검증된 from 만) + 읽던 곳.
// 확인된 0개 · 진짜 로그아웃 · 단어 있음은 기존 그대로.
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

describe('SpellForge play — 범위 조회 불가 · 계정 확인 오류', () => {
  it('?set= 조회 불가(null) → 중립 안내(role=alert) · 같은 범위 다시 열기(범위 값 + 검증된 from) · 읽던 곳 — 빈 단어장이라고 말하지 않음', async () => {
    const html = await render({ set: 'S1', chapter: '2', limit: '10', from: '/text/T9', junk: 'x' })
    expect(html).toContain(UNAVAILABLE)
    expect(html).toContain('단어가 없다는 뜻은 아니에요')
    expect(html).toMatch(/role="alert"[^>]*>[^<]*이 자료의 단어를 지금 불러오지 못했어요/)
    expect(html).not.toContain(EMPTY)
    expect(hrefs(html)).toEqual(['/spellforge/play?set=S1&chapter=2&limit=10&from=%2Ftext%2FT9', '/text/T9'])
    expect(html).not.toContain('/wordvault')
  })
  it('?text= 조회 불가(null) → 같은 안내 · 외부 from 은 다시 열기 주소에 싣지 않음', async () => {
    const html = await render({ text: 'T1', from: 'https://evil.example/x' })
    expect(html).toContain(UNAVAILABLE)
    expect(html).not.toContain(EMPTY)
    const [reopen] = hrefs(html)
    expect(reopen).toBe('/spellforge/play?text=T1')
  })
  it('확인된 0개 → 기존 빈 안내 그대로', async () => {
    st.scoped = { words: [], title: '빈 단어장' }
    const html = await render({ set: 'S1' })
    expect(html).toContain(EMPTY)
    expect(html).not.toContain(UNAVAILABLE)
  })
  it('단어 있음 → 세션(limit 적용) 그대로', async () => {
    st.scoped = { words: [W, { ...W, id: 'w2' }, { ...W, id: 'w3' }], title: 'Set' }
    const html = await render({ set: 'S1', limit: '2' })
    expect(html).toContain('data-testid="session"')
    expect(html.replaceAll('<!-- -->', '')).toContain('Set:2')
  })
  for (const [name, setup] of [
    ['오류 응답(세션 없음 외)', () => { st.auth = { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'fetch failed' } } }],
    ['거절', () => { st.authReject = true }],
  ] as const) {
    it(`일반 진입 · 계정 확인 ${name} → 로그인 요구가 아니라 다시 열기`, async () => {
      setup()
      const html = await render({})
      expect(html).not.toContain(LOGIN)
      expect(html).not.toContain(EMPTY)
      expect(html).toContain('지금 확인하지 못했어요')
      expect(hrefs(html)[0]).toBe('/spellforge/play')
      expect(st.calls).not.toContain('due')
    })
    it(`범위 진입 · 계정 확인 ${name} → 범위 조회 전에 다시 열기(같은 범위)`, async () => {
      setup()
      const html = await render({ set: 'S1' })
      expect(html).toContain(UNAVAILABLE)
      expect(hrefs(html)[0]).toBe('/spellforge/play?set=S1')
      expect(st.calls.some((c) => c.startsWith('scoped:'))).toBe(false)
    })
  }
  it('진짜 로그아웃(세션 없음) → 기존 로그인 안내 · 범위 진입은 게스트로 조회', async () => {
    st.auth = { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } }
    expect(await render({})).toContain(LOGIN)
    st.scoped = { words: [W], title: 'Public' }
    const html = await render({ set: 'S1' })
    expect(html).toContain('data-testid="session"')
    expect(st.calls).toContain('scoped:{"set":"S1","chapter":null,"userId":null}')
  })
  it('일반 진입 · 큐 0개 → 기존 빈 안내', async () => {
    const html = await render({})
    expect(html).toContain(EMPTY)
  })
  it('새 단추는 44px · 보이는 초점 클래스', async () => {
    const html = await render({ set: 'S1', from: '/text/T9' })
    const btns = [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0])
    expect(btns).toHaveLength(2)
    for (const b of btns) {
      expect(b).toContain('min-h-[44px]')
      expect(b).toContain('focus-visible:')
    }
  })
})
