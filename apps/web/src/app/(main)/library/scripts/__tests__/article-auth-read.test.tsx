// apps/web/src/app/(main)/library/scripts/__tests__/article-auth-read.test.tsx
// @vitest-environment node
// T-0422 — 글 상세에서 신원 조회 **실패**(AuthSessionMissingError 가 아닌 오류 · 거부)를 「비로그인」으로 보이지 않는다.
//   실패 → 공개 미리보기는 그대로, 로그인 안내 대신 「로그인 상태를 확인하지 못했어요」 + 같은 주소 다시 열기(<a> · 44px · 초점),
//   학습 시작 0회 · 이동 없음. 확정 손님 → 기존 로그인 안내, 로그인 → 기존 학습 시작 이동, 글 읽기 판정(T-0418) 그대로.
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ID = '267ef969-2a3a-4dc9-b6b7-a85246df543f'
const ROW = { id: ID, title: 'Harbor Lights', author: 'A. Writer', content: 'First paragraph.\n\nSecond.', source: 'src', source_url: 'https://example.org/a', feed_label: 'Feed', published_at: '2026-01-01', word_count: 300, reading_minutes: 2, cefr_level: 'B1', article_v_level: 5, license_class: 'public_domain' }

const h = vi.hoisted(() => ({
  read: 'ok' as 'ok' | 'error',
  user: null as string | null,
  authError: null as string | null,
  authThrows: false,
  getUser: 0,
  start: 0,
  redirects: [] as string[],
}))
// React 18 의 서버 cache 는 이 환경에 없다 — 요청 범위 캐시는 대상이 아니므로 그대로 부른다
vi.mock('react', async (original) => ({ ...(await original<typeof import('react')>()), cache: <T,>(fn: T) => fn }))
vi.mock('next/navigation', () => ({ redirect: (href: string) => { h.redirects.push(href); throw Error(`REDIRECT ${href}`) } }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: React.ReactNode }) => createElement('a', { ...rest, href, 'data-next-link': 'true', 'data-prefetch': String(prefetch) }, children) }
})
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const chain: Record<string, unknown> = {}
    for (const k of ['select', 'eq', 'neq', 'limit']) chain[k] = () => chain
    chain.maybeSingle = async () => (h.read === 'error' ? { data: null, error: { message: 'controlled read failure' } } : { data: ROW, error: null })
    chain.then = (res: (v: unknown) => unknown) => res({ data: [], error: null })
    return {
      from: () => chain,
      auth: {
        getUser: async () => {
          h.getUser++
          if (h.authThrows) throw Error('controlled getUser rejection')
          return { data: { user: h.user ? { id: h.user } : null }, error: h.authError ? { name: h.authError, message: 'controlled' } : null }
        },
      },
    }
  },
}))
vi.mock('@/lib/articles/start-learning', () => ({ startArticleLearning: async () => { h.start++; return { ok: true, textId: 'text-1' } } }))
vi.mock('@/lib/library/article-vocab', () => ({ fetchArticleVocabPreview: async () => null }))

import Page from '../[bookId]/page'

const html = async () => renderToStaticMarkup((await Page({ params: { bookId: ID } })) as ReactElement)
const tagOf = (s: string, testid: string) => s.match(new RegExp(`<a[^>]*data-testid="${testid}"[^>]*>[^<]*</a>`))?.[0] ?? null
const LOGIN_CTA = '이 글로 학습 시작'

beforeEach(() => { h.read = 'ok'; h.user = null; h.authError = null; h.authThrows = false; h.getUser = 0; h.start = 0; h.redirects = [] })

describe('신원 조회 실패는 비로그인이 아니다', () => {
  it.each([
    ['AuthApiError (user 없음)', () => { h.authError = 'AuthApiError' }],
    ['AuthApiError + user 동반', () => { h.authError = 'AuthApiError'; h.user = 'u1' }],
    ['getUser 거부', () => { h.authThrows = true }],
  ])('%s: 미리보기 유지 · 로그인 안내 없음 · 확인 못함 안내 + <a> 다시 열기 · 학습 시작 0 · 이동 없음', async (_n, setup) => {
    setup()
    const out = await html()
    expect(h.redirects).toEqual([])
    expect(h.start).toBe(0)
    expect(h.getUser).toBe(1)
    expect(out).toContain('Harbor Lights')
    expect(out).toContain('First paragraph.')
    expect(out).not.toContain(LOGIN_CTA)
    expect(out).not.toContain('/login?')
    expect(out).toContain('로그인 상태를 확인하지 못했어요')
    expect(out).toContain('data-testid="article-identity-unavailable"')
    const tag = tagOf(out, 'article-identity-reopen')
    expect(tag).not.toBeNull()
    expect(tag).toContain(`href="/library/scripts/${ID}"`)
    expect(tag).not.toContain('data-next-link')
    expect(tag).toContain('min-h-[44px]')
    expect(tag).toContain('focus-visible:ring-2')
  })
})

describe('회귀', () => {
  it('확정 손님(오류 없음 · AuthSessionMissingError): 기존 로그인 안내, 확인 못함 안내 없음', async () => {
    for (const err of [null, 'AuthSessionMissingError']) {
      h.authError = err
      const out = await html()
      expect(out).toContain(LOGIN_CTA)
      expect(out).not.toContain('article-identity-unavailable')
      expect(h.start).toBe(0)
    }
  })
  it('로그인: 기존처럼 학습 시작 후 이동', async () => {
    h.user = 'u1'
    await expect(html()).rejects.toThrow(/REDIRECT/)
    expect(h.redirects).toEqual(['/text/text-1?mode=read'])
    expect(h.start).toBe(1)
  })
  it('글 읽기 실패(T-0418): 신원 조회 없이 기존 불러오지 못함 화면', async () => {
    h.read = 'error'; h.authError = 'AuthApiError'
    const out = await html()
    expect(out).toContain('글을 불러오지 못했어요')
    expect(out).not.toContain('article-identity-unavailable')
    expect(h.getUser).toBe(0)
  })
})
