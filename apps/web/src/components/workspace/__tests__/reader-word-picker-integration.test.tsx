// apps/web/src/components/workspace/__tests__/reader-word-picker-integration.test.tsx
// T-0331 — 실제 Reader 페이지(text/[id]/page.tsx)를 대역(인증 · Supabase · 라우터)과 함께 렌더: 키보드 낱말 고르기가 실제 부모 배선 안에 있고,
// 렌더만으로 사전 조회 · 쓰기가 나가지 않으며, 사전 창은 누르기 전에는 없다. 실제 클릭 · 초점 · 범위 변경 · 닫힘 이유는
// 격리 하네스(output/claude-team/reader-keyboard-wordpicker/harness/check-http.mjs)가 같은 페이지를 실제 브라우저로 검증한다.
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ rpc: [] as string[], writes: [] as string[] }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams('mode=read'),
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
import { annotateSupport } from '@/app/(main)/text/[id]/text-content-helpers'
import { collectLookupSurfaces } from '../ReaderWordPicker'
import type { Word } from '@/types/library'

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
const render = (paragraphs: TextContentData['paragraphs']) =>
  renderToString(
    <ToastProvider>
      <TextContentProvider value={ctx(paragraphs)}>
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
