// apps/web/src/app/api/auth/callback/__tests__/next-return.test.ts
// J02 — 가입 메일 인증·OAuth 콜백이 원래 학습 자리(next)로 돌려보내고, 외부·인코딩 우회는 같은 출처 기본 착지로 떨어진다.
// 대역: @/lib/supabase/server (verifyOtp · exchangeCodeForSession 성공). 실제 Auth · DB 0.
import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      verifyOtp: async () => ({ error: null }),
      exchangeCodeForSession: async () => ({ error: null }),
    },
  }),
}))
import { GET } from '../route'

async function go(qs: string) {
  const res = await GET(new NextRequest(new URL(`/api/auth/callback?${qs}`, 'http://localhost:3000')))
  return new URL(res.headers.get('location')!)
}

describe('auth callback — next 복귀', () => {
  it('가입 메일 인증 → 원래 장·앵커로', async () => {
    const loc = await go(`token_hash=t&type=signup&next=${encodeURIComponent('/library/books/b1?ch=3#p2')}`)
    expect(loc.origin).toBe('http://localhost:3000')
    expect(`${loc.pathname}${loc.search}${loc.hash}`).toBe('/library/books/b1?ch=3#p2')
  })

  it('OAuth code → 원래 서가로', async () => {
    const loc = await go(`code=c&next=${encodeURIComponent('/library/vocab?cat=exam')}`)
    expect(`${loc.pathname}${loc.search}`).toBe('/library/vocab?cat=exam')
  })

  it.each([
    'next=%2F%2Fevil.com',
    'next=https%3A%2F%2Fevil.com',
    'next=%2F%5Cevil.com',
    'next=%2F%09%2Fevil.com',
    'next=%252F%252Fevil.com',
    'next=javascript%3Aalert(1)',
  ])('외부 복귀 거부: %s', async (n) => {
    for (const base of ['token_hash=t&type=signup', 'code=c']) {
      const loc = await go(`${base}&${n}`)
      expect(loc.origin).toBe('http://localhost:3000')
      expect(loc.host).toBe('localhost:3000')
      expect(loc.pathname.startsWith('//')).toBe(false)
    }
  })
})
