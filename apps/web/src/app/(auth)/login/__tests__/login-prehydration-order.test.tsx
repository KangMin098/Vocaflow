// apps/web/src/app/(auth)/login/__tests__/login-prehydration-order.test.tsx
// @vitest-environment node
// E03 — (1) 하이드레이션 전 서버 HTML 의 제출 단추는 disabled + aria-busy + 「준비 중」이다(기본 POST 제출로 입력이 지워지지 않게).
//       (2) 탭 순서(DOM 순서)는 이메일 → 비밀번호 → 로그인 → 비밀번호 찾기다. 복귀 경로 계약(?next=)은 회원가입 링크로 그대로 본다.
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {}, prefetch() {} }),
  useSearchParams: () => new URLSearchParams('next=/hub'),
  usePathname: () => '/login',
}))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))

import LoginPage from '../page'

describe('login page before hydration', () => {
  const html = renderToString(<LoginPage />)

  it('submit is disabled and busy until mounted', () => {
    const btn = html.match(/<button[^>]*type="submit"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? ''
    expect(btn).toMatch(/\sdisabled=""/)
    expect(btn).toContain('aria-busy="true"')
    expect(btn).toContain('준비 중')
    expect(btn).not.toContain('aria-disabled="')
  })

  it('DOM/tab order: email → password → submit → reset link', () => {
    const email = html.indexOf('name="email"')
    const password = html.indexOf('name="password"')
    const submit = html.indexOf('type="submit"')
    const reset = html.indexOf('href="/reset-password"')
    expect(email).toBeGreaterThan(-1)
    expect(email).toBeLessThan(password)
    expect(password).toBeLessThan(submit)
    expect(submit).toBeLessThan(reset)
  })

  it('keeps the return path contract on the signup link and POST method', () => {
    expect(html).toMatch(/href="\/signup\?next=%2Fhub"/)
    expect(html).toMatch(/<form[^>]*method="post"/)
  })
})
