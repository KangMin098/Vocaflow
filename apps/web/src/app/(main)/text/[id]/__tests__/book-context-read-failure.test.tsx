// apps/web/src/app/(main)/text/[id]/__tests__/book-context-read-failure.test.tsx
// 지문 layout — 도서 · 형제 챕터 읽기 실패를 「독립 글」로 접지 않는다.
//   본문은 읽혔으므로 children 은 그대로 그리고, role=status 한 줄 + 같은 주소 「다시 열기」(44px · 보이는 초점)를 보인다.
//   성공한 도서 챕터와 진짜 독립 글에는 안내가 없다. 자동 재시도 없음.
//   대역: Supabase 서버 클라이언트(표별 응답) · G2 · 활성화 · 라우터. 실제 Auth · DB 요청 0.
import fs from 'node:fs'
import path from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// READER_CSS(실제 앱 CSS) · READER_SHOTS 를 주면 PC 1280 · 1440 에서 안내 줄을 찍고 잰다
const CSS = process.env.READER_CSS
const SHOTS = process.env.READER_SHOTS

type Out = { data: unknown; error: unknown } | 'throw'
const st = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  books: { data: null, error: null } as unknown,
  siblings: { data: null, error: null } as unknown,
  wordSets: { data: null, error: null } as unknown,
  // 글(article) 경로 — texts.source_url 마커 · library_articles · 글 단어장(maybeSingle) · shared_words
  source: { data: null, error: null } as unknown,
  article: { data: null, error: null } as unknown,
  articleSet: { data: null, error: null } as unknown,
  sharedWords: { data: [], error: null } as unknown,
  refresh: 0,
}))

const BASE = {
  id: 't1', user_id: 'u1', title: 'Chapter One', cefr_level: 'B1', status: 'in_progress', library_book_id: null, user_book_group_id: null,
  chapter_idx: null, chapter_title: null, content: 'Every reader encounters the same page differently.', paragraph_offsets: [0], sentence_offsets: [0], chapter_word_count: 7,
}
const LIB = { ...BASE, library_book_id: 'b1', chapter_idx: 1, chapter_title: 'Chapter One' }
const GROUP = { ...BASE, user_book_group_id: 'g1', chapter_idx: 1, chapter_title: 'Chapter One' }
const BOOK = { id: 'b1', title: 'Synthetic Book', author: 'A. Writer', cefr_level: 'B1', chapter_count: 2, librivox_audio: null, illustrations: null, audio_url: null }
const SIBS = [
  { id: 't1', chapter_idx: 1, chapter_title: 'Chapter One', status: 'in_progress', title: 'Synthetic Book', author: 'A. Writer' },
  { id: 't2', chapter_idx: 2, chapter_title: 'Chapter Two', status: 'not_started', title: 'Synthetic Book', author: 'A. Writer' },
]

vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('NEXT_NOT_FOUND') },
  useRouter: () => ({ refresh: () => { st.refresh++ }, push: () => {} }),
  usePathname: () => '/text/t1',
  useSearchParams: () => new URLSearchParams(),
}))

const settle = (o: Out) => (o === 'throw' ? Promise.reject(new Error('fetch failed')) : Promise.resolve(o))

function builder(table: string) {
  const b: Record<string, unknown> = {}
  let selected = ''
  for (const m of ['eq', 'in', 'order', 'limit', 'neq', 'is', 'not', 'gte', 'lte', 'filter', 'match']) b[m] = () => b
  b.select = (cols: string) => { selected = cols; return b }
  b.maybeSingle = async () => {
    if (table === 'v_text_content') return { data: st.row, error: null }
    if (table === 'library_books') return settle(st.books as Out)
    if (table === 'texts' && selected === 'source_url') return settle(st.source as Out)
    if (table === 'library_articles') return settle(st.article as Out)
    if (table === 'shared_word_sets') return settle(st.articleSet as Out)
    return { data: null, error: null }
  }
  b.single = b.maybeSingle
  b.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => {
    // 형제 챕터 목록(texts · chapter_idx 정렬) 만 상황별, 나머지 표는 빈 성공
    if (table === 'texts' && selected.includes('chapter_title')) return settle(st.siblings as Out).then(res, rej)
    // 챕터 단어장 목록(shared_word_sets) 도 상황별 — 「단어」 진입 조회 실패를 「단어장 없음」으로 접지 않는지 본다
    if (table === 'shared_word_sets') return settle(st.wordSets as Out).then(res, rej)
    if (table === 'shared_words') return settle(st.sharedWords as Out).then(res, rej)
    return Promise.resolve({ data: null, error: null }).then(res, rej)
  }
  return b
}

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ from: (t: string) => builder(t), rpc: async () => ({ data: null, error: null }), auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) } }) }))
vi.mock('@/lib/library/mark-progress', () => ({ markChapterStarted: async () => {} }))
vi.mock('@/lib/library/activate-chapter', () => ({ activateChapterLearning: async () => {} }))
vi.mock('@/lib/library/chapter-words-queries', () => ({ getChapterWords: async () => [] }))
vi.mock('@/lib/library/books/queries', () => ({ fetchBookWordSetSubscriptionStats: async () => null }))

