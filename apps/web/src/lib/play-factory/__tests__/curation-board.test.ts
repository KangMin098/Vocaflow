// apps/web/src/lib/play-factory/__tests__/curation-board.test.ts
import { describe, expect, it } from 'vitest'

import type { PlayInventory } from '@/lib/play-video-sources/play-readiness'

import type { BookSourceCounts, PlayBookSourceId } from '../book-sources'
import { CURATION_STAGES, bookRow, buildCurationBoard, hubHref, type BoardBook, type CurationBoardInput } from '../curation-board'

const inventory: PlayInventory = {
  lessonsPublished: { blender: 4 },
  servedCandidates: ['blender:blender-caminandes-2', 'blender:blender-caminandes-3', 'blender:blender-daily-dweebs', 'blender:blender-wing-it'],
  storyweaver: { booksPublished: 20, booksReady: 26, booksV01: 0, catalogTotal: 19828, catalogEmergent: 2856, catalogLevel1: 5331, catalogImported: 50 },
  editionsByStatus: { in_review: 1 },
  bundlesByStatus: { approved: 1 },
}
const book = (id: string, over: Partial<BoardBook> = {}): BoardBook => ({ id, title: `Book ${id}`, status: 'published', vLevel: 2, ageBand: 'kids', ...over })
const empty: CurationBoardInput = { inventory, videoCandidates: [], lessons: [], books: [], editions: [], bundles: [] }

describe('bookRow', () => {
  it('asks for the age check before anything else', () => {
    expect(bookRow(book('a', { ageBand: null }), null, null)).toMatchObject({ stage: 'screen', href: '/admin/curriculum/age-band?asset=play' })
  })
  it('sends a V2+ book without an edition to the Play edition shelf with the book preselected', () => {
    const r = bookRow(book('a', { vLevel: 3 }), null, null)
    expect(r.stage).toBe('make')
    expect(r.next).toContain('V3')
    expect(r.href).toBe(hubHref('books', { book: 'a' }, 'play-workbench'))
  })
  it('sends a V0-1 book straight to the bundle editor', () => {
    expect(bookRow(book('a', { vLevel: 1 }), null, null)).toMatchObject({ stage: 'make', href: hubHref('books', { bundle: 'a' }, 'play-bundle') })
  })
  it('keeps excluded books out of the work and sends check books to a content check', () => {
    expect(bookRow(book('a', { verdict: 'exclude', why: '분류 Scary — 기본 제외' }), null, null)).toMatchObject({ stage: 'screen', next: 'Play 제외 — 분류 Scary — 기본 제외' })
    expect(bookRow(book('a', { verdict: 'check' }), null, null).stage).toBe('screen')
    expect(bookRow(book('a', { verdict: 'check' }), 'in_review', null).stage).toBe('review')
    const board = buildCurationBoard({ ...empty, books: [book('a', { verdict: 'exclude' }), book('b', { verdict: 'proceed' })] })
    expect(board.excludedBooks).toBe(1)
    expect(board.tasks.some(t => t.key === 'book:a')).toBe(false)
    expect(board.tasks.some(t => t.key === 'book:b')).toBe(true)
  })
  it('follows editions and bundles through review, publish and serving', () => {
    expect(bookRow(book('a'), 'in_review', null).stage).toBe('review')
    expect(bookRow(book('a'), 'approved', null)).toMatchObject({ stage: 'make', href: hubHref('books', { bundle: 'a' }, 'play-bundle') })
    expect(bookRow(book('a'), 'approved', 'in_review').stage).toBe('review')
    expect(bookRow(book('a', { status: 'ready' }), 'approved', 'approved')).toMatchObject({ stage: 'publish', href: '/admin/curation?view=library&selected=a' })
    expect(bookRow(book('a'), null, 'approved').stage).toBe('served')
  })
})

