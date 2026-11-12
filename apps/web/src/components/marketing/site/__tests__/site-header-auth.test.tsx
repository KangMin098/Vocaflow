// apps/web/src/components/marketing/site/__tests__/site-header-auth.test.tsx
// @vitest-environment node
// 공개(마케팅) 헤더가 기존 세션 상태(useUser)를 따른다 — 로그인 사용자에게 「로그인·가입」 대신 /hub 진입을 보인다.
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = { isAuthenticated: false }
vi.mock('@/hooks/useAuth', () => ({ useUser: () => ({ isAuthenticated: auth.isAuthenticated, isLoading: false }) }))
vi.mock('../SearchDialog', () => ({ SearchButton: () => null }))

import { SiteHeader } from '../SiteHeader'

const links = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ tag: m[0], href: m[1] }))

describe('SiteHeader auth state', () => {
  beforeEach(() => { auth.isAuthenticated = false })

  it('logged out: shows 로그인 · 가입 · 무료로 시작, no hub entry', () => {
    const html = renderToString(<SiteHeader />)
    const hrefs = links(html).map((l) => l.href)
    expect(hrefs).toContain('/login')
    expect(html).toMatch(/href="\/login"[^>]*>로그인<\/a>/)
    expect(html).toMatch(/href="\/signup"[^>]*>가입<\/a>/)
    expect(hrefs).not.toContain('/hub')
    expect(html).toContain('무료로 시작')
  })

  it('logged in: hides 로그인 · 가입, shows 내 학습으로 → /hub (44px pill, focus, break-keep)', () => {
    auth.isAuthenticated = true
    const html = renderToString(<SiteHeader />)
    const ls = links(html)
    // 오른쪽 계정 알약(로그인 · 가입)만 본다 — 메가메뉴 안내 목록의 로그인 카드는 별개다.
    expect(ls.filter((l) => /href="\/login"[^>]*>로그인<\/a>/.test(l.tag))).toHaveLength(0)
    expect(ls.filter((l) => /href="\/signup"[^>]*>가입<\/a>/.test(l.tag))).toHaveLength(0)
    expect(html).not.toContain('>무료로 시작</a>')
    const hub = ls.filter((l) => l.href === '/hub')
    expect(hub.length).toBeGreaterThanOrEqual(2) // 데스크톱 + 서랍
    for (const h of hub) {
      expect(h.tag).toContain('내 학습으로')
      expect(h.tag).toContain('break-keep')
    }
  })
})