import TextWorkspaceLayout from '../layout'
import { useTextContent } from '../text-content-context'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'

const knownU1: StoryAuthSource = { subscribe: () => () => {}, currentUserId: async () => 'u1', testOnlyKnownUserId: () => 'u1' }

/** provider 값을 화면에 드러내는 자식 — 챕터 목록 · 도서가 실제로 실렸는지 본다 */
function Probe() {
  const c = useTextContent()
  return <p data-child>{`chapters=${c?.chapters.length ?? -1} book=${c?.book?.title ?? 'none'} set=${c?.currentChapterWordSet?.id ?? 'none'}`}</p>
}

async function render() {
  const el = await TextWorkspaceLayout({ children: <Probe />, params: { id: 't1' } } as never)
  return renderToStaticMarkup(<StoryAuthSourceContext.Provider value={knownU1}>{el}</StoryAuthSourceContext.Provider>)
}

beforeEach(() => {
  st.refresh = 0
  st.books = { data: BOOK, error: null }
  st.siblings = { data: SIBS, error: null }
  st.wordSets = { data: [], error: null }
  st.source = { data: null, error: null }
  st.article = { data: null, error: null }
  st.articleSet = { data: null, error: null }
  st.sharedWords = { data: [], error: null }
})

const ARTICLE_ID = '0f1e2d3c-4b5a-4968-8778-695a4b3c2d1e'
const ARTICLE_MARKER = { data: { source_url: `article:${ARTICLE_ID}` }, error: null }
const ARTICLE_ROW = { data: { audio_url: 'https://cdn.example/voice.mp3', title: 'Synthetic Article', source_url: 'https://news.example/a' }, error: null }
const ARTICLE_SET = { data: { id: 'as1', title: 'Article Words' }, error: null }
const PG_ERR = { data: null, error: { message: 'permission denied for table library_articles', code: '42501' } }

describe('지문 layout — 글(article) 정보 읽기 실패는 「글 정보 없음」이 아니다', () => {
  it.each([
    ['source_url 마커 오류', () => { st.source = PG_ERR }],
    ['source_url 마커 거부(throw)', () => { st.source = 'throw' }],
    ['library_articles 오류', () => { st.source = ARTICLE_MARKER; st.article = PG_ERR }],
    ['글 단어장 오류', () => { st.source = ARTICLE_MARKER; st.article = ARTICLE_ROW; st.articleSet = PG_ERR }],
    ['shared_words 오류', () => { st.source = ARTICLE_MARKER; st.article = ARTICLE_ROW; st.articleSet = ARTICLE_SET; st.sharedWords = PG_ERR }],
    ['글 정보 묶음 거부(throw)', () => { st.source = ARTICLE_MARKER; st.article = 'throw' }],
  ])('독립 글 · %s → 본문 유지 + role=status 「글 정보」 안내 + 다시 열기 · 원문 비노출', async (_n, arrange) => {
    st.row = BASE
    arrange()
    const html = await render()
    expect(html).toContain('data-child="true"')
    expect(html).toMatch(/<p role="status"[^>]*data-testid="article-context-unavailable"/)
    expect(html).toContain('글 정보(보이스 · 단어장 · 출처)를 불러오지 못했어요')
    expect(html).not.toContain('도서 정보를 불러오지 못했어요')
    expect(html).not.toContain('permission denied')
    const a = /<a[^>]*data-testid="article-context-reopen"[^>]*>/.exec(html)?.[0] ?? ''
    expect(a).toContain('href=""')
    expect(a).toContain('min-h-[44px]')
    expect(st.refresh).toBe(0)
  })

  it('글 정보 성공 → 글 단어장이 실리고 안내 없음', async () => {
    st.row = BASE
    st.source = ARTICLE_MARKER
    st.article = ARTICLE_ROW
    st.articleSet = ARTICLE_SET
    const html = await render()
    expect(html).toContain('chapters=0 book=none set=as1')
    expect(html).not.toContain('context-unavailable')
  })

  it('마커 없는 직접 입력 글(확인된 null) → 안내 없음(기존 그대로)', async () => {
    st.row = BASE
    st.source = { data: { source_url: null }, error: null }
    const html = await render()
    expect(html).toContain('chapters=0 book=none set=none')
    expect(html).not.toContain('context-unavailable')
  })
})

const SETS = [
  { id: 's1', title: 'Chapter One Words', curation_query: { book_id: 'b1', chapter_idx: 1 } },
  { id: 's2', title: 'Chapter Two Words', curation_query: { book_id: 'b1', chapter_idx: 2 } },
]