const zero: BookSourceCounts = { bank: 0, bankWithPages: 0, bankV01: 0, catalog: 0, catalogBlocked: 0 }
// 2026-12-13 개발 DB 실측 모양
const bookSources: Record<PlayBookSourceId, BookSourceCounts> = {
  storyweaver: { bank: 51, bankWithPages: 46, bankV01: 0, catalog: 19828, catalogBlocked: 288 },
  book_dash: { bank: 5, bankWithPages: 0, bankV01: 1, catalog: 214, catalogBlocked: 0 },
  african_storybook: { ...zero, catalog: 994, catalogBlocked: 73 },
  lets_read: { ...zero, catalog: 1287, catalogBlocked: 758 },
  gdl: { ...zero, catalog: 1313, catalogBlocked: 376 },
  bloom: zero,
  room_to_read: { ...zero, catalog: 192, catalogBlocked: 192 },
  gutenberg: { ...zero, catalog: null, catalogBlocked: null },
}

describe('picture-book sources beyond StoryWeaver', () => {
  it('turns books without page pictures into one source task instead of one task per book', () => {
    const blocker = 'Book Dash 입고기는 글만 저장 — 쪽 그림 입고 전엔 Play 판·그림 산책 불가'
    expect(bookRow(book('d', { blocker, sourceName: 'Book Dash' }), null, null)).toMatchObject({ stage: 'source', next: blocker, href: hubHref('books', {}, 'play-sources') })
    const board = buildCurationBoard({ ...empty, bookSources, books: [book('d1', { blocker }), book('d2', { blocker }), book('s', { sourceName: 'StoryWeaver (Pratham Books)' })] })
    expect(board.tasks.filter(t => t.key.startsWith('book:d'))).toHaveLength(0)
    expect(board.tasks.find(t => t.key === 'source:book_dash-pages')).toMatchObject({ stage: 'source', title: 'Book Dash 은행 5권 — 쪽 그림 없음' })
    expect(board.tasks.find(t => t.key === 'book:s')?.detail).toContain('StoryWeaver (Pratham Books)')
  })

  it('asks to order sources whose importer now keeps page pictures, and parks rights-held Room to Read', () => {
    const board = buildCurationBoard({ ...empty, bookSources })
    const why = (name: string) => board.parked.find(p => p.source.startsWith(name))?.why ?? ''
    // 2026-12-13 쪽 그림 입고기 — 카탈로그만 있던 원천은 보류가 아니라 주문 할 일
    for (const id of ['african_storybook', 'lets_read', 'gdl']) {
      expect(board.tasks.find(t => t.key === `source:${id}`)).toMatchObject({ stage: 'source', action: '그림책 주문' })
    }
    expect(board.parked.some(p => /African|Let|Global/.test(p.source))).toBe(false)
    expect(why('Room to Read')).toContain('권리 판정 보류')
    expect(board.parked.some(p => p.source === 'Bloom Library')).toBe(false)
    expect(board.tasks.some(t => t.key.startsWith('source:gutenberg'))).toBe(false)
  })

  it('makes no source tasks when the counts could not be read', () => {
    const board = buildCurationBoard({ ...empty, bookSources: null, inventory: null })
    expect(board.tasks.some(t => t.stage === 'source')).toBe(false)
  })
})

