// apps/web/src/components/marketing/site/__tests__/site-header-banner-track.test.tsx
// @vitest-environment node
// E03 — 랜딩(/) 상단 띠 「진단 해보기」 클릭이 landing_cta_clicked(target=fit)를 남기는지. 다른 공개 화면의 띠는 세지 않는다.
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const track = vi.fn()
const nav = { pathname: '/' }
vi.mock('@/lib/analytics/client', () => ({ track: (e: unknown) => track(e) }))
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }))
vi.mock('@/hooks/useAuth', () => ({ useUser: () => ({ isAuthenticated: false, isLoading: false }) }))
vi.mock('../SearchDialog', () => ({ SearchButton: () => null }))
// 훅을 렌더 없이 부르기 위해 React 훅을 단순 대역으로 바꾼다 — 첫 반환 트리의 띠 Link onClick 만 본다
vi.mock('react', async (orig) => {
  const r = await orig<typeof import('react')>()
  return { ...r, useState: (v: unknown) => [typeof v === 'function' ? (v as () => unknown)() : v, () => {}], useRef: (v: unknown) => ({ current: v }), useCallback: (f: unknown) => f, useEffect: () => {}, useId: () => 'id' }
})

import Link from 'next/link'
import { SiteHeader } from '../SiteHeader'

function findBanner(node: unknown): ReactElement | null {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) { for (const n of node) { const f = findBanner(n); if (f) return f } return null }
  const el = node as ReactElement<{ href?: string; children?: unknown }>
  if (el.type === Link && el.props.href === '/fit') return el
  return findBanner(el.props?.children)
}

describe('SiteHeader banner instrumentation', () => {
  beforeEach(() => { track.mockReset() })

  it('on landing: click tracks landing_cta_clicked target=fit', () => {
    nav.pathname = '/'
    const banner = findBanner(SiteHeader())
    expect(banner).not.toBeNull()
    ;(banner!.props as { onClick: () => void }).onClick()
    expect(track).toHaveBeenCalledWith({ name: 'landing_cta_clicked', props: { target: 'fit' } })
  })

  it('off landing: banner click is not counted as landing CTA', () => {
    nav.pathname = '/fit'
    const banner = findBanner(SiteHeader())
    ;(banner!.props as { onClick: () => void }).onClick()
    expect(track).not.toHaveBeenCalled()
  })
})