describe('지문 layout — 챕터 단어장(shared_word_sets) 조회 실패는 「단어장 없음」이 아니다', () => {
  it.each([
    ['조회 오류', () => { st.wordSets = { data: null, error: { message: 'permission denied for table shared_word_sets' } } }],
    ['조회 거부(throw)', () => { st.wordSets = 'throw' }],
  ])('도서 챕터 · %s → 본문 · 챕터 목록 유지 + role=status 안내 + 오류 원문 비노출', async (_n, arrange) => {
    st.row = LIB
    arrange()
    const html = await render()
    expect(html).toContain('chapters=2 book=Synthetic Book set=none')
    expect(html).toMatch(/<p role="status"[^>]*data-testid="book-context-unavailable"/)
    expect(html).toContain('도서 정보를 불러오지 못했어요')
    expect(html).not.toContain('permission denied')
    expect(st.refresh).toBe(0)
  })

  it('성공 → 현재 장 단어장이 실리고 안내 없음', async () => {
    st.row = LIB
    st.wordSets = { data: SETS, error: null }
    const html = await render()
    expect(html).toContain('chapters=2 book=Synthetic Book set=s1')
    expect(html).not.toContain('book-context-unavailable')
  })

  it('확인된 빈 목록(단어장 없는 책) → 안내 없음 · set=none', async () => {
    st.row = LIB
    const html = await render()
    expect(html).toContain('set=none')
    expect(html).not.toContain('book-context-unavailable')
  })
})

const ERR = { data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' } }

describe('지문 layout — 도서 정보 읽기 실패는 독립 글이 아니다', () => {
  it.each([
    ['library_books 오류', () => { st.books = ERR }],
    ['형제 챕터 오류', () => { st.siblings = ERR }],
    ['조회 거부(throw)', () => { st.siblings = 'throw' }],
  ])('도서 챕터 · %s → 본문 유지 + role=status 안내 + 같은 주소 다시 열기', async (_n, arrange) => {
    st.row = LIB
    arrange()
    const html = await render()
    expect(html).toContain('data-child="true"') // 본문(children)은 그대로
    expect(html).toMatch(/<p role="status"[^>]*data-testid="book-context-unavailable"/)
    expect(html).toContain('도서 정보를 불러오지 못했어요')
    const a = /<a[^>]*data-testid="book-context-reopen"[^>]*>/.exec(html)?.[0] ?? ''
    expect(a).toContain('href=""')
    expect(a).toContain('min-h-[44px]')
    expect(a).toContain('focus-visible:ring-2')
    expect(html).toContain('다시 열기')
    expect(st.refresh).toBe(0) // 자동 재시도 없음
  })

  it('내 책 그룹 · 형제 챕터 오류 → 같은 안내', async () => {
    st.row = GROUP
    st.siblings = ERR
    const html = await render()
    expect(html).toContain('data-testid="book-context-unavailable"')
    expect(html).toContain('data-child="true"')
  })

  it('도서 챕터 · 성공 → 안내 없음, 챕터 목록 · 도서 실림(기존 그대로)', async () => {
    st.row = LIB
    const html = await render()
    expect(html).not.toContain('book-context-unavailable')
    expect(html).toContain('chapters=2 book=Synthetic Book')
  })

  it('진짜 독립 글(도서 없음) → 안내 없음', async () => {
    st.row = BASE
    const html = await render()
    expect(html).not.toContain('book-context-unavailable')
    expect(html).toContain('chapters=0 book=none')
  })

  it.skipIf(!CSS || !SHOTS)('PC 1280 · 1440 — 안내 줄(실제 앱 CSS): 보임 · 44px · Tab 초점 링 · 가로 넘침 0', async () => {
    st.row = LIB
    st.siblings = ERR
    const html = await render()
    const { chromium } = await import('@playwright/test')
    const browser = await chromium.launch()
    const out: unknown[] = []
    try {
      for (const width of [1280, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 700 } })
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(String(e)))
        await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fs.readFileSync(CSS!, 'utf8')}</style></head><body style="background:var(--bg)">${html}</body></html>`)
        await page.keyboard.press('Tab')
        const m = await page.evaluate(() => {
          const s = document.querySelector('[data-testid="book-context-unavailable"]') as HTMLElement
          const a = document.querySelector('[data-testid="book-context-reopen"]') as HTMLElement
          const r = s.getBoundingClientRect(), ar = a.getBoundingClientRect(), acs = getComputedStyle(a)
          return {
            statusVisible: r.width > 0 && r.height > 0, role: s.getAttribute('role'), text: s.innerText,
            linkHeight: ar.height, focusedIsLink: document.activeElement === a, focusVisible: a.matches(':focus-visible'),
            ring: acs.boxShadow, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          }
        })
        await page.screenshot({ path: path.join(SHOTS!, `pc-${width}-book-context-unavailable.png`) })
        out.push({ width, ...m, pageErrors: errors })
        expect(m.statusVisible).toBe(true)
        expect(m.linkHeight).toBeGreaterThanOrEqual(44)
        expect(m.focusedIsLink && m.focusVisible).toBe(true)
        expect(m.ring).not.toBe('none')
        expect(m.overflowX).toBeLessThanOrEqual(0)
        expect(errors).toEqual([])
        await page.close()
      }
    } finally {
      await browser.close()
      fs.writeFileSync(path.join(SHOTS!, 'pc-measure.json'), JSON.stringify(out, null, 2))
    }
  }, 120_000)
})
