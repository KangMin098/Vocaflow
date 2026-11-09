// apps/web/src/app/(main)/text/[id]/comic/__tests__/text-read-failure.test.tsx
// /text/[id]/comic — texts 조회 오류 · 거부(throw)는 「없는 글」(404)이 아니다.
//   읽기 실패 화면(role=alert · 같은 주소 다시 열기 · 본문으로)을 그리고 만화 RPC · 진도 조회로 넘어가지 않는다.
//   행 없음만 404(기존). 자동 재시도 없음. 대역: Supabase 서버 클라이언트 · ComicReader. 실제 Auth/DB 없음.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ctl = vi.hoisted(() => ({ text: 'row' as 'row' | 'none' | 'error' | 'throw', rpcs: 0, notFounds: 0 }))
const PAGES = [1, 2].map((k) => ({ page_order: k, chapter_idx: 1, image_url: `/c/${k}.webp`, bubbles: [], target_vocab: [], stave_label: null, book_v_level: 3 }))

vi.mock('next/navigation', () => ({
  notFound: () => { ctl.notFounds++; throw new Error('NEXT_NOT_FOUND') },
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    from(table: string) {
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq']) chain[m] = () => chain
      chain.maybeSingle = async () => {
        if (table === 'texts') {
          if (ctl.text === 'throw') throw new Error('PRIVATE texts rejection')
          if (ctl.text === 'error') return { data: null, error: { message: 'PRIVATE texts error', code: '57014' } }
          if (ctl.text === 'none') return { data: null, error: null }
          return { data: { id: 'T1', title: 'Ch', chapter_title: null, chapter_idx: 1, library_book_id: 'B1' }, error: null }
        }
        if (table === 'library_books') return { data: { title: 'Book' }, error: null }
        return { data: null, error: null }
      }
      return chain
    },
    rpc: async (fn: string) => {
      ctl.rpcs++
      return fn === 'select_book_comic_all' ? { data: PAGES, error: null } : { data: null, error: null }
    },
  }),
}))
vi.mock('@/components/comic/ComicReader', () => ({ ComicReader: () => <div data-reader="stub" /> }))

import Page from '../page'

const render = async () => renderToStaticMarkup(await Page({ params: { id: 'T1' } } as never))

beforeEach(() => { ctl.rpcs = 0; ctl.notFounds = 0 })

describe('/text/[id]/comic — 글 조회 실패는 없는 글이 아니다', () => {
  it.each(['error', 'throw'] as const)('%s → 404 없이 읽기 실패 화면 + 같은 주소 다시 열기 · 만화 RPC 0', async (mode) => {
    ctl.text = mode
    const html = await render()
    expect(ctl.notFounds).toBe(0)
    expect(ctl.rpcs).toBe(0)
    expect(html).toMatch(/<[a-z0-9]+ role="alert"/)
    expect(html).toContain('만화를 지금 불러오지 못했어요')
    expect(html).not.toContain('PRIVATE')
    expect(html).not.toContain('data-reader="stub"')
    const reopen = /<a[^>]*data-testid="comic-text-reopen"[^>]*>/.exec(html)?.[0] ?? ''
    expect(reopen).toContain('href="/text/T1/comic"')
    expect(reopen).toContain('min-h-11')
    expect(reopen).toContain('focus-visible:outline')
    expect(html).toContain('href="/text/T1?mode=read"')
  })

  it('행 없음은 그대로 404', async () => {
    ctl.text = 'none'
    await expect(render()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(ctl.notFounds).toBe(1)
    expect(ctl.rpcs).toBe(0)
  })

  it('정상 조회는 기존대로 리더를 그린다', async () => {
    ctl.text = 'row'
    const html = await render()
    expect(ctl.notFounds).toBe(0)
    expect(html).toContain('data-reader="stub"')
    expect(html).not.toContain('만화를 지금 불러오지 못했어요')
  })
})
