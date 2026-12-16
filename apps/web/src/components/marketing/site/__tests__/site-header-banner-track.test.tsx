// apps/web/src/components/marketing/site/__tests__/site-header-banner-track.test.tsx
// @vitest-environment node
// 상단 띠 계약(2026-12-17 개정) — 랜딩(/)은 히어로가 같은 진단 CTA(landing_cta_clicked target=fit)를 가지므로 띠를 그리지 않는다.
// 다른 공개 화면의 띠는 /fit 으로 가되 랜딩 퍼널 이벤트를 남기지 않는다.
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const track = vi.fn()
const nav = { pathname: '/' }
vi.mock('@/lib/analytics/client', () => ({ track: (e: unknown) => track(e) }))
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }))
vi.mock('@/hooks/useAuth', () => ({ useUser: () => ({ isAuthenticated: false, isLoading: false }) }))
vi.mock('../SearchDialog', () => ({ SearchButton: () => null }))
// 훅을 렌더 없이 부르기 위해 React 훅을 단순 대역으로 바꾼다 — 첫 반환 트리의 띠 Link 만 본다
vi.mock('react', async (orig) => {
  const r = await orig<typeof import('react')>()
  return { ...r, useState: (v: unknown) => [typeof v === 'function' ? (v as () => unknown)() : v, () => {}], useRef: (v: unknown) => ({ current: v }), useCallback: (f: unknown) => f, useEffect: () => {}, useId: () => 'id' }
})

import Link from 'next/link'
import { SiteHeader } from '../SiteHeader'

function findBanner(node: unknown): ReactElement | null {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) { for (const n of node) { const f = findBanner(n); if (f) return f } return null }
  const el = node as ReactElement<{ href?: string; children?: unknown; 'data-site-banner'?: boolean }>
  if (el.type === Link && el.props['data-site-banner']) return el
  return findBanner(el.props?.children)
}

describe('SiteHeader banner', () => {
  beforeEach(() => { track.mockReset() })

  it('on landing: no banner (hero carries the fit CTA)', () => {
    nav.pathname = '/'
    expect(findBanner(SiteHeader())).toBeNull()
  })

  it('off landing: banner links to /fit and is not counted as landing CTA', () => {
    nav.pathname = '/fit'
    const banner = findBanner(SiteHeader())
    expect(banner).not.toBeNull()
    expect((banner!.props as { onClick?: unknown }).onClick).toBeUndefined()
    expect(track).not.toHaveBeenCalled()
  })
})
