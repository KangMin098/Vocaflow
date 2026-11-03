// apps/web/src/app/(main)/text/[id]/comic/__tests__/progress-read-unknown.test.tsx
// T-0435 — 실제 comic/page.tsx. comic_read_progress 조회 오류 · 예외는 「진도 없음(0)」이 아니라 serverProgressKnown=false.
//   대역: Supabase 서버 클라이언트(표 · RPC 결과 통제) · ComicReader(받은 props 만 기록). 실제 Auth/DB 없음.
import { isValidElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ctl = vi.hoisted(() => ({ prog: 'row' as 'row' | 'none' | 'error' | 'throw', reads: 0 }))
const PAGES = [1, 2, 3, 4, 5].map((k) => ({ page_order: k, chapter_idx: 1, image_url: `/c/${k}.webp`, bubbles: [], target_vocab: [], stave_label: null, book_v_level: 3 }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    from(table: string) {
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq']) chain[m] = () => chain
      chain.maybeSingle = async () => {
        if (table === 'texts') return { data: { id: 'T1', title: 'Ch', chapter_title: null, chapter_idx: 1, library_book_id: 'B1' }, error: null }
        if (table === 'library_books') return { data: { title: 'Book' }, error: null }
        if (table === 'comic_read_progress') {
          ctl.reads++
          if (ctl.prog === 'throw') throw new Error('PRIVATE progress rejection')
          if (ctl.prog === 'error') return { data: null, error: { message: 'PRIVATE progress error' } }
          if (ctl.prog === 'none') return { data: null, error: null }
          return { data: { last_index: 3 }, error: null }
        }
        return { data: null, error: null }
      }
      return chain
    },
    rpc: async (fn: string) => (fn === 'select_book_comic_all' ? { data: PAGES, error: null } : { data: null, error: null }),
  }),
}))
vi.mock('@/components/comic/ComicReader', () => ({ ComicReader: () => null }))

import Page from '../page'
import { ComicReader } from '@/components/comic/ComicReader'

function readerProps(node: ReactNode): Record<string, unknown> | undefined {
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined
  if (node.type === ComicReader) return node.props as Record<string, unknown>
  return undefined
}
const run = async () => readerProps(await Page({ params: { id: 'T1' } } as never))

beforeEach(() => { ctl.reads = 0 })

describe('/text/[id]/comic — 진도 조회 실패 (T-0435)', () => {
  it('오류 → serverProgressKnown=false, initialIndex 0', async () => {
    ctl.prog = 'error'
    const p = await run()
    expect(p?.serverProgressKnown).toBe(false)
    expect(p?.initialIndex).toBe(0)
    expect(ctl.reads).toBe(1)
  })
  it('예외 → serverProgressKnown=false', async () => {
    ctl.prog = 'throw'
    expect((await run())?.serverProgressKnown).toBe(false)
  })
  it('저장된 위치 3 → known, initialIndex 3 (기존)', async () => {
    ctl.prog = 'row'
    const p = await run()
    expect(p?.serverProgressKnown).toBe(true)
    expect(p?.initialIndex).toBe(3)
  })
  it('행 없음(오류 없음) → known, 0 (기존)', async () => {
    ctl.prog = 'none'
    const p = await run()
    expect(p?.serverProgressKnown).toBe(true)
    expect(p?.initialIndex).toBe(0)
  })
})
