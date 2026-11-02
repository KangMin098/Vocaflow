// apps/web/src/app/(marketing)/join/[code]/__tests__/join-peek-unavailable.test.tsx
// T-0444 — 실제 /join/[code] 페이지: 초대 확인 조회 실패를 「코드가 틀렸다」로 그리지 않는다.
//   대역: peekClassByCode 결과 · getUser. 실제 Auth/DB 없음. 가입 · 로그인 권유 없음 · 같은 초대 다시 열기 1개.
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ peek: null as unknown, user: null as { id: string } | null, joins: 0 }))
vi.mock('@/lib/teacher/class-actions', () => ({
  peekClassByCode: async () => h.peek,
  joinClassByCode: async () => { h.joins++; return { ok: true } },
}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: h.user } }) } }) }))
vi.mock('next/navigation', () => ({ redirect: (x: string) => { throw Error(`REDIRECT ${x}`) } }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: React.ReactNode }) => createElement('a', { ...rest, href, 'data-prefetch': String(prefetch) }, children) }
})

import JoinPage from '../page'

const render = async (code = 'ABC234') => renderToStaticMarkup((await JoinPage({ params: { code } })) as ReactElement)
const hrefs = (html: string) => [...html.matchAll(/<a[^>]*href="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, '&'))

beforeEach(() => { h.peek = null; h.user = null; h.joins = 0 })

describe('/join/[code] — 조회 실패(unavailable)', () => {
  for (const user of [null, { id: 'u1' }]) {
    it(`${user ? '로그인' : '비로그인'}: 코드를 탓하지 않고 다시 확인하기만, 가입 · 로그인 · 참여 없음`, async () => {
      h.peek = 'unavailable'; h.user = user
      const html = await render()
      expect(html).toContain('data-testid="join-peek-unavailable"')
      expect(html).not.toContain('찾지 못했어요')
      expect(html).not.toContain('코드가 맞는지')
      expect(html).toContain('지금은 초대를 확인하지 못했어요')
      expect(hrefs(html)).toEqual(['/join/ABC234'])
      expect(html).toMatch(/data-testid="join-peek-retry"[^>]*/)
      // 다시 확인은 기본 <a> 다(T-0444 F01) — next/link 는 같은 주소로 가면 서버를 다시 읽지 않는다(T-0418).
      //   대역 next/link 는 data-prefetch 를 붙이므로, 다시 확인 링크에 그 표식이 없으면 Link 가 아니다.
      const retry = html.match(/<a[^>]*data-testid="join-peek-retry"[^>]*>/)?.[0] ?? ''
      expect(retry).toContain('href="/join/ABC234"')
      expect(retry).not.toContain('data-prefetch')
      expect(html).toContain('min-h-[44px]')
      expect(html).toContain('focus-visible:outline')
      expect(html).not.toContain('<form')
      expect(h.joins).toBe(0)
    })
  }
})

describe('/join/[code] — 기존 상태 그대로', () => {
  it('없는 코드(null) → 기존 UnknownCode', async () => {
    const html = await render()
    expect(html).toContain('찾지 못했어요')
    expect(html).not.toContain('join-peek-unavailable')
    expect(hrefs(html)).toEqual(['/'])
  })
  it('정상 · 비로그인 → 가입 · 로그인 CTA', async () => {
    h.peek = { name: '3학년 2반', memberCount: 12 }
    const html = await render()
    expect(html).toContain('3학년 2반')
    expect(hrefs(html)).toEqual(['/signup?next=%2Fjoin%2FABC234', '/login?next=%2Fjoin%2FABC234'])
  })
  it('정상 · 로그인 → 참여 폼', async () => {
    h.peek = { name: '3학년 2반', memberCount: 0 }; h.user = { id: 'u1' }
    const html = await render()
    expect(html).toContain('이 클래스에 참여하기')
    expect(html).not.toContain('join-peek-unavailable')
  })
})
