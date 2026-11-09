// apps/web/src/app/(main)/text/[id]/__tests__/word-set-stats-read-failure.test.tsx
// 지문 layout — 헤더 칩용 챕터 단어장 구독 통계(fetchBookWordSetSubscriptionStats) 읽기 실패가
//   읽기 화면 전체를 넘어뜨리지 않는다. 본문(children) · 챕터 목록 · 도서는 그대로 그리고,
//   통계는 모름(null) 으로 두며 role=status 안내 + 같은 주소 다시 열기를 보인다. 자동 재시도 없음.
//   대역: Supabase 서버 클라이언트 · G2 · 활성화 · 라우터 · 통계 조회. 실제 Auth · DB 요청 0.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const st = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  stats: 'ok' as 'ok' | 'throw',
  statsCalls: 0,
  refresh: 0,
}))

const BASE = {
  id: 't1', user_id: 'u1', title: 'Chapter One', cefr_level: 'B1', status: 'in_progress', library_book_id: null, user_book_group_id: null,
  chapter_idx: null, chapter_title: null, content: 'Every reader encounters the same page differently.', paragraph_offsets: [0], sentence_offsets: [0], chapter_word_count: 7,
}
const LIB = { ...BASE, library_book_id: 'b1', chapter_idx: 1, chapter_title: 'Chapter One' }
const BOOK = { id: 'b1', title: 'Synthetic Book', author: 'A. Writer', cefr_level: 'B1', chapter_count: 2, librivox_audio: null, illustrations: null, audio_url: null }
const SIBS = [
  { id: 't1', chapter_idx: 1, chapter_title: 'Chapter One', status: 'in_progress' },
  { id: 't2', chapter_idx: 2, chapter_title: 'Chapter Two', status: 'not_started' },
]

vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('NEXT_NOT_FOUND') },
  useRouter: () => ({ refresh: () => { st.refresh++ }, push: () => {} }),
  usePathname: () => '/text/t1',
  useSearchParams: () => new URLSearchParams(),
}))

function builder(table: string) {
  const b: Record<string, unknown> = {}
  let selected = ''
  for (const m of ['eq', 'in', 'order', 'limit', 'neq', 'is', 'not', 'gte', 'lte', 'filter', 'match']) b[m] = () => b
  b.select = (cols: string) => { selected = cols; return b }
  b.maybeSingle = async () => {
    if (table === 'v_text_content') return { data: st.row, error: null }
    if (table === 'library_books') return { data: BOOK, error: null }
    return { data: null, error: null }
  }
  b.single = b.maybeSingle
  b.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => {
    if (table === 'texts' && selected.includes('chapter_title')) return Promise.resolve({ data: SIBS, error: null }).then(res, rej)
    return Promise.resolve({ data: null, error: null }).then(res, rej)
  }
  return b
}

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ from: (t: string) => builder(t), rpc: async () => ({ data: null, error: null }), auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) } }) }))
vi.mock('@/lib/library/mark-progress', () => ({ markChapterStarted: async () => {} }))
vi.mock('@/lib/library/activate-chapter', () => ({ activateChapterLearning: async () => {} }))
vi.mock('@/lib/library/chapter-words-queries', () => ({ getChapterWords: async () => [] }))
vi.mock('@/lib/library/books/queries', () => ({
  // 실제 함수는 조회 오류를 throw 한다(queries.ts `if (error) throw error`) — 그 모양을 그대로 흉내 낸다
  fetchBookWordSetSubscriptionStats: async () => {
    st.statsCalls++
    if (st.stats === 'throw') throw Object.assign(new Error('canceling statement due to statement timeout'), { code: '57014' })
    return { subscribed: 1, total: 2 }
  },
}))

import TextWorkspaceLayout from '../layout'
import { useTextContent } from '../text-content-context'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

const knownU1: StoryAuthSource = { subscribe: () => () => {}, currentUserId: async () => 'u1', testOnlyKnownUserId: () => 'u1' }

/** provider 값을 화면에 드러내는 자식 — 본문 · 챕터 목록 · 통계가 실제로 실렸는지 본다 */
function Probe() {
  const c = useTextContent()
  const stats = c?.bookWordSetStats
  return <p data-child>{`chapters=${c?.chapters.length ?? -1} book=${c?.book?.title ?? 'none'} stats=${stats ? `${stats.subscribed}/${stats.total}` : 'unknown'}`}</p>
}

async function render() {
  const el = await TextWorkspaceLayout({ children: <Probe />, params: { id: 't1' } } as never)
  return renderToStaticMarkup(<StoryAuthSourceContext.Provider value={knownU1}>{el}</StoryAuthSourceContext.Provider>)
}

beforeEach(() => {
  st.refresh = 0
  st.statsCalls = 0
  st.stats = 'ok'
})

describe('지문 layout — 단어장 구독 통계 읽기 실패는 본문을 막지 않는다', () => {
  it('도서 챕터 · 통계 조회 throw → 본문 · 챕터 목록 유지 + 통계 모름 + role=status 안내 + 다시 열기', async () => {
    st.row = LIB
    st.stats = 'throw'
    const html = await render()
    expect(st.statsCalls).toBe(1) // 자동 재시도 없음
    expect(html).toContain('data-child="true"')
    expect(html).toContain('chapters=2 book=Synthetic Book stats=unknown')
    expect(html).toMatch(/<p role="status"[^>]*data-testid="book-context-unavailable"/)
    expect(html).toContain('도서 정보를 불러오지 못했어요')
    const a = /<a[^>]*data-testid="book-context-reopen"[^>]*>/.exec(html)?.[0] ?? ''
    expect(a).toContain('href=""')
    expect(a).toContain('min-h-[44px]')
    expect(st.refresh).toBe(0)
  })

  it('도서 챕터 · 통계 성공 → 안내 없음, 통계 실림(기존 그대로)', async () => {
    st.row = LIB
    const html = await render()
    expect(html).not.toContain('book-context-unavailable')
    expect(html).toContain('chapters=2 book=Synthetic Book stats=1/2')
  })

  it('독립 글(도서 없음) → 통계 조회 자체가 없다', async () => {
    st.row = BASE
    const html = await render()
    expect(st.statsCalls).toBe(0)
    expect(html).not.toContain('book-context-unavailable')
    expect(html).toContain('chapters=0 book=none stats=unknown')
  })
})
