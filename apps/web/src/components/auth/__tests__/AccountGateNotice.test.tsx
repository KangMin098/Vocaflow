// apps/web/src/components/auth/__tests__/AccountGateNotice.test.tsx
// J02 — 계정 게이트 설명: 저장되는 것 · 가입/로그인(안전한 next) · 「지금은 둘러보기」 · 44px · break-keep · 레이블.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  default: ({ href, children, prefetch: _p, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) =>
    createElement('a', { href, ...rest }, children),
}))
import { AccountGateNotice } from '../AccountGateNotice'
import { ACCOUNT_GATE_COPY } from '@/lib/auth/account-gate'

const render = (returnTo: string, action: 'enroll_book' | 'subscribe_word_set' = 'enroll_book') =>
  renderToStaticMarkup(createElement(AccountGateNotice, { action, returnTo, onDismiss: () => {} }))

describe('AccountGateNotice', () => {
  it('제목으로 레이블된 영역 · 저장 항목 · 원래 자리 복귀 링크', () => {
    const html = render('/library/books/b1?ch=2')
    expect(html).toMatch(/<section[^>]*role="region"[^>]*aria-labelledby="([^"]+)"/)
    const id = /aria-labelledby="([^"]+)"/.exec(html)![1]
    expect(html).toContain(`id="${id}"`)
    expect(html).toContain('tabindex="-1"')
    expect(html).toContain(ACCOUNT_GATE_COPY.enroll_book.title)
    for (const s of ACCOUNT_GATE_COPY.enroll_book.saves) expect(html).toContain(s)
    expect(html).toContain('href="/signup?next=%2Flibrary%2Fbooks%2Fb1%3Fch%3D2"')
    expect(html).toContain('href="/login?next=%2Flibrary%2Fbooks%2Fb1%3Fch%3D2"')
    expect(html).toContain('지금은 둘러보기')
  })

  it('외부 복귀 주소는 링크에 실리지 않는다', () => {
    const html = render('//evil.com', 'subscribe_word_set')
    expect(html).not.toContain('evil')
    expect(html).toContain('href="/signup"')
    expect(html).toContain('href="/login"')
  })

  it('모든 조작 요소 44px · 초점 링 · 한글 break-keep', () => {
    const html = render('/library/vocab')
    const controls = html.match(/<(a|button)\b[^>]*>/g) ?? []
    expect(controls).toHaveLength(3)
    for (const c of controls) {
      expect(c).toContain('min-h-[44px]')
      expect(c).toContain('focus-visible:ring-2')
    }
    expect(html).toContain('<button type="button"')
    expect((html.match(/break-keep/g) ?? []).length).toBeGreaterThanOrEqual(5)
  })
})
