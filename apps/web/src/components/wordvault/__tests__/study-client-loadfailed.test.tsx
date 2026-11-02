// apps/web/src/components/wordvault/__tests__/study-client-loadfailed.test.tsx
// @vitest-environment node
// T-0415 — 단어 조회 실패 화면: 모드에 맞는 문구(학습 · 복습) + 같은 범위로 다시 여는 링크(44px · 초점 표시), 지도 복귀는 그대로.
//   자동 재시도 없음(링크는 prefetch 끔 — 누를 때만 다시 연다). 실패가 아닌 화면은 바뀌지 않는다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ mode: 'error' as 'error' | 'throw', reads: 0, redirects: [] as string[] }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), useSearchParams: () => new URLSearchParams(), redirect: (href: string) => { auth.redirects.push(href); throw Error(`REDIRECT ${href}`) } }))
// 실제 study page → 실제 WordVaultStudyClient(T-0415 F01). 대역은 getUser 와 단어 조회뿐 — 실제 Auth/DB 없음.
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => { if (auth.mode === 'throw') throw Error('controlled getUser rejection'); return { data: { user: null }, error: { name: 'AuthApiError', message: 'controlled' } } } } }),
}))
vi.mock('@/lib/wordvault/study-queries', async (original) => ({
  ...(await original<typeof import('@/lib/wordvault/study-queries')>()),
  fetchStudyVocabularies: async () => { auth.reads++; return [] },
  fetchAllStudyVocabulariesOrdered: async () => { auth.reads++; return [] },
}))
vi.mock('@/lib/wordvault/set-membership-query', () => ({ loadArticleSetMembership: async () => { auth.reads++; return null } }))
vi.mock('@/components/wordvault/StudyMode', () => ({ StudyMode: () => null }))
vi.mock('@/components/illustrations/Illustration', () => ({ Illustration: () => null }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: React.ReactNode }) => createElement('a', { ...rest, href, 'data-prefetch': String(prefetch) }, children) }
})

import { WordVaultStudyClient } from '@/components/wordvault/WordVaultStudyClient'
import StudyPage from '@/app/(main)/wordvault/study/page'

const render = (el: React.ReactElement) => renderToStaticMarkup(el)
const reopenTag = (html: string) => html.match(/<a[^>]*data-testid="vocab-load-failed-reopen"[^>]*>[^<]*<\/a>/)?.[0] ?? null
const hrefOf = (tag: string) => tag.match(/href="([^"]*)"/)![1].replace(/&amp;/g, '&')

describe('loadFailed — 모드에 맞는 문구', () => {
  it('study: 「학습할 단어가 없다는 뜻이 아니에요」 · 복습 문구 없음', () => {
    const html = render(<WordVaultStudyClient words={[]} loadFailed />)
    expect(html).toContain('학습할 단어가 없다는 뜻이 아니에요')
    expect(html).not.toContain('복습')
  })
  it('review: 「복습할 단어가 없다는 뜻이 아니에요」', () => {
    const html = render(<WordVaultStudyClient words={[]} mode="review" loadFailed />)
    expect(html).toContain('복습할 단어가 없다는 뜻이 아니에요')
  })
})

describe('loadFailed — 다시 열기 링크', () => {
  it('넘겨받은 reopenHref 로, 44px · focus-visible · prefetch 없음', () => {
    const reopen = '/wordvault/study?filter=state%3Anew&from=%2Fwordvault%2Fbrowse'
    const tag = reopenTag(render(<WordVaultStudyClient words={[]} loadFailed reopenHref={reopen} />))
    expect(tag).not.toBeNull()
    expect(hrefOf(tag!)).toBe(reopen)
    expect(tag).toContain('min-h-[44px]')
    expect(tag).toContain('focus-visible:outline')
    expect(tag).toContain('data-prefetch="false"')
    expect(tag).toContain('학습 다시 열기')
  })
  it('reopenHref 없으면 모드의 기본 경로', () => {
    expect(hrefOf(reopenTag(render(<WordVaultStudyClient words={[]} loadFailed />))!)).toBe('/wordvault/study')
    const tag = reopenTag(render(<WordVaultStudyClient words={[]} mode="review" loadFailed />))
    expect(hrefOf(tag!)).toBe('/wordvault/review')
    expect(tag).toContain('복습 다시 열기')
  })
  it('지도 진입: 지도 복귀 바와 다시 열기가 함께 있다', () => {
    const mapBack = '/csat/diagnosis?from=map'
    const html = render(<WordVaultStudyClient words={[]} mode="review" mapBack={mapBack} reopenHref="/wordvault/review?from=map" loadFailed />)
    expect(html).toContain('data-testid="vocab-map-return"')
    expect(hrefOf(reopenTag(html)!)).toBe('/wordvault/review?from=map')
  })
})

describe('실패가 아닌 화면은 그대로', () => {
  it('빈 상태 · 출처 실패에는 다시 열기 링크가 없다', () => {
    expect(reopenTag(render(<WordVaultStudyClient words={[]} />))).toBeNull()
    expect(reopenTag(render(<WordVaultStudyClient words={[]} reopenHref="/x" source={{ total: 0, conditions: '', error: 'load' }} />))).toBeNull()
  })
})

describe('실제 study page 의 로그인 조회 실패 — 범위를 지킨 다시 열기(F01)', () => {
  const SCOPED = { filter: 'state:new', q: 'harb', from: '/wordvault/browse' }
  for (const mode of ['error', 'throw'] as const) {
    it(`getUser ${mode}: 다시 열기 href 가 필터 · 검색 · 복귀를 지킨다, 이동 · 조회 없음`, async () => {
      auth.mode = mode; auth.reads = 0; auth.redirects = []
      const html = render((await StudyPage({ searchParams: SCOPED })) as React.ReactElement)
      const tag = reopenTag(html)
      expect(tag).not.toBeNull()
      const href = new URL(hrefOf(tag!), 'http://x')
      expect(href.pathname).toBe('/wordvault/study')
      expect(href.searchParams.get('filter')).toBe('state:new')
      expect(href.searchParams.get('q')).toBe('harb')
      expect(href.searchParams.get('from')).toBe('/wordvault/browse')
      expect(auth.redirects).toEqual([])
      expect(auth.reads).toBe(0)
    })
    it(`getUser ${mode}: 외부 from 은 싣지 않고, 조건 없는 진입은 기본 경로`, async () => {
      auth.mode = mode
      const evil = reopenTag(render((await StudyPage({ searchParams: { ...SCOPED, from: 'https://evil.example/x' } })) as React.ReactElement))!
      expect(hrefOf(evil)).not.toContain('evil')
      expect(new URL(hrefOf(evil), 'http://x').searchParams.get('filter')).toBe('state:new')
      expect(hrefOf(reopenTag(render((await StudyPage({ searchParams: {} })) as React.ReactElement))!)).toBe('/wordvault/study')
    })
  }
})
