// apps/web/src/app/(main)/library/books/[bookId]/__tests__/resume-unavailable-page.test.tsx
// T-0408 — 실제 도서 상세 서버 페이지(+ 실제 getResumeTarget · UserPreviewClient)를 서버 렌더로 그린다. Supabase · 부가 조회만 대역.
//   texts 조회 실패 + 로그인 → redirect 0 · 등록 CTA 없음 · 「학습 기록을 확인하지 못했어요」 + 「다시 확인」.
//   행 0개 → 등록 CTA(미등록 그대로) · in_progress → 그 장으로 redirect(회귀).
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  texts: { data: [] as unknown, error: null as { message: string } | null },
  redirects: [] as string[],
  loggedIn: true,
  textReads: 0,
  guard: null as import('@/components/library/story/use-story-auth-guard').StoryAuthGuard | null,
  observedOwners: [] as Array<string | null>,
}))

vi.mock('@/components/library/story/use-story-auth-guard', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/library/story/use-story-auth-guard')>()
  return {
    ...actual,
    // RSC cannot run client effects: keep the actual event-driven guard and substitute only its hook snapshot.
    useStoryAuthGuard: (owner: string | null) => {
      h.observedOwners.push(owner)
      return { guard: h.guard, status: h.guard?.status ?? 'same' }
    },
  }
})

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
        order: () => {
          if (table === 'texts') h.textReads++
          return Promise.resolve(table === 'texts' ? h.texts : { data: [], error: null })
        },
        maybeSingle: () => Promise.resolve(table === 'library_books' ? { data: BOOK, error: null } : { data: null, error: null }),
      }
      return c
    }
    return { from: q, auth: { getUser: async () => ({ data: { user: h.loggedIn ? { id: 'u1' } : null }, error: null }) } }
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

import LibraryBookPreviewPage from '../page'
import { StoryAuthGuard, type StoryAuthChange } from '@/components/library/story/use-story-auth-guard'

async function render(preview = false) {
  try {
    const el = await LibraryBookPreviewPage({ params: { bookId: 'b1' }, searchParams: preview ? { preview: '1' } : {} } as Parameters<typeof LibraryBookPreviewPage>[0])
    return renderToStaticMarkup(el)
  } catch (e) {
    if (String(e).includes('NEXT_REDIRECT')) return null
    throw e
  }
}

beforeEach(() => {
  h.redirects = []
  h.loggedIn = true
  h.textReads = 0
  h.guard = null
  h.observedOwners = []
})

describe('도서 이어읽기 링크 — 계정 변경 경계', () => {
  const fixture = () => {
    h.texts = { data: [{ id: 't5', chapter_idx: 5, chapter_title: '5', status: 'in_progress' }], error: null }
    h.guard = new StoryAuthGuard('u1')
    let emit!: (event: StoryAuthChange) => void
    const off = h.guard.connect({
      subscribe: (listener) => { emit = listener; return () => {} },
      currentUserId: () => new Promise(() => {}),
    })
    return { emit, off }
  }

  it('checking에서는 이전 링크를 숨기고 같은 계정 긍정 확인 후 표시한다', async () => {
    const auth = fixture()
    try {
      const checking = await render(true)
      expect(checking).not.toContain('href="/text/t5?mode=read"')
      expect(checking).not.toContain('내 학습에 추가')
      expect(checking).toContain('다시 확인')
      expect(checking).toContain('min-h-[44px]')
      expect(checking).toContain('focus-visible:ring-2')
      auth.emit({ event: 'SIGNED_IN', userId: 'u1' })
      expect(await render(true)).toContain('href="/text/t5?mode=read"')
      expect(h.observedOwners).toEqual(['u1', 'u1'])
    } finally { auth.off() }
  })

  it.each([
    { event: 'SIGNED_OUT', userId: null },
    { event: 'SIGNED_IN', userId: 'u2' },
  ])('$event/$userId 뒤 이전 본인 링크를 폐기하며 옛 계정 이벤트로 되살리지 않는다', async (change) => {
    const auth = fixture()
    try {
      auth.emit({ event: 'SIGNED_IN', userId: 'u1' })
      expect(await render(true)).toContain('href="/text/t5?mode=read"')
      auth.emit(change)
      const changed = await render(true)
      expect(changed).not.toContain('href="/text/t5?mode=read"')
      expect(changed).not.toContain('내 학습에 추가')
      expect(changed).toContain('다시 확인')
      expect(changed).not.toContain('u1')
      expect(changed).not.toContain('u2')
      auth.emit({ event: 'SIGNED_IN', userId: 'u1' })
      expect(await render(true)).not.toContain('href="/text/t5?mode=read"')
      expect(h.observedOwners).toEqual(['u1', 'u1', 'u1'])
    } finally { auth.off() }
  })

  it.each([true, false])('읽기 대상 없는 로그인=%s 화면은 새 계정 구독 없이 기존 등록 안내를 유지한다', async (loggedIn) => {
    h.loggedIn = loggedIn
    h.texts = { data: [], error: null }
    h.guard = new StoryAuthGuard('u1')
    const html = await render(true)
    expect(html).toContain(loggedIn ? '내 학습에 추가' : '로그인하고 내 학습에 추가')
    expect(html).not.toContain('href="/text/')
    expect(h.observedOwners).toEqual([])
  })
})

