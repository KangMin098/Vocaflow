// apps/web/src/app/(main)/scriptquiz/play/__tests__/text-session-read-failure.test.tsx
// T-0420 — 실제 page.tsx + 실제 questions.ts(fetchQuizSession) 합성. texts 조회가 실패하면
//   퀴즈를 띄우지 않고 role=alert 안내 + /scriptquiz 링크(44px). 대역: Supabase 클라이언트 · 화면 밖 구성 요소.
import { isValidElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ctl = vi.hoisted(() => ({ textsError: true as boolean, passage: 0 }))
const Q = [{ id: 'q1', type: 'mc', question: 'Q?', question_ko: null, options: [{ id: 'a', text: 'A' }] }]
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'viewer-A' } }, error: null }) },
    from(table: string) {
      const res = table === 'texts'
        ? (ctl.textsError ? { data: null, error: { message: 'PRIVATE_TEXTS_ERROR' } } : { data: { id: 'T1', title: 'Ch3', library_book_id: 'B1', chapter_idx: 3 }, error: null })
        : { data: Q, error: null }
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'order']) chain[m] = () => chain
      chain.maybeSingle = async () => res
      chain.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(res).then(ok, bad)
      return chain
    },
  }),
}))
vi.mock('@/lib/scriptquiz/own-passage', async () => ({ ...await vi.importActual<typeof import('@/lib/scriptquiz/own-passage')>('@/lib/scriptquiz/own-passage'), readOwnPassage: async () => { ctl.passage++; return undefined } }))
vi.mock('@/components/game/scriptquiz/ScriptQuiz', () => ({ ScriptQuiz: () => null }))
vi.mock('@/components/layout/ResourceContext', () => ({ ResourceContext: () => null }))
vi.mock('@/lib/scriptquiz/reader-anchor-context', () => ({ EvidenceReaderProvider: ({ children }: { children: ReactNode }) => children }))
vi.mock('@/lib/library/content-storage', () => ({ getChapterContent: vi.fn() }))

import Page from '../page'
import { ScriptQuiz } from '@/components/game/scriptquiz/ScriptQuiz'

function find(node: ReactNode): Record<string, unknown> | undefined {
  if (Array.isArray(node)) return node.map(find).find(Boolean)
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined
  if (node.type === ScriptQuiz) return node.props as Record<string, unknown>
  return find(node.props.children)
}
const textId = '11111111-1111-4111-8111-111111111111'

beforeEach(() => { ctl.passage = 0 })

describe('/scriptquiz/play?text= — texts 조회 실패 (T-0420)', () => {
  it('오류 → role=alert 안내, ScriptQuiz 없음, /scriptquiz 44px 링크, 내부 오류 비노출', async () => {
    ctl.textsError = true
    const tree = await Page({ searchParams: { text: textId } })
    expect(find(tree)).toBeUndefined()
    const html = renderToStaticMarkup(tree)
    expect(html).toContain('role="alert"')
    expect(html).toContain('퀴즈를 불러오지 못했어요')
    expect(html).toContain('결과를 기록하지 않았어요')
    const link = html.match(/<a [^>]*href="\/scriptquiz"[^>]*>/)?.[0] ?? ''
    expect(link).toContain('min-h-[44px]')
    expect(html).not.toContain('PRIVATE_TEXTS_ERROR')
    expect(ctl.passage).toBe(0)
  })
  it('성공 → ScriptQuiz 에 book ref 세션 그대로', async () => {
    ctl.textsError = false
    const props = find(await Page({ searchParams: { text: textId } }))
    expect((props?.session as { content?: unknown })?.content).toEqual({ type: 'book', id: 'B1', chapter: 3 })
  })
})
