// apps/web/src/app/(main)/wordvault/browse/__tests__/page-auth-read.test.tsx
// @vitest-environment node
// T-0470 — /wordvault/browse: 신원 조회 실패는 로그아웃이 아니다. 세션 없음(오류 없음 · AuthSessionMissingError)만 로그인으로 보낸다.
import type { ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const redirect = vi.fn((to: string) => { throw new Error(`REDIRECT:${to}`) })
vi.mock('next/navigation', () => ({ redirect: (to: string) => redirect(to) }))
let getUser: () => Promise<unknown> = async () => ({ data: { user: null }, error: null })
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: () => getUser() } }) }))
const reads = vi.fn()
vi.mock('@/lib/wordvault/browse-queries', () => ({
  fetchUserVocabularies: async () => { reads('vocab'); return [] },
  fetchUserTextChips: async () => { reads('text'); return [] },
  fetchUserSetChips: async () => { reads('set'); return [] },
  vocabRowToWord: (r: unknown) => r,
}))
vi.mock('@/lib/wordvault/set-membership-query', () => ({ loadArticleSetMembership: async () => { reads('membership'); return null } }))
vi.mock('@/lib/wordvault/book-context', () => ({ resolveBookChapter: async () => null }))
vi.mock('@/lib/library/story/learner', () => ({ loadStoryReturnTarget: async () => { reads('story'); return null } }))
vi.mock('@/components/wordvault/WordVaultBrowseClient', () => ({
  WordVaultBrowseClient: () => <div data-browse>browse</div>,
  WordVaultViewerGate: (p: { viewerId: string; children: ReactNode }) => <div data-gate={p.viewerId}>{p.children}</div>,
}))
vi.mock('@/components/wordvault/WordVaultStudyClient', () => ({ MapReturnBar: () => <div>map</div> }))
vi.mock('@/components/library/story/StoryVaultReturn', () => ({ StoryVaultReturnBar: () => <div>story</div> }))

import WordVaultBrowsePage from '../page'

const missing = Object.assign(new Error('Auth session missing!'), { name: 'AuthSessionMissingError' })
const transient = Object.assign(new Error('fetch failed'), { name: 'AuthRetryableFetchError' })

beforeEach(() => { redirect.mockClear(); reads.mockClear() })

describe('/wordvault/browse identity read', () => {
  it('no session (no error) → login redirect as before', async () => {
    getUser = async () => ({ data: { user: null }, error: null })
    await expect(WordVaultBrowsePage({ searchParams: {} })).rejects.toThrow(/^REDIRECT:\/login/)
  })

  it('AuthSessionMissingError → login redirect as before', async () => {
    getUser = async () => ({ data: { user: null }, error: missing })
    await expect(WordVaultBrowsePage({ searchParams: {} })).rejects.toThrow(/^REDIRECT:\/login/)
  })

  for (const [name, impl] of [
    ['other auth error', async () => ({ data: { user: null }, error: transient })],
    ['rejected getUser', async () => { throw new Error('network down') }],
  ] as const) {
    it(`${name} → honest unavailable view with native 44px reopen link, no redirect, no private read`, async () => {
      getUser = impl
      const html = renderToString(await WordVaultBrowsePage({ searchParams: { filter: 'all' } }))
      expect(redirect).not.toHaveBeenCalled()
      expect(reads).not.toHaveBeenCalled()
      expect(html).toContain('role="alert"')
      expect(html).toMatch(/<h1[^>]*>/)
      expect(html).toContain('로그인 상태를 확인하지 못했어요')
      const a = html.match(/<a[^>]*href="\/wordvault\/browse"[^>]*>[^<]*<\/a>/)?.[0] ?? ''
      expect(a).toContain('min-h-[44px]')
      expect(a).toContain('focus-visible:')
      expect(a).toContain('다시 열기')
      expect(html).not.toContain('/login')
      expect(html).not.toContain('data-browse')
    })
  }

  it('signed-in path unchanged (reaches the private reads)', async () => {
    getUser = async () => ({ data: { user: { id: 'u-1' } }, error: null })
    await WordVaultBrowsePage({ searchParams: {} }).catch(() => null)
    expect(redirect).not.toHaveBeenCalled()
    expect(reads).toHaveBeenCalledWith('vocab')
  })
})