describe('도서 개요 복귀 — 실제 읽던 장 연결', () => {
  const reading = [
    { id: 't1', chapter_idx: 1, chapter_title: '1', status: 'completed' },
    { id: 't5', chapter_idx: 5, chapter_title: '5', status: 'in_progress' },
  ]

  it('preview=1은 개요에 머물고 재등록 대신 읽던 5장으로 연결한다', async () => {
    h.texts = { data: reading, error: null }
    const html = await render(true)
    expect(h.redirects).toEqual([])
    expect(html).toContain('이어 읽기')
    expect(html).not.toContain('내 학습에 추가')
    expect(h.textReads).toBe(1)
    const link = /<a[^>]*href="\/text\/t5\?mode=read"[^>]*>/.exec(html ?? '')?.[0] ?? ''
    expect(link).toContain('min-h-[44px]')
    expect(link).toContain('focus-visible:ring-2')
    expect(html).not.toContain('/text/t1')
  })

  it('preview=1의 미등록 확인은 등록 버튼을 유지한다', async () => {
    h.texts = { data: [], error: null }
    const html = await render(true)
    expect(h.textReads).toBe(1)
    expect(h.redirects).toEqual([])
    expect(html).toContain('내 학습에 추가')
    expect(html).not.toContain('이어 읽기')
    expect(html).not.toContain('학습 기록을 확인하지 못했어요')
  })

  it('preview=1의 조회 실패는 등록/이어읽기로 추정하지 않고 재확인을 안내한다', async () => {
    h.texts = { data: null, error: { message: 'network' } }
    const html = await render(true)
    expect(h.redirects).toEqual([])
    expect(html).toContain('학습 기록을 확인하지 못했어요')
    expect(h.textReads).toBe(1)
    expect(html).toContain('다시 확인')
    expect(html).not.toContain('내 학습에 추가')
    expect(html).not.toContain('href="/text/')
  })

  it('익명 preview=1은 사용자 기록 조회 없이 로그인 등록 버튼을 유지한다', async () => {
    h.loggedIn = false
    h.texts = { data: reading, error: null }
    const html = await render(true)
    expect(h.textReads).toBe(0)
    expect(h.redirects).toEqual([])
    expect(html).toContain('로그인하고 내 학습에 추가')
    expect(html).not.toContain('이어 읽기')
  })

  it('명시적 개요가 아닌 진입은 읽던 장으로 자동 이동한다', async () => {
    h.texts = { data: reading, error: null }
    expect(await render()).toBeNull()
    expect(h.textReads).toBe(1)
    expect(h.redirects).toEqual(['/text/t5?mode=read'])
  })
})

describe('도서 상세 — 이어 읽기 조회 실패는 미등록이 아니다', () => {
  it('texts 조회 오류 → redirect 0 · 등록 CTA 없음 · 확인 못함 안내 + 다시 확인(44px)', async () => {
    h.texts = { data: null, error: { message: 'network' } }
    const html = await render()
    expect(h.redirects).toEqual([])
    expect(html).not.toBeNull()
    expect(html).not.toContain('내 학습에 추가')
    expect(html).toContain('학습 기록을 확인하지 못했어요')
    expect(html).toContain('다시 확인')
    expect(html).toContain('role="status"')
    expect(html).toContain('min-h-[44px]')
  })

  it('행 0개(미등록) → 등록 CTA 그대로 · 확인 못함 안내 없음', async () => {
    h.texts = { data: [], error: null }
    const html = await render()
    expect(h.redirects).toEqual([])
    expect(html).toContain('내 학습에 추가')
    expect(html).not.toContain('학습 기록을 확인하지 못했어요')
  })

  it('in_progress 5장 → 그 장으로 redirect(회귀)', async () => {
    h.texts = { data: [{ id: 't1', chapter_idx: 1, chapter_title: '1', status: 'completed' }, { id: 't5', chapter_idx: 5, chapter_title: '5', status: 'in_progress' }], error: null }
    expect(await render()).toBeNull()
    expect(h.redirects).toEqual(['/text/t5?mode=read'])
  })

  it('단어를 추출한 2장 → 미시작 3장을 건너뛰고 읽던 2장으로 redirect', async () => {
    h.texts = { data: [
      { id: 't1', chapter_idx: 1, chapter_title: '1', status: 'completed' },
      { id: 't2', chapter_idx: 2, chapter_title: '2', status: 'extracted' },
      { id: 't3', chapter_idx: 3, chapter_title: '3', status: 'not_started' },
    ], error: null }
    expect(await render()).toBeNull()
    expect(h.redirects).toEqual(['/text/t2?mode=read'])
  })
})
