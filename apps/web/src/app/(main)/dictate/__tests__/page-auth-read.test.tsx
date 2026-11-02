// apps/web/src/app/(main)/dictate/__tests__/page-auth-read.test.tsx
// @vitest-environment node
// T-0470 — /dictate: 신원 조회 실패는 로그아웃이 아니다. 세션 없음(오류 없음 · AuthSessionMissingError)만 로그인으로 보낸다.
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const redirect = vi.fn((to: string) => { throw new Error(`REDIRECT:${to}`) })
vi.mock('next/navigation', () => ({ redirect: (to: string) => redirect(to) }))
let getUser: () => Promise<unknown> = async () => ({ data: { user: null }, error: null })
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: () => getUser() } }) }))
const load = vi.fn(async () => ({ marker: 'hub-data' }))
vi.mock('@/lib/dictation/hub-query', () => ({ loadDictationHubData: (...a: unknown[]) => load(...(a as [])) }))
vi.mock('@/components/dictation/DictationHubClient', () => ({ DictationHubClient: (p: { viewerId: string }) => <div data-hub={p.viewerId}>hub</div> }))
vi.mock('@/components/ui/ios', () => ({ Screen: (p: { children: ReactElement }) => <section>{p.children}</section> }))

import DictationHubPage from '../page'

const missing = Object.assign(new Error('Auth session missing!'), { name: 'AuthSessionMissingError' })
const transient = Object.assign(new Error('fetch failed'), { name: 'AuthRetryableFetchError' })

beforeEach(() => { redirect.mockClear(); load.mockClear() })

describe('/dictate identity read', () => {
  it('no session (no error) → login redirect as before', async () => {
    getUser = async () => ({ data: { user: null }, error: null })
    await expect(DictationHubPage()).rejects.toThrow('REDIRECT:/login?next=%2Fdictate')
  })

  it('AuthSessionMissingError → login redirect as before', async () => {
    getUser = async () => ({ data: { user: null }, error: missing })
    await expect(DictationHubPage()).rejects.toThrow('REDIRECT:/login?next=%2Fdictate')
  })

  for (const [name, impl] of [
    ['other auth error', async () => ({ data: { user: null }, error: transient })],
    ['rejected getUser', async () => { throw new Error('network down') }],
  ] as const) {
    it(`${name} → honest unavailable view with native 44px reopen link, no redirect, no data read`, async () => {
      getUser = impl
      const html = renderToString(await DictationHubPage())
      expect(redirect).not.toHaveBeenCalled()
      expect(load).not.toHaveBeenCalled()
      expect(html).toContain('role="alert"')
      expect(html).toMatch(/<h1[^>]*>/)
      expect(html).toContain('로그인 상태를 확인하지 못했어요')
      const a = html.match(/<a[^>]*href="\/dictate"[^>]*>[^<]*<\/a>/)?.[0] ?? ''
      expect(a).toContain('min-h-[44px]')
      expect(a).toContain('focus-visible:')
      expect(a).toContain('다시 열기')
      expect(html).not.toContain('/login')
      expect(html).not.toContain('data-hub')
    })
  }

  it('signed-in path unchanged', async () => {
    getUser = async () => ({ data: { user: { id: 'u-1' } }, error: null })
    const html = renderToString(await DictationHubPage())
    expect(html).toContain('data-hub="u-1"')
    expect(load).toHaveBeenCalledTimes(1)
    expect(redirect).not.toHaveBeenCalled()
  })
})
