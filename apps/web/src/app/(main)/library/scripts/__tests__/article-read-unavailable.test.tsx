// apps/web/src/app/(main)/library/scripts/__tests__/article-read-unavailable.test.tsx
// @vitest-environment node
// T-0418 — 글 읽기 **실패**를 「글 아님」으로 접어 도서 라우트(→ 404)로 보내지 않는다.
//   실패(오류 · 예외) → 이동 없이 「글을 불러오지 못했어요」 + 같은 주소 다시 열기(44px · 초점 · 문서 이동 <a>), 신원 · 학습 시작 0회.
//   없는 글(data null · 오류 없음) → 기존 도서 라우트 이동, 찾은 글 → 기존 미리보기 · 학습 시작 그대로.
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ID = '267ef969-2a3a-4dc9-b6b7-a85246df543f'
const ROW = { id: ID, title: 'Harbor Lights', author: 'A. Writer', content: 'First paragraph.\n\nSecond.', source: 'src', source_url: 'https://example.org/a', feed_label: 'Feed', published_at: '2026-01-01', word_count: 300, reading_minutes: 2, cefr_level: 'B1', article_v_level: 5, license_class: 'public_domain' }

const h = vi.hoisted(() => ({ mode: 'ok' as 'ok' | 'missing' | 'error' | 'throw', user: null as string | null, getUser: 0, start: 0, redirects: [] as string[] }))
// React 18 의 서버 cache 는 이 환경에 없다 — 요청 범위 캐시는 대상이 아니므로 그대로 부른다
vi.mock('react', async (original) => ({ ...(await original<typeof import('react')>()), cache: <T,>(fn: T) => fn }))
vi.mock('next/navigation', () => ({ redirect: (href: string) => { h.redirects.push(href); throw Error(`REDIRECT ${href}`) } }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: React.ReactNode }) => createElement('a', { ...rest, href, 'data-prefetch': String(prefetch) }, children) }
})
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const chain: Record<string, unknown> = {}
    for (const k of ['select', 'eq', 'neq', 'limit']) chain[k] = () => chain
    chain.maybeSingle = async () => {
      if (h.mode === 'throw') throw Error('controlled network failure')
      if (h.mode === 'error') return { data: null, error: { message: 'controlled read failure' } }
      return { data: h.mode === 'ok' ? ROW : null, error: null }
    }
    chain.then = (res: (v: unknown) => unknown) => res({ data: [], error: null })
    return {
      from: () => chain,
      auth: { getUser: async () => { h.getUser++; return { data: { user: h.user ? { id: h.user } : null }, error: null } } },
    }
  },
}))
vi.mock('@/lib/articles/start-learning', () => ({ startArticleLearning: async () => { h.start++; return { ok: true, textId: 'text-1' } } }))
vi.mock('@/lib/library/article-vocab', () => ({ fetchArticleVocabPreview: async () => null }))

import Page, { generateMetadata } from '../[bookId]/page'

const html = async () => renderToStaticMarkup((await Page({ params: { bookId: ID } })) as ReactElement)
const retryTag = (s: string) => s.match(/<a[^>]*data-testid="article-unavailable-retry"[^>]*>[^<]*<\/a>/)?.[0] ?? null

beforeEach(() => { h.mode = 'ok'; h.user = null; h.getUser = 0; h.start = 0; h.redirects = [] })

describe('읽기 실패는 404 가 아니다', () => {
  it.each(['error', 'throw'] as const)('%s: 이동 없이 실패 안내 + 같은 주소 다시 열기, 신원 · 학습 시작 0회', async (mode) => {
    h.mode = mode
    const out = await html()
    expect(h.redirects).toEqual([])
    expect(out).toContain('글을 불러오지 못했어요')
    expect(out).toContain('없는 글이라는 뜻이 아니에요')
    const tag = retryTag(out)
    expect(tag).not.toBeNull()
    expect(tag).toContain(`href="/library/scripts/${ID}"`)
    expect(tag).toContain('min-h-[44px]')
    expect(tag).toContain('focus-visible:ring-2')
    // E01 — 같은 주소 next/link 는 라우터 캐시를 재사용해 새 조회가 없었다(실측). 문서 이동 <a> 여야 한다(next/link 대역의 data-prefetch 없음)
    expect(tag).not.toContain('data-prefetch')
    expect(out).toContain('href="/library/scripts"')
    expect([h.getUser, h.start]).toEqual([0, 0])
  })
  it('metadata: 실패는 중립({})', async () => {
    h.mode = 'error'
    expect(await generateMetadata({ params: { bookId: ID } })).toEqual({})
  })
})

describe('회귀', () => {
  it('없는 글(data null · 오류 없음): 기존 도서 라우트 이동', async () => {
    h.mode = 'missing'
    await expect(html()).rejects.toThrow(/REDIRECT/)
    expect(h.redirects).toEqual([`/library/books/${ID}`])
  })
  it('찾은 글 · 비로그인: 미리보기, 실패 안내 없음', async () => {
    const out = await html()
    expect(out).toContain('Harbor Lights')
    expect(out).not.toContain('글을 불러오지 못했어요')
    expect(h.redirects).toEqual([])
    expect((await generateMetadata({ params: { bookId: ID } })).title).toBe('Harbor Lights')
  })
  it('찾은 글 · 로그인: 기존처럼 학습 시작 후 이동', async () => {
    h.user = 'u1'
    await expect(html()).rejects.toThrow(/REDIRECT/)
    expect(h.redirects).toEqual(['/text/text-1?mode=read'])
    expect(h.start).toBe(1)
  })
})
