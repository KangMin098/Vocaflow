// output/claude-team/library-resume-read/harness/render.harness.test.tsx
// T-0408 — 실제 도서 상세 서버 페이지(+ 실제 getResumeTarget · UserPreviewClient)를 서버 렌더로 그린다. Supabase · 부가 조회만 대역.
//   texts 조회 실패 + 로그인 → redirect 0 · 등록 CTA 없음 · 「학습 기록을 확인하지 못했어요」 + 「다시 확인」.
//   행 0개 → 등록 CTA(미등록 그대로) · in_progress → 그 장으로 redirect(회귀).
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  texts: { data: [] as unknown, error: null as { message: string } | null },
  redirects: [] as string[],
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {}, prefetch() {} }),
  usePathname: () => '/library/books/b1',
  useSearchParams: () => new URLSearchParams(''),
  redirect: (to: string) => {
    h.redirects.push(to)
    throw new Error('NEXT_REDIRECT')
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

const BOOK = {
  id: 'b1', title: '시험 도서', author: '저자', cefr_level: 'B1', cefr_band: 'B', book_v_level: 5, v_level_centroid_precise: null, cefrj_level: null, cefrj_confidence: null,
  flesch_kincaid_grade: null, flesch_reading_ease: null, word_count: 1000, chapter_count: 6, reading_minutes: 30, vrl_components: null,
}
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const q = (table: string) => {
      const c = {
        select: () => c,
        eq: () => c,
        order: () => Promise.resolve(table === 'texts' ? h.texts : { data: [], error: null }),
        maybeSingle: () => Promise.resolve(table === 'library_books' ? { data: BOOK, error: null } : { data: null, error: null }),
      }
      return c
    }
    return { from: q, auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) } }
  },
}))
vi.mock('@/lib/library/reader-queries', () => ({
  listChapters: async () => [],
  getChapterContent: async () => null,
}))
vi.mock('@/lib/library/books/queries', () => ({ fetchBookChapterSets: async () => [], fetchBookComposerSets: async () => [] }))
vi.mock('@/lib/library/vocab/queries', () => ({ fetchUserSubscriptions: async () => new Set<string>() }))
vi.mock('@/components/library/reader/BookContentReader', () => ({
  // 실제 리더는 클라이언트 조회가 많다 — 이 시험이 보는 것은 footerSlot(등록 CTA · 확인 안내)이라 그것만 그린다
  BookContentReader: ({ footerSlot }: { footerSlot?: React.ReactNode }) => <div data-reader="stub">{footerSlot}</div>,
}))
vi.mock('@/components/library/books/BookSupportVocabPanel', () => ({ BookSupportVocabPanel: () => null }))

import LibraryBookPreviewPage from '@/app/(main)/library/books/[bookId]/page'

async function render() {
  try {
    const el = await LibraryBookPreviewPage({ params: { bookId: 'b1' }, searchParams: {} } as Parameters<typeof LibraryBookPreviewPage>[0])
    return renderToStaticMarkup(el)
  } catch (e) {
    if (String(e).includes('NEXT_REDIRECT')) return null
    throw e
  }
}

beforeEach(() => {
  h.redirects = []
})

import { writeFileSync } from 'node:fs'
describe('harness — resumeUnavailable 상태 HTML 출력', () => {
  it('writes html', async () => {
    h.texts = { data: null, error: { message: 'network' } }
    const html = await render()
    expect(html).not.toBeNull()
    writeFileSync(process.env.HARNESS_OUT as string, html as string)
  })
})
