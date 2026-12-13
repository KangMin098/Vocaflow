// apps/web/src/app/admin/play/__tests__/book-workbench.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

import { PlayBookWorkbench } from '../PlayBookWorkbench'
import type { WorkbenchBook, WorkbenchBookDetail } from '@/lib/play-factory/book-workbench-server'

const review = (verdict: 'proceed' | 'check' | 'exclude', reasons: string[] = ['권리·출판사·내용 신호 이상 없음'], blocker: string | null = null) =>
  ({ verdict, reasons, plan: 'picture_walk' as const, planLabel: '그림 산책(그림만)', riskWords: [], learningPages: [], communityBook: verdict === 'exclude', blocker })
const book = (id: string, verdict: 'proceed' | 'check' | 'exclude'): WorkbenchBook =>
  ({ id, title: `Book ${id}`, source: 'storyweaver', sourceName: 'StoryWeaver (Pratham Books)', status: 'published', vLevel: 2, ageBand: 'kids', swLevel: '2', emergent: false, publisher: 'Pratham Books', pageCount: 2, review: review(verdict), edition: null, bundle: null })
const detail: WorkbenchBookDetail = {
  id: 'b1', title: 'Book b1', sourceName: 'StoryWeaver (Pratham Books)', status: 'published', license: 'CC BY 4.0', ageBand: 'kids', review: review('proceed'),
  fits: [{ unit: 'animals', knownRatio: 0.5, unitHits: ['dog'], recommend: 'picture_walk' }, { unit: 'colors', knownRatio: 0.5, unitHits: [], recommend: 'picture_walk' }],
  unit: 'animals', kind: 'picture_walk',
  pages: [
    { illustration: 0, image: '/a.webp', text: 'The dog runs.', candidates: ['dog', 'run'], learning: false },
    { illustration: 1, image: '/b.webp', text: 'Things to do', candidates: [], learning: true },
  ],
  draft: { schema: 'vocaflow/play-edition@1', kind: 'picture_walk', book_id: 'b1', target_unit: 'animals', title: 'Book b1', pages: [{ illustration: 0, text: 'Where is the dog?', point: ['dog'] }] },
}

const fetchMock = vi.fn()
const ok = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body })
let host: HTMLDivElement, root: Root
beforeEach(() => { vi.clearAllMocks(); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); vi.stubGlobal('fetch', fetchMock) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })
async function mount(initialBookId: string | null = null) {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => { root.render(<PlayBookWorkbench initialBookId={initialBookId} />) })
}
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click() }) }
const byText = (sel: string, text: string) => [...host.querySelectorAll(sel)].find(e => e.textContent?.includes(text))

describe('PlayBookWorkbench', () => {
  it('lists books by verdict and hides excluded books by default', async () => {
    fetchMock.mockResolvedValueOnce(ok({ books: [book('b1', 'proceed'), book('b2', 'check'), book('b3', 'exclude')] }))
    await mount()
    expect(host.querySelectorAll('[data-book-verdict]')).toHaveLength(2)
    expect(host.textContent).toContain('진행 1 · 확인 1 · 제외 1')
    await click(byText('button', 'Play 제외')!)
    expect([...host.querySelectorAll('[data-book-verdict]')].map(e => e.getAttribute('data-book-verdict'))).toEqual(['exclude'])
  })

  it('opens a book with the draft filled in per page, adds a candidate word and sends the built edition to the range check', async () => {
    fetchMock.mockResolvedValueOnce(ok({ books: [book('b1', 'proceed')] })).mockResolvedValueOnce(ok({ book: detail }))
    await mount('b1')
    expect(fetchMock.mock.calls[1][0]).toContain('workbench_book=b1')
    const pages = host.querySelectorAll('[data-page]')
    expect(pages).toHaveLength(2)
    expect(pages[1].textContent).toContain('책 속 학습 쪽')
    expect((pages[0].querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBe(true)
    await click(byText('button', '+ run')!)
    fetchMock.mockResolvedValueOnce(ok({ check: { passed: true, issues: [], outOfScope: [], wordCount: 4 } }))
    await click(byText('button', '범위 검사')!)
    const body = JSON.parse(fetchMock.mock.calls[2][1].body)
    expect(body).toMatchObject({ action: 'check_edition', artifact: { book_id: 'b1', target_unit: 'animals', kind: 'picture_walk', pages: [{ illustration: 0, text: 'Where is the dog?', point: ['dog', 'run'] }] } })
    expect(host.querySelector('[data-edition-check]')?.getAttribute('data-edition-check')).toBe('pass')
  })

  it('does not offer editing for an excluded book', async () => {
    fetchMock.mockResolvedValueOnce(ok({ books: [book('b3', 'exclude')] })).mockResolvedValueOnce(ok({ book: { ...detail, id: 'b3', review: review('exclude', ['분류 Scary — 기본 제외']) } }))
    await mount('b3')
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Play 제외 판정 책')
    expect(host.querySelectorAll('[data-page]')).toHaveLength(0)
  })

  it('marks a book whose source stored no page pictures and does not open page editing (Book Dash 2026-12-13)', async () => {
    const blocker = 'Book Dash 입고기는 글만 저장 — 쪽 그림 입고 전엔 Play 판·그림 산책 불가'
    const dash: WorkbenchBook = { ...book('d1', 'proceed'), source: 'book_dash', sourceName: 'Book Dash', pageCount: 0, review: review('proceed', [blocker], blocker) }
    fetchMock.mockResolvedValueOnce(ok({ books: [dash] })).mockResolvedValueOnce(ok({ book: { ...detail, id: 'd1', sourceName: 'Book Dash', pages: [], review: review('proceed', [blocker], blocker) } }))
    await mount('d1')
    expect(host.querySelector('[data-book-blocked]')?.textContent).toContain('쪽 그림 없음')
    expect(host.textContent).toContain('Book Dash')
    expect(host.querySelector('[data-detail-blocked]')?.textContent).toContain('글만 저장')
    expect(byText('button', '범위 검사')).toBeUndefined()
  })
})
