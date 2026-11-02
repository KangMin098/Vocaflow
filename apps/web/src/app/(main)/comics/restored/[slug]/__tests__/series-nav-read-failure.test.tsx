// apps/web/src/app/(main)/comics/restored/[slug]/__tests__/series-nav-read-failure.test.tsx
// T-0449 — 같은 시리즈 이웃 호 조회(list_pd_comics) 실패가 이미 읽힌 복원 만화 본문을 오류 화면으로 바꾸지 않는다.
//   실제 restored/[slug]/page.tsx — 페이지와 그 안의 async 서버 컴포넌트(SeriesNav)를 아래 resolveAsync 로 끝까지 풀어 그린다
//   (저장소의 기존 페이지 테스트는 최상위 async 페이지만 await 한다 — 중첩 async 자식을 푸는 기존 도우미가 없어 여기서 둔다.
//    AsyncFunction 컴포넌트만 호출하므로 훅을 쓰는 일반 컴포넌트는 React 가 그대로 그린다). SeriesNav 는 export 하지 않았다.
//   대역: lib/pd-comic/queries(읽기 결과 통제) · Supabase 서버 클라이언트(쓰지 않음) · PdModernReader(패널 수만 그림).
import { Fragment, isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Mode = 'ok' | 'error' | 'throw' | 'empty'
const ctl = vi.hoisted(() => ({ list: 'ok' as Mode, listCalls: 0, seriesKey: 'series-a' as string | null }))
// react cache 는 테스트용 React 에 없다 — 기존 페이지 테스트(library/scripts · comics/adapted/[bookId])와 같은 통과 대역
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T,>(f: T) => f }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({}) }))
vi.mock('@/lib/pd-comic/queries', () => ({
  selectPdComic: async () => ({ ready: true, data: [1, 2, 3].map((k) => ({ panelOrder: k, imageUrl: `/p/${k}.webp`, bubbles: [] })) }),
  selectPdComicInfo: async (_c: unknown, slug: string) => ({
    slug, title: 'Issue Two', seriesKey: ctl.seriesKey, seriesTitle: 'Series A', issueNo: 2, publishedYear: 1945,
    sourceArchive: 'Archive', sourceUrl: 'https://example.org/a', pdBasis: 'no-renewal',
  }),
  listPdComics: async () => {
    ctl.listCalls++
    if (ctl.list === 'throw') throw new Error('PRIVATE_LIST_REJECTION')
    if (ctl.list === 'error') throw Object.assign(new Error('PRIVATE_LIST_ERROR'), { code: '500' }) // listPdComics throws non-schema errors
    if (ctl.list === 'empty') return { ready: true, data: [] }
    return { ready: true, data: [
      { slug: 'iss-1', title: 'Issue One', issueNo: 1 },
      { slug: CUR, title: 'Issue Two', issueNo: 2 },
      { slug: 'iss-3', title: 'Issue Three', issueNo: 3 },
    ] }
  },
}))
vi.mock('@/components/comic/PdModernReader', () => ({ default: ({ pages }: { pages: unknown[] }) => <div data-testid="reader">panels:{pages.length}</div> }))

import Page from '../page'

const CUR = 'iss-2'
const AsyncFn = (async () => {}).constructor
async function resolveAsync(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolveAsync))
  if (!isValidElement<{ children?: ReactNode }>(node)) return node
  if (typeof node.type === 'function' && node.type instanceof AsyncFn) {
    return resolveAsync(await (node.type as (p: unknown) => Promise<ReactNode>)(node.props))
  }
  const children = node.props.children
  if (children === undefined) return node
  const resolved = await resolveAsync(children)
  return { ...node, props: { ...node.props, children: resolved } }
}
async function render() {
  const tree = await Page({ params: { slug: CUR } })
  return renderToStaticMarkup(<Fragment>{await resolveAsync(tree)}</Fragment>)
}

beforeEach(() => { ctl.list = 'ok'; ctl.listCalls = 0; ctl.seriesKey = 'series-a' })

describe('/comics/restored/[slug] — 이웃 호 조회 실패 (T-0449)', () => {
  for (const mode of ['error', 'throw'] as const) {
    it(`list_pd_comics ${mode} → 본문 그대로 + 실패 안내(role=status) + 같은 주소 다시 불러오기 <a>(44px), 렌더가 실패하지 않음`, async () => {
      ctl.list = mode
      const h = await render()
      expect(h).toContain('data-testid="reader"')
      expect(h).toContain('panels:3')
      expect(h).toContain('data-testid="pd-series-nav-unavailable"')
      expect(h).toMatch(/role="status"[^>]*>같은 시리즈의 다른 호를 불러오지 못했어요/)
      const a = h.match(/<a [^>]*data-testid="pd-series-nav-reload"[^>]*>/)?.[0] ?? ''
      expect(a).toContain(`href="/comics/restored/${CUR}"`)
      expect(a).toContain('min-h-[44px]')
      expect(a).toContain('focus-visible:ring-2')
      expect(h).not.toContain('이전 호')
      expect(h).not.toContain('PRIVATE_')
      expect(h).toContain('Archive') // Provenance 그대로
    })
  }
  it('성공 → 이전 호 · 다음 호 링크 그대로, 안내 없음', async () => {
    const h = await render()
    expect(h).toContain('이전 호')
    expect(h).toContain('href="/comics/restored/iss-1"')
    expect(h).toContain('다음 호')
    expect(h).not.toContain('pd-series-nav-unavailable')
  })
  it('확정된 빈 목록 → 탐색 없음(기존), 안내 없음', async () => {
    ctl.list = 'empty'
    const h = await render()
    expect(h).not.toContain('같은 시리즈의 다른 호를')
    expect(h).not.toContain('이전 호')
  })
  it('시리즈 없음 → 목록 조회 0회, 안내 없음', async () => {
    ctl.seriesKey = null
    const h = await render()
    expect(ctl.listCalls).toBe(0)
    expect(h).not.toContain('pd-series-nav-unavailable')
  })
})
