// apps/web/src/lib/reader/__tests__/completed-cut-books.test.ts
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { readerWebpEvidence } from './reader-delivery-evidence'
import { createHash } from 'node:crypto'
import { expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { resolveReviewedBookIllustrations, reviewedBookIllustrationStatus, reviewedIllustratedChapterEdges } from '../reviewed-book-illustrations'
import { sliceIllustratedParagraphs, illustratedSceneNavigation } from '../illustrated-pages'
import { stripLeadingChapterMarker } from '../chapter-marker'
import northangerAbbey from '../books/northanger-abbey.json'
import anneOfAvonlea from '../books/anne-of-avonlea.json'
import farFromMaddingCrowd from '../books/far-from-the-madding-crowd.json'
import enchantedCastle from '../books/the-enchanted-castle-modern-fantasy.json'
import lilith from '../books/lilith-modern-fantasy.json'
import aosaVolume1 from '../books/aosa-volume-1.json'
import greenComet from '../books/green-comet.json'
import scp2264 from '../books/scp-2264.json'
import scp093 from '../books/scp-093.json'
import codeV2 from '../books/code-v2.json'

const books = [{ book: enchantedCastle, slug: 'the-enchanted-castle-modern-fantasy', total: 12, pending: 13, cuts: 45 }, { book: farFromMaddingCrowd, slug: 'far-from-the-madding-crowd', total: 57, pending: 58, cuts: 57 }, { book: anneOfAvonlea, slug: 'anne-of-avonlea', total: 30, pending: 11, cuts: 124 }, { book: northangerAbbey, slug: 'northanger-abbey', total: 31, pending: 32, cuts: 94 }, { book: lilith, slug: 'lilith-modern-fantasy', total: 47, pending: 48, cuts: 47 }]
for (const { book, slug, total, pending, cuts } of books) {
  it(`${slug} exposes partial chapter representatives without declaring the full book complete`, () => {
    expect(book.chapters.reduce((sum, chapter) => sum + chapter.pages.filter(page => page.imageBase !== null).length, 0)).toBe(cuts)
    expect(reviewedBookIllustrationStatus(book.bookId, total)).toMatchObject({ status: 'in_progress', representative: true, chapters: book.chapters.length, total })
    expect(reviewedIllustratedChapterEdges(book.bookId)).toHaveLength(book.chapters.length)
    expect(resolveReviewedBookIllustrations(book.bookId, pending, 'Unillustrated original chapter.', '0'.repeat(64), [])).toEqual([])
  })
  for (const chapter of book.chapters) it(`${slug} chapter ${chapter.chapter} preserves every narrative character and sentence ID`, () => {
    const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/${slug}-ch${chapter.chapter}.json`), 'utf8'))
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    expect(createHash('sha256').update(source.content).digest('hex')).toBe(chapter.sourceHash)
    const pages = resolveReviewedBookIllustrations(book.bookId, chapter.chapter, source.content, source.content_hash, paragraphs)
    expect(pages).toHaveLength(chapter.pages.length)
    const shown = pages.flatMap(page => sliceIllustratedParagraphs(paragraphs, page)).flatMap(p => p.sentences)
    expect(shown.map(s => s.parts.map(p => p.text).join('')).join('').replace(/\s/g, ''))
      .toBe(stripLeadingChapterMarker(source.content).text.replace(/\s/g, ''))
    expect([...new Set(shown.map(s => s.id))]).toEqual(paragraphs.flatMap(p => p.sentences.map(s => s.id)))
    expect(resolveReviewedBookIllustrations(book.bookId, chapter.chapter, source.content, '0'.repeat(64), paragraphs)).toEqual([])
    for (const definition of chapter.pages.filter(page => page.imageBase !== null)) {
      for (const size of [480, 720]) expect(readerWebpEvidence(definition.imageBase, size).bytes).toBeGreaterThan(0)
    }
  })
}

it('serves six AOSA Volume 1 chapter illustrations as partial coverage', () => {
  const illustratedChapters = aosaVolume1.chapters.map(chapter => chapter.chapter)
  expect(reviewedBookIllustrationStatus(aosaVolume1.bookId, 27)).toMatchObject({ status: 'in_progress', representative: true, chapters: 6, total: 27 })
  expect(reviewedIllustratedChapterEdges(aosaVolume1.bookId).map(edge => edge.chapterIdx)).toEqual(illustratedChapters)
  expect(resolveReviewedBookIllustrations(aosaVolume1.bookId, 1, 'Unillustrated introduction.', '0'.repeat(64), [])).toEqual([])
  for (const chapter of aosaVolume1.chapters) {
    expect(chapter.pages).toHaveLength(1)
    expect(chapter.pages[0].clue.length).toBeGreaterThan(0)
    for (const size of [480, 720]) expect(readerWebpEvidence(chapter.pages[0].imageBase, size).bytes).toBeGreaterThan(0)
  }
})

it.each([
  { book: greenComet, total: 47, illustratedChapters: 6, cuts: 6 },
  { book: scp2264, total: 6, illustratedChapters: 4, cuts: 5 },
  { book: scp093, total: 7, illustratedChapters: 7, cuts: 8 },
  { book: codeV2, total: 23, illustratedChapters: 6, cuts: 6 },
])('connects $book.title representative art to its published edition chapters', ({ book, total, illustratedChapters, cuts }) => {
  expect(reviewedBookIllustrationStatus(book.bookId, total)).toMatchObject({ status: 'in_progress', representative: true, chapters: illustratedChapters, total })
  const pages = book.chapters.flatMap(chapter => chapter.pages)
  expect(pages).toHaveLength(cuts)
  expect(reviewedIllustratedChapterEdges(book.bookId).map(edge => edge.chapterIdx)).toEqual(book.chapters.map(chapter => chapter.chapter))
  for (const page of pages) {
    expect(page.end).toBeGreaterThan(page.start)
    for (const size of [480, 720]) expect(readerWebpEvidence(page.imageBase, size).bytes).toBeGreaterThan(0)
  }
})

it('covers all57registered Madding Crowd chapters with representatives without claiming typeset completeness', () => {
  expect(farFromMaddingCrowd.chapters.map(chapter => chapter.chapter)).toEqual(Array.from({ length: 57 }, (_, index) => index + 1))
  expect(farFromMaddingCrowd.productionCoverage).toMatchObject({ complete: false, representativeChaptersComplete: true, acceptedCuts: 57, totalChapters: 57, sourceBodyChanged: false })
  expect(reviewedBookIllustrationStatus(farFromMaddingCrowd.bookId, 57)).toMatchObject({ status: 'in_progress', representative: true, chapters: 57, total: 57 })
})

it('accepts corrected Enchanted Castle representatives while preserving ready/C8 publication hold', () => {
  expect(enchantedCastle.productionCoverage).toMatchObject({ complete: false, representativeChaptersComplete: true, acceptedCuts: 45, totalChapters: 12, typesetPageCount: 113, heldChapters: [], catalogPublicationStatus: 'ready', publicationHoldPreserved: '20261112:book-refetch-mismatch' })
  expect(enchantedCastle.chapters.map(chapter => chapter.chapter)).toEqual(Array.from({ length: 12 }, (_, index) => index + 1))
  const corrections = [
    [5, 'Mabel in her blue cardigan'],
    [7, 'complete, well-dressed middle-aged man'],
    [8, 'Black-haired Mabel supports'],
    [10, 'dry garden path'],
  ] as const
  for (const [chapter, alt] of corrections) {
    const definition = enchantedCastle.chapters.find(value => value.chapter === chapter)!
    expect(definition.pages[0].alt).toContain(alt)
    for (const size of [480, 720]) {
      const bytes = readFileSync(resolve(`public${definition.pages[0].imageBase}-${size}.webp`))
      expect(bytes.length).toBeLessThanOrEqual((size === 480 ? 52 : 100) * 1024)
    }
  }
})

it('adds only accepted Avonlea cuts and leaves chapter11 and identity holds readable', () => {
  const held = ['ch10-p03', 'ch12-p04', 'ch13-p03', 'ch13-p04', 'ch15-p04', 'ch15-p05', 'ch18-p03', 'ch20-p03', 'ch21-p01', 'ch22-p03', 'ch24-p03', 'ch25-p05']
  expect(anneOfAvonlea.productionCoverage).toMatchObject({ complete: false, acceptedCuts: 124, plannedCuts: 158, sourceBodyChanged: false, heldCuts: held })
  expect(anneOfAvonlea.chapters.map(chapter => chapter.chapter)).not.toContain(11)
  for (const id of held) {
    expect(anneOfAvonlea.chapters.flatMap(chapter => chapter.pages).some(page => page.imageBase.endsWith('/' + id))).toBe(false)
    for (const size of [480, 720]) expect(existsSync(resolve(`public/reading-illustrations/anne-of-avonlea/${id}-${size}.webp`))).toBe(false)
  }
  const chapters = [10, 11, 12].map(chapterIdx => ({ textId: `avonlea-${chapterIdx}`, chapterIdx }))
  const edges = reviewedIllustratedChapterEdges(anneOfAvonlea.bookId)
  const page = { number: 1 } as Parameters<typeof illustratedSceneNavigation>[4][number]
  expect(illustratedSceneNavigation('avonlea-10', 10, chapters, edges, [page], 1).next).toBeUndefined()
  expect(illustratedSceneNavigation('avonlea-12', 12, chapters, edges, [page], 1).previous).toBeUndefined()
})

it('northanger-abbey retains all31chapters and excludes the inconsistent held cuts', () => {
  const held = ['ch08-catherine-whispers-to-isabella', 'ch17-catherine-abbey-invitation', 'ch20-catherine-and-henry-curricle-talk', 'ch29-catherine-reunited-with-parents', 'ch14-catherine-listens-to-picturesque-talk', 'ch16-catherine-defends-eleanor-to-isabella', 'ch18-catherine-protests-to-isabella', 'ch18-catherine-startled-by-captain', 'ch19-last-evening-with-thorpes']
  expect(northangerAbbey.productionCoverage).toMatchObject({ complete: false, acceptedCuts: 94, acceptedNativePages: 93, plannedPages: 139, heldCuts: held, sourceBodyChanged: false })
  expect(northangerAbbey.chapters.map(chapter => chapter.chapter)).toEqual(Array.from({ length: 31 }, (_, index) => index + 1))
  for (const id of held) {
    expect(northangerAbbey.chapters.flatMap(chapter => chapter.pages).some(page => page.imageBase.endsWith('/' + id))).toBe(false)
    for (const size of [480, 720]) expect(existsSync(resolve(`public/reading-illustrations/northanger-abbey/${id}-${size}.webp`))).toBe(false)
  }
  expect(northangerAbbey.chapters.find(chapter => chapter.chapter === 3)!.pages.some(page => page.alt.includes('Lower Rooms'))).toBe(true)
  expect(northangerAbbey.chapters.find(chapter => chapter.chapter === 27)!.pages.every(page => !page.alt.includes('Fullerton'))).toBe(true)
  expect(northangerAbbey.chapters.find(chapter => chapter.chapter === 15)!.pages.some(page => page.alt.includes('his parents’ consent'))).toBe(true)
})

it('accepts corrected lying Lilith43 while preserving literal prose and adjacent chapter navigation', () => {
  expect(lilith.productionCoverage).toMatchObject({ complete: false, representativeChaptersComplete: true, acceptedCuts: 47, totalChapters: 47, typesetPageCount: 163, heldChapters: [], sourceBodyChanged: false })
  expect(lilith.chapters.map(chapter => chapter.chapter)).toEqual(Array.from({ length: 47 }, (_, index) => index + 1))
  const source = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/lilith-modern-fantasy-ch43.json'), 'utf8'))
  expect(createHash('sha256').update(source.content).digest('hex')).toBe(source.content_hash)
  expect(source.content).toContain('I lay naked on a snowy peak.')
  const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
  const pages = resolveReviewedBookIllustrations(lilith.bookId, 43, source.content, source.content_hash, paragraphs)
  expect(pages).toHaveLength(1)
  expect(pages[0]!.alt).toContain('lies fully stretched out and motionless')
  expect(lilith.chapters.find(chapter => chapter.chapter === 43)!.pages[0]!.clue).toBe('had only to lie stretched out and still!')
  for (const [size, hash, budget] of [[480, '0ceb083e4971f2082c96f044c67f0be6c5d613e06adccf78626142044359e242', 52 * 1024], [720, '94a64592e6b2b2de78612b9a66d980642d508c459d2e89f573287242337b411a', 100 * 1024]] as const) {
    const evidence = readerWebpEvidence('/reading-illustrations/lilith-modern-fantasy/ch43-representative', size)
    expect(evidence.sha256).toBe(hash)
    expect(evidence.bytes).toBeLessThanOrEqual(budget)
  }
  const chapters = [42, 43, 44].map(chapterIdx => ({ textId: `fixture-${chapterIdx}`, chapterIdx }))
  const edges = reviewedIllustratedChapterEdges(lilith.bookId)
  const page = { number: 1 } as Parameters<typeof illustratedSceneNavigation>[4][number]
  expect(illustratedSceneNavigation('fixture-42', 42, chapters, edges, [page], 1).next).toEqual({ textId: 'fixture-43', number: 1 })
  expect(illustratedSceneNavigation('fixture-43', 43, chapters, edges, [page], 1)).toMatchObject({ previous: { textId: 'fixture-42', number: 1 }, next: { textId: 'fixture-44', number: 1 } })
  expect(illustratedSceneNavigation('fixture-44', 44, chapters, edges, [page], 1).previous).toEqual({ textId: 'fixture-43', number: 1 })
})
