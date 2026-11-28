// apps/web/src/components/workspace/__tests__/reader-word-picker-integration.test.tsx
// T-0331 — 실제 Reader 페이지(text/[id]/page.tsx)를 대역(인증 · Supabase · 라우터)과 함께 렌더: 키보드 낱말 고르기가 실제 부모 배선 안에 있고,
// 렌더만으로 사전 조회 · 쓰기가 나가지 않으며, 사전 창은 누르기 전에는 없다. 실제 클릭 · 초점 · 범위 변경 · 닫힘 이유는
// 격리 하네스(output/claude-team/reader-keyboard-wordpicker/harness/check-http.mjs)가 같은 페이지를 실제 브라우저로 검증한다.
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const { db, location, screen } = vi.hoisted(() => ({
  db: { rpc: [] as string[], writes: [] as string[] },
  location: { query: 'mode=read' },
  screen: { fullscreen: false },
}))
vi.mock('@/hooks/useReaderFullscreen', () => ({
  useReaderFullscreen: () => ({ isFullscreen: screen.fullscreen, isViewportFullscreen: screen.fullscreen, exitFullscreen: vi.fn(), toggleFullscreen: vi.fn() }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(location.query),
  usePathname: () => '/text/T1',
}))
vi.mock('@/lib/supabase/client', () => {
  const chain: unknown = new Proxy(function () {}, {
    get: (_t, p) => (p === 'then' ? (r: (v: unknown) => void) => r({ data: null, error: null }) : ['insert', 'update', 'upsert', 'delete'].includes(String(p)) ? () => (db.writes.push(String(p)), chain) : () => chain),
  })
  return {
    createClient: () => ({
      auth: { getUser: async () => ({ data: { user: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
      from: () => chain,
      rpc: (fn: string) => (db.rpc.push(fn), chain),
    }),
  }
})

import WorkspacePage from '@/app/(main)/text/[id]/page'
import { TextContentProvider, type TextContentData } from '@/app/(main)/text/[id]/text-content-context'
import { ToastProvider } from '@/components/ui/Toast'
import { annotateSupport, buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import scarlet from '@/lib/reader/__fixtures__/scarlet-ch1.json'
import scarletTwo from '@/lib/reader/__fixtures__/scarlet-ch2.json'
import { resolveScarletIllustratedPages, SCARLET_BOOK_ID } from '@/lib/reader/illustrated-pages'
import { collectLookupSurfaces } from '../ReaderWordPicker'
import type { Word } from '@/types/library'
import { TREASURE_SEA_MOTION, type IllustrationMotionSpec } from '@/lib/reader/scene-motion'

const tracked = { id: 'w1', text: 'lantern', meaning: '', pronunciation: '', pos: 'noun', status: 'new', exampleSentence: '' } as Word
const ctx = (paragraphs: TextContentData['paragraphs']): TextContentData => ({
  textId: 'T1',
  ownerId: null,
  libraryBookId: null,
  chapterIdx: null,
  chapters: [],
  book: null,
  currentChapterStatus: 'not_started',
  bookWordSetStats: null,
  currentChapterWordSet: null,
  allChapterWordSets: [],
  chapterAudio: null,
  illustrations: null,
  text: { id: 'T1', title: 'Harness', wordCount: 10, totalPages: 1 },
  paragraphs,
  evidenceAnchor: null,
})
const render = (paragraphs: TextContentData['paragraphs'], overrides: Partial<TextContentData> = {}) =>
  renderToString(
    <ToastProvider>
      <TextContentProvider value={{ ...ctx(paragraphs), ...overrides }}>
        <WorkspacePage params={{ id: 'T1' }} />
      </TextContentProvider>
    </ToastProvider>,
  )

describe('Reader 페이지 — 키보드 낱말 고르기 배선', () => {
  it('실제 부모가 onWordLookup 을 넘기므로 고르기 단추가 있고, 목록은 평범한 낱말(지원 · 학습 대상 제외)', () => {
    const para = [{ id: 0, sentences: [{ id: 0, parts: [{ text: 'Monsieur Gatsby met the keeper. The ' }, { text: 'lantern', word: tracked }, { text: ' glowed.' }] }] }]
    const html = render(para)
    expect(html.match(/data-reader-word-picker/g)).toHaveLength(1)
    // 접힌 첫 화면 — select 는 펼친 뒤에만 그린다(R2). 목록 정책은 페이지와 같은 annotateSupport 결과로 본다
    expect(html).not.toContain('<select')
    expect(collectLookupSurfaces(annotateSupport(para))).toEqual(['met', 'the', 'keeper', 'The', 'glowed'])
    // 사전 창은 누르기 전에는 없다 · 렌더만으로 조회 · 쓰기 0
    expect(html).not.toContain('data-word-lookup')
    expect(db.rpc).not.toContain('lookup_word_meaning')
    expect(db.writes).toEqual([])
  })
  it('학습 대상만 있는 글이면 빈 고르기 단추를 그리지 않는다', () => {
    expect(render([{ id: 0, sentences: [{ id: 0, parts: [{ text: 'lantern', word: tracked }] }] }])).not.toContain('data-reader-word-picker')
  })
})

describe('Reader workspace — illustrated pages', () => {
  it('keeps chapter two scene navigation on its own text instead of returning to chapter one', () => {
    const paragraphs = buildParagraphsFromContent(scarletTwo.content, scarletTwo.paragraph_offsets)
    const illustratedPages = resolveScarletIllustratedPages(scarletTwo.content, scarletTwo.content_hash, paragraphs)
    try {
      location.query = 'mode=read&illustration=1'
      const html = render(paragraphs, { textId: 'T2', libraryBookId: SCARLET_BOOK_ID, chapterIdx: 2, illustratedPages,
        chapters: [{ textId: 'T1', chapterIdx: 1, chapterTitle: 'Opening', status: 'not_started' }, { textId: 'T2', chapterIdx: 2, chapterTitle: 'Deduction', status: 'not_started' }] })
      expect(html).toContain('/text/T2?mode=read&amp;illustration=2')
      expect(html).toContain('ch2-s1-v1-720.webp')
      expect(html).not.toContain('/text/T1?mode=read&amp;illustration=2')
      expect(html).not.toContain('data-illustration-motion')
      expect(db.writes).toEqual([])
    } finally { location.query = 'mode=read' }
  })
  it('ordinary illustrated books consume reviewed motion metadata through the same renderer', () => {
    const html = render([{ id: 0, sentences: [{ id: 88, parts: [{ text: 'The waves moved across the sea.' }] }] }], {
      illustrations: [{ idx: 0, url: '/reader-fixture/sea.webp', alt: 'Sea illustration', motion: TREASURE_SEA_MOTION }],
    })
    expect(html).toContain('data-illustration-motion="treasure-sea"')
    expect(html).toContain('aria-label="물결 보기"')
    expect(html).toContain('Sea illustration 확대')
    expect(html).toContain('data-motion-playing="false"')
    expect(db.writes).toEqual([])
  })

  it('invalid motion metadata preserves the static image and zoom without an animation control', () => {
    const html = render([{ id: 0, sentences: [{ id: 88, parts: [{ text: 'The sea was still.' }] }] }], {
      illustrations: [{ idx: 0, url: '/images/catalog-artwork/treasure-island-20261111.webp', alt: 'Static illustration', motion: { id: 'broken' } as IllustrationMotionSpec }],
    })
    expect(html).not.toContain('data-illustration-motion')
    expect(html).toContain('Static illustration 확대')
    expect(db.writes).toEqual([])
  })
  it('keeps the motion comparison identical and limits the observation button to Scarlet 16', () => {
    const paragraphs = buildParagraphsFromContent(scarlet.content, scarlet.paragraph_offsets)
    const illustratedPages = resolveScarletIllustratedPages(scarlet.content, scarlet.content_hash, paragraphs)
    try {
      for (const page of illustratedPages) {
        location.query = `mode=read&illustration=${page.number}`
        const normal = render(paragraphs, { libraryBookId: SCARLET_BOOK_ID, chapterIdx: 1, illustratedPages })
        expect(normal.includes('실험실 보기')).toBe(page.number === 16)
        expect(normal).not.toContain('홈스는 뭘 찾았을까?')
        expect(normal).not.toContain('data-scene-source')
        expect(normal).not.toContain('data-scene-quote')
        expect(normal).not.toContain('data-scene-cue') // never animate or reveal on entry
        location.query += '&sceneMotion=off'
        const staticVersion = render(paragraphs, { libraryBookId: SCARLET_BOOK_ID, chapterIdx: 1, illustratedPages })
        expect(staticVersion.replaceAll('&amp;sceneMotion=off', '')).toBe(normal)
      }
    } finally { location.query = 'mode=read' }
  })

  it('keeps the book and bottom controls in a focus screen with a compact header', () => {
    const paragraphs = buildParagraphsFromContent(scarlet.content, scarlet.paragraph_offsets)
    const illustratedPages = resolveScarletIllustratedPages(scarlet.content, scarlet.content_hash, paragraphs)
    screen.fullscreen = true
    location.query = 'mode=read&illustration=13'
    try {
      const html = render(paragraphs, { libraryBookId: SCARLET_BOOK_ID, chapterIdx: 1, illustratedPages,
        chapters: Array.from({ length: 14 }, (_, i) => ({ textId: `CH${i + 1}`, chapterIdx: i + 1, chapterTitle: null, status: 'not_started' })),
      })
      expect(html).toContain('data-reader-focus-header')
      expect(html).toContain('data-reader-text-scroll')
      expect(html).toContain('object-contain')
      expect(html).not.toContain('object-cover')
      expect(html).toContain('aria-label="전체 화면 종료"')
      expect(html).toContain('aria-label="타이포 설정"')
      expect(html).toContain('aria-label="오디오 플레이어"')
      expect(html.indexOf('aria-label="장과 장면 이동"')).toBeGreaterThan(html.indexOf('aria-label="오디오 플레이어"'))
      expect(html).not.toContain('13쪽')
      expect(html).not.toContain('오늘도 좋은 페이스예요')
      expect(html).not.toContain('aria-label="북마크 추가"')
      expect(html).toContain('aria-label="장 선택"')
      expect(html).toContain('<option value="CH14">14장</option>')
    } finally {
      screen.fullscreen = false
      location.query = 'mode=read'
    }
  })

  it('renders the selected page and keeps its listening and dictionary controls', () => {
    const paragraphs = buildParagraphsFromContent(scarlet.content, scarlet.paragraph_offsets)
    const illustratedPages = resolveScarletIllustratedPages(scarlet.content, scarlet.content_hash, paragraphs)
    location.query = 'mode=listen&illustration=15'
    try {
      const html = render(paragraphs, { libraryBookId: SCARLET_BOOK_ID, chapterIdx: 1, illustratedPages })
      expect(html).toContain('aria-label="삽화 본문"')
      expect(html).toContain('/reading-illustrations/scarlet/p15-v2-720.webp')
      expect(html).toContain('mode=listen&amp;illustration=14')
      expect(html).toContain('mode=listen&amp;illustration=16')
      expect(html).not.toContain('그림 속 장면을 원문에서 찾기')
      expect(html).toContain('aria-label="전체 화면"')
      expect(html).toContain('aria-label="오디오 플레이어"')
      expect(html).toContain('data-reader-word-picker')
      expect(html).toContain('class="sr-only focus-within:not-sr-only"')
      expect(html.indexOf('data-reader-word-picker')).toBeLessThan(html.indexOf('reading-prose'))
      expect(html).toContain(`aria-label="문장 ${illustratedPages[2]!.firstSentence.id + 1} 듣기"`)
      expect(html).not.toContain('aria-label="문장 1 듣기"')
    } finally {
      location.query = 'mode=read'
    }
  })

  it('opens the static first scene by default and ignores the retired animation flag', () => {
    const paragraphs = buildParagraphsFromContent(scarlet.content, scarlet.paragraph_offsets)
    const illustratedPages = resolveScarletIllustratedPages(scarlet.content, scarlet.content_hash, paragraphs)
    const html = render(paragraphs, Object.assign({ libraryBookId: SCARLET_BOOK_ID, chapterIdx: 1, illustratedPages }, { lineArt: true }))
    expect(html).toContain('/reading-illustrations/scarlet/p13-v2-720.webp')
    expect(html).toContain('data-illustration="13"')
    expect(html).not.toContain('data-lineart')
    expect(html).not.toContain('라인아트')
  })

  it('links chapter 10 to the reader’s own chapter 1', () => {
    const html = render([], {
      libraryBookId: SCARLET_BOOK_ID,
      chapterIdx: 10,
      chapters: [{ textId: 'OWN-CHAPTER-ONE', chapterIdx: 1, chapterTitle: 'Mr. Sherlock Holmes', status: 'not_started' }],
    })
    expect(html).toContain('/text/OWN-CHAPTER-ONE?mode=read&amp;illustration=13')
    expect(html).toContain('1장 삽화 보기')
  })
})
