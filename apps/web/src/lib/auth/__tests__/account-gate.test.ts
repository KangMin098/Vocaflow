// apps/web/src/lib/auth/__tests__/account-gate.test.ts
// J02 — 계정 게이트 복귀 링크: 같은 출처 내부 경로만 실리고, 외부·인코딩 우회는 기본 착지로 떨어진다.
import { describe, expect, it } from 'vitest'
import { ACCOUNT_GATE_COPY, accountGateLinks, currentReturnPath } from '../account-gate'
import { resolveReturnTo } from '../redirect'

describe('accountGateLinks — 안전한 next 만 싣는다', () => {
  it('장·앵커·쿼리까지 그대로 왕복한다', () => {
    const l = accountGateLinks('/library/books/b1?ch=3#p12')
    expect(l.returnTo).toBe('/library/books/b1?ch=3#p12')
    expect(l.signupHref).toBe('/signup?next=%2Flibrary%2Fbooks%2Fb1%3Fch%3D3%23p12')
    expect(l.loginHref).toBe('/login?next=%2Flibrary%2Fbooks%2Fb1%3Fch%3D3%23p12')
    // 로그인·가입 화면이 읽는 쪽(resolveReturnTo)에서 같은 값으로 복원
    expect(resolveReturnTo(new URL(l.signupHref, 'http://x').searchParams)).toBe(l.returnTo)
    expect(resolveReturnTo(new URL(l.loginHref, 'http://x').searchParams)).toBe(l.returnTo)
  })

  it.each([
    '//evil.com',
    '//evil.com/library',
    'https://evil.com/x',
    'javascript:alert(1)',
    '/' + String.fromCharCode(92) + 'evil.com',
    '/' + String.fromCharCode(9) + '/evil.com',
    '%2F%2Fevil.com',
    '/redir?to=https://evil.com',
    '/login?next=/hub',
    '',
    null,
  ])('거부: %s → next 없음 · /hub', (raw) => {
    const l = accountGateLinks(raw)
    expect(l.returnTo).toBe('/hub')
    expect(l.signupHref).toBe('/signup')
    expect(l.loginHref).toBe('/login')
  })

  it.each([
    'next=%2F%2Fevil.com',
    'next=https%3A%2F%2Fevil.com',
    'next=%2F%5Cevil.com',
    'next=%2F%09%2Fevil.com',
    'next=%252F%252Fevil.com',
    'returnTo=%2F%2Fevil.com&redirect=https%3A%2F%2Fevil.com',
  ])('인코딩 우회도 읽는 쪽에서 거부: %s', (qs) => {
    expect(resolveReturnTo(new URLSearchParams(qs))).toBe('/hub')
  })

  it('currentReturnPath — 위치 전체를 쓰고 위험하면 대체 경로', () => {
    expect(currentReturnPath({ pathname: '/library/vocab', search: '?cat=exam', hash: '' }, '/x')).toBe('/library/vocab?cat=exam')
    expect(currentReturnPath({ pathname: '//evil.com', search: '', hash: '' }, '/library/vocab')).toBe('/library/vocab')
    expect(currentReturnPath(null, '/library/vocab')).toBe('/library/vocab')
  })

  it('문구는 저장되는 것을 구체적으로 3가지 이상 말한다', () => {
    for (const c of Object.values(ACCOUNT_GATE_COPY)) expect(c.saves.length).toBeGreaterThanOrEqual(3)
  })
})