describe('buildCurationBoard', () => {
  it('puts StoryWeaver ordering first when no bank book is at Play level', () => {
    const board = buildCurationBoard(empty)
    expect(board.tasks[0]).toMatchObject({ stage: 'source', key: 'source:storyweaver-v01' })
    expect(board.tasks[0].detail).toContain('46권')
  })

  it('does not ask to order when the inventory is missing or a V0-1 book exists', () => {
    expect(buildCurationBoard({ ...empty, inventory: null }).tasks.some(t => t.stage === 'source')).toBe(false)
    expect(buildCurationBoard({ ...empty, inventory: { ...inventory, storyweaver: { ...inventory.storyweaver, booksV01: 3 } } }).tasks.some(t => t.stage === 'source')).toBe(false)
  })

  it('lists starters still to capture, skips served or captured ones and parks hold/exclude', () => {
    const board = buildCurationBoard(empty)
    const starterKeys = board.tasks.filter(t => t.kind === 'starter').map(t => t.key)
    expect(starterKeys).not.toContain('starter:blender:blender-wing-it')
    expect(starterKeys).toContain('starter:blender:blender-hero')
    expect(board.parked.some(p => p.source.includes('VOA') && p.decision === 'hold')).toBe(true)
    expect(board.parked.some(p => p.decision === 'exclude')).toBe(true)
    const captured = buildCurationBoard({ ...empty, videoCandidates: [{ id: 'c', sourceId: 'blender', externalId: 'blender-hero', title: 'Hero', status: 'held', approvalCurrent: false }] })
    expect(captured.tasks.some(t => t.key === 'starter:blender:blender-hero')).toBe(false)
  })

  it('walks video candidates and lessons through the stages', () => {
    const board = buildCurationBoard({
      ...empty,
      videoCandidates: [
        { id: 'c1', sourceId: 'nasa', externalId: 'n1', title: 'N1', status: 'candidate', approvalCurrent: false },
        { id: 'c2', sourceId: 'nasa', externalId: 'n2', title: 'N2', status: 'rights_ok', approvalCurrent: false },
        { id: 'c3', sourceId: 'nasa', externalId: 'n3', title: 'N3', status: 'approved', approvalCurrent: true },
        { id: 'c4', sourceId: 'nasa', externalId: 'n4', title: 'N4', status: 'approved', approvalCurrent: false },
        { id: 'c5', sourceId: 'nasa', externalId: 'n5', title: 'N5', status: 'approved', approvalCurrent: true },
        { id: 'c6', sourceId: 'nasa', externalId: 'n6', title: 'N6', status: 'approved', approvalCurrent: true },
      ],
      lessons: [
        { id: 'l5', candidateId: 'c5', title: 'L5', status: 'in_review' },
        { id: 'l6', candidateId: 'c6', title: 'L6', status: 'published' },
        { id: 'l6b', candidateId: 'c6', title: 'L6 old', status: 'withdrawn' },
      ],
    })
    const stageOf = (key: string) => board.tasks.find(t => t.key === key)?.stage
    expect(stageOf('video:c1')).toBe('screen')
    expect(stageOf('video:c2')).toBe('approve')
    expect(stageOf('video:c3')).toBe('make')
    expect(board.tasks.find(t => t.key === 'video:c4')?.action).toContain('다시 승인')
    expect(stageOf('video:c5')).toBeUndefined()
    expect(stageOf('lesson:l5')).toBe('review')
    expect(stageOf('video:c6')).toBeUndefined()
    expect(board.counts.served).toBe(1)
  })

  it('counts every task in its stage and keeps stage order', () => {
    const board = buildCurationBoard({ ...empty, books: [book('a'), book('b', { status: 'ready' }), book('c')], bundles: [{ id: 'x', bookId: 'b', status: 'approved' }, { id: 'y', bookId: 'c', status: 'approved' }] })
    const total = CURATION_STAGES.filter(s => s.id !== 'served').reduce((n, s) => n + board.counts[s.id], 0)
    expect(total).toBe(board.tasks.length)
    expect(board.counts.served).toBe(1)
    expect(board.counts.publish).toBe(1)
    const idx = board.tasks.map(t => CURATION_STAGES.findIndex(s => s.id === t.stage))
    expect([...idx].sort((p, q) => p - q)).toEqual(idx)
  })

  it('uses the most advanced revision when a book has several', () => {
    const board = buildCurationBoard({ ...empty, books: [book('a')], editions: [{ id: '1', bookId: 'a', status: 'rejected' }, { id: '2', bookId: 'a', status: 'in_review' }] })
    expect(board.books[0]).toMatchObject({ edition: 'in_review', stage: 'review' })
  })
})
