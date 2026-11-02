// apps/web/src/app/(main)/library/scripts/__tests__/page-reading-goal.test.tsx
// @vitest-environment node
// T-0382 — 서가 페이지가 목표 패널에 넘기는 본인 결속(own · signed_out · unavailable)과 자리(글 목록 바로 위),
//   그리고 기존 카탈로그 · 연습 조회 · 시리즈 · 빈/실패 경로가 그대로인지. 대역: Supabase 서버 클라이언트 · 카탈로그 조회 · 하위 화면.
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'

type Auth = { kind: 'user'; id: string } | { kind: 'missing' } | { kind: 'error' } | { kind: 'throw' }
const h = vi.hoisted(() => ({
  calls: [] as string[], getUser: 0, auth: { kind: 'user', id: 'u1' } as { kind: string; id?: string },
  entry: null as unknown, browser: null as unknown, catalogThrows: false,
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => {
        h.getUser++
        const a = h.auth
        if (a.kind === 'throw') throw new Error('auth down')
        if (a.kind === 'error') return { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'x' } }
        if (a.kind === 'missing') return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'x' } }
        return { data: { user: { id: a.id } }, error: null }
      },
    },
    rpc: async (fn: string) => { h.calls.push(fn); return { data: [], error: null } },
    from: () => ({}),
  }),
}))
vi.mock('@/lib/supabase/paged-select', () => ({
  pagedSelect: async () => { if (h.catalogThrows) throw new Error('catalog'); return [{ id: '11111111-1111-4111-8111-111111111111', title: 'B', word_count: 10 }] },
}))
vi.mock('@/lib/library/publish-gate', () => ({ applyArticleCatalogGate: (q: unknown) => q }))
vi.mock('@/components/library/browse/ScriptsBrowser', () => ({ ScriptsBrowser: (p: unknown) => ((h.browser = p), createElement('div', { 'data-browser': '1' })) }))
vi.mock('@/components/library/browse/SavedReadingGoalsEntry', () => ({
  SCRIPTS_CHOOSER_ID: 'scripts-chooser',
  SavedReadingGoalsEntry: (p: unknown) => ((h.entry = p), createElement('section', { 'data-goal-panel': '1' })),
}))
vi.mock('@/components/library/LibraryBrowseFrame', () => ({ LibraryBrowseFrame: ({ children }: { children: unknown }) => children }))
vi.mock('@/components/layout/AreaHero', () => ({ AreaHero: () => null }))

import LibraryScriptsPage from '../page'
import { parseArticlePracticeChoiceMode } from '@/lib/learner/next-reading-choice'

async function render(auth: Auth, searchParams: Record<string, string> = {}) {
  h.calls = []; h.getUser = 0; h.auth = auth; h.entry = null; h.browser = null
  return renderToStaticMarkup(await LibraryScriptsPage({ searchParams }))
}

describe('서가 페이지 — 목표 패널 본인 결속', () => {
  it('로그인: own(id) · 연습 조회 RPC 는 그대로 한 번', async () => {
    await render({ kind: 'user', id: 'u1' })
    expect(h.entry).toEqual({ viewer: { state: 'own', id: 'u1' } })
    expect(h.calls).toEqual(['article_practice_availability'])
  })
  it('세션 없음(AuthSessionMissingError) → signed_out', async () => {
    await render({ kind: 'missing' })
    expect(h.entry).toEqual({ viewer: { state: 'signed_out' } })
  })
  it('그 밖의 인증 오류 · 예외 → unavailable(비로그인 · 빈 목표로 접지 않는다)', async () => {
    await render({ kind: 'error' })
    expect(h.entry).toEqual({ viewer: { state: 'unavailable' } })
    await render({ kind: 'throw' })
    expect(h.entry).toEqual({ viewer: { state: 'unavailable' } })
  })
  it('패널은 글 목록 바로 위 · 목록은 #scripts-chooser 안 · 함수 prop 을 넘기지 않는다', async () => {
    const html = await render({ kind: 'user', id: 'u1' })
    expect(html.indexOf('data-goal-panel')).toBeGreaterThan(-1)
    expect(html.indexOf('data-goal-panel')).toBeLessThan(html.indexOf('id="scripts-chooser"'))
    expect(html).toMatch(/<div id="scripts-chooser"[^>]*><div data-browser="1">/)
    expect(Object.values(h.entry as object).some((v) => typeof v === 'function')).toBe(false)
  })
  it('기존 목록 props 그대로: 시리즈 · 실패 · 연습 모드', async () => {
    await render({ kind: 'user', id: 'u1' }, { series: 'voa', practice: 'available' })
    expect(h.browser).toMatchObject({ series: 'voa', loadError: false })
    expect((h.browser as { practiceMode: unknown }).practiceMode).toEqual(parseArticlePracticeChoiceMode('available', undefined))
    h.catalogThrows = true
    try {
      await render({ kind: 'missing' })
      expect(h.browser).toMatchObject({ articles: [], loadError: true })
      expect(h.entry).toEqual({ viewer: { state: 'signed_out' } })
    } finally {
      h.catalogThrows = false
    }
  })
})
