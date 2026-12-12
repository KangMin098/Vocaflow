// apps/web/src/lib/reader/__tests__/japanese-fairy-tales.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { readerWebpEvidence } from './reader-delivery-evidence'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { illustrationProfile, typesetIllustrationPages } from '@/lib/library/illustration-production'
import { resolveReviewedBookIllustrations, reviewedBookIllustrationStatus, reviewedIllustratedChapterEdges } from '../reviewed-book-illustrations'
import { sliceIllustratedParagraphs } from '../illustrated-pages'
import book from '../books/japanese-fairy-tales.json'
import assets from '../__fixtures__/japanese-fairy-tales-assets.json'

const fixture = (chapter: number) => JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/japanese-fairy-tales-ch${chapter}.json`), 'utf8'))
const hash = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex')
const compact = (text: string) => text.replace(/\s/g, '')

describe('Japanese Fairy Tales registered source and reviewed body illustrations', () => {
  it('binds the 22 illustrated tales and leaves the registered frontmatter as prose', () => {
    expect(book.bookId).toBe('a050fbbd-8d81-41c9-8b3c-fdfa066b071d')
    expect(book.chapters.map(chapter => chapter.chapter)).toEqual(Array.from({ length: 22 }, (_, index) => index + 2))
    expect(book.productionCoverage).toMatchObject({ complete: true, acceptedCuts: 118, plannedStoryPages: 118, frontmatterPages: 1, sourceUnits: 23, completedStoryChapters: 22, totalStories: 22, sourceBodyChanged: false })
    expect(reviewedBookIllustrationStatus(book.bookId, 23)).toEqual({ status: 'in_progress', chapters: 22, total: 23, representative: false, edition: 'base' })
    expect(reviewedIllustratedChapterEdges(book.bookId)).toHaveLength(22)
    for (const chapter of [1, 7, 23]) expect(resolveReviewedBookIllustrations(book.bookId, chapter, 'Unillustrated original source.', '0'.repeat(64), [])).toEqual([])
    const frontmatter = fixture(1)
    expect(hash(frontmatter.content)).toBe(frontmatter.content_hash)
    expect(resolveReviewedBookIllustrations(book.bookId, 1, frontmatter.content, frontmatter.content_hash, buildParagraphsFromContent(frontmatter.content, frontmatter.paragraph_offsets))).toEqual([])
  })

  it.each(book.chapters)('chapter $chapter preserves all prose, sentence IDs and registered V7 boundaries', chapter => {
    const source = fixture(chapter.chapter)
    expect(hash(source.content)).toBe(chapter.sourceHash)
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    const pages = resolveReviewedBookIllustrations(book.bookId, chapter.chapter, source.content, source.content_hash, paragraphs)
    expect(pages).toHaveLength(chapter.pages.length)
    const typeset = typesetIllustrationPages(source, illustrationProfile(7, '동화·민담집', [], 'expanded'))
    expect(chapter.pages.map(page => [page.start, page.end])).toEqual(typeset.map(page => [page.start, page.end]))
    const shown = pages.flatMap(page => sliceIllustratedParagraphs(paragraphs, page)).flatMap(paragraph => paragraph.sentences)
    expect(compact(shown.map(sentence => sentence.parts.map(part => part.text).join('')).join(''))).toBe(compact(source.content))
    expect([...new Set(shown.map(sentence => sentence.id))]).toEqual(paragraphs.flatMap(paragraph => paragraph.sentences.map(sentence => sentence.id)))
    expect(resolveReviewedBookIllustrations(book.bookId, chapter.chapter, source.content, '0'.repeat(64), paragraphs)).toEqual([])
    expect(resolveReviewedBookIllustrations('not-the-registered-book', chapter.chapter, source.content, source.content_hash, paragraphs)).toEqual([])
    for (const page of chapter.pages) {
      expect(page.alt.length).toBeGreaterThan(20)
      expect(page.alt).not.toMatch(/^t\d{2}-p\d{2}$/)
      expect(source.content.slice(page.start, page.end)).toContain(page.clue)
    }
  })

  it('anchors the boat illustration to helping the turtle rather than the later reply', () => {
    const page = book.chapters.find(chapter => chapter.chapter === 4)!.pages[1]
    expect(page.clue).toBe('So the tortoise climbed into the boat, the fisherman helping him, and after an exchange of complimentary speeches the tortoise said:')
    expect(page.alt).toContain('거북의 등딱지를 받쳐')
  })

  it('preserves the reviewed first batch WebP hashes and display budgets', () => {
    expect(assets).toHaveLength(46)
    const firstBatch = new Set(book.chapters.filter(chapter => chapter.chapter <= 6).flatMap(chapter => chapter.pages.map(page => page.imageBase)))
    expect(firstBatch.size).toBe(23)
    expect(new Set(assets.map(asset => asset.imageBase))).toEqual(firstBatch)
    for (const asset of assets) {
      const evidence = readerWebpEvidence(asset.imageBase, asset.width)
      expect(evidence.bytes).toBe(asset.bytes)
      expect(evidence.sha256).toBe(asset.sha256)
      expect(evidence.bytes).toBeLessThanOrEqual(asset.width === 480 ? 52 * 1024 : 100 * 1024)
    }
  })
})
