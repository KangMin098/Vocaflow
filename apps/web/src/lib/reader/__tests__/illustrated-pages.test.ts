// apps/web/src/lib/reader/__tests__/illustrated-pages.test.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readerWebpEvidence } from './reader-delivery-evidence'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import scarlet from '@/lib/reader/__fixtures__/scarlet-ch1.json'
import illustratedChapters from '@/lib/reader/scarlet/chapters.json'
import { illustratedPageHref, illustratedSceneFocusBox, illustratedSceneNavigation, resolveScarletIllustratedPages, scarletChapterEdges, sliceIllustratedParagraphs } from '../illustrated-pages'

const { content, paragraph_offsets: offsets } = scarlet
const hash = createHash('sha256').update(content).digest('hex')
const chapter = buildParagraphsFromContent(content, offsets)
const pages = resolveScarletIllustratedPages(content, hash, chapter)

describe('Illustrated reader pages for A Study in Scarlet', () => {
  it.each(illustratedChapters)('preserves all original text and live assets in reviewed chapter $chapter', (entry) => {
    const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/scarlet-ch${entry.chapter}.json`), 'utf8'))
    const sourceHash = createHash('sha256').update(source.content).digest('hex')
    expect(sourceHash).toBe(entry.sourceHash)
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    const resolved = resolveScarletIllustratedPages(source.content, sourceHash, paragraphs)
    expect(resolved).toHaveLength(entry.pages.length)
    const copies = resolved.map((page, i) => {
      const sentences = sliceIllustratedParagraphs(paragraphs, page).flatMap(p => p.sentences)
      expect(sentences.find(s => s.id === page.clueSentenceId)?.parts.map(p => p.text).join('')).toContain(entry.pages[i]!.clue)
      expect(page.sceneFocus).toBeUndefined()
      for (const [width, budget] of [[480, 52 * 1024], [720, 100 * 1024]]) {
        expect(readerWebpEvidence(page.imageBase!, width!).bytes).toBeLessThanOrEqual(budget!)
      }
      if (i > 0) expect(source.content.slice(entry.pages[i - 1]!.end, entry.pages[i]!.start)).toMatch(/^\s*$/)
      const copy = sentences.map(s => s.parts.map(p => p.text).join('')).join(' ')
      expect(copy.replace(/\s+/g, ' ')).toBe(source.content.slice(entry.pages[i]!.start, entry.pages[i]!.end).replace(/\s+/g, ' '))
      return copy
    })
    expect(copies.join(' ').replace(/\s+/g, ' ')).toBe(source.content.slice(entry.pages[0]!.start).replace(/\s+/g, ' '))
    expect(resolveScarletIllustratedPages(source.content, 'changed-source', paragraphs)).toEqual([])
  })
  it('offers a test-tube cue only on the matching Scarlet 16 artwork', () => {
    expect(pages.filter(page => page.sceneFocus).map(page => [page.number, page.imageBase])).toEqual([[16, '/reading-illustrations/scarlet/p16-v2']])
    expect(illustratedSceneFocusBox(pages[0]!, 576, 690)).toBeNull()
    expect(illustratedSceneFocusBox(pages[3]!, 0, 690)).toBeNull()
  })

  it.each([
    [320, 480, 131.84, 160.8], // uncropped mobile illustration
    [576, 690, 237.312, 232.02], // wide PC: vertical crop at 33%
    [187, 700, 52.4333333333, 234.5], // narrow fullscreen: horizontal crop
  ])('keeps the cue on the same source point at %s × %s', (width, height, x, y) => {
    const box = illustratedSceneFocusBox(pages[3]!, width, height)!
    expect(box.left + box.width / 2).toBeCloseTo(x)
    expect(box.top + box.height / 2).toBeCloseTo(y)
  })

  it.each([
    [576, 690, 247.52, 231.15], // full portrait with horizontal margins
    [187, 700, 77.044, 303.7175], // full portrait with vertical margins
  ])('places the fullscreen cue inside the uncropped image at %s × %s', (width, height, x, y) => {
    const box = illustratedSceneFocusBox(pages[3]!, width, height, 'contain')!
    expect(box.left + box.width / 2).toBeCloseTo(x)
    expect(box.top + box.height / 2).toBeCloseTo(y)
  })

  it('covers the entire first chapter across six print pages with the original sentence IDs', () => {
    expect(pages.map((page) => page.number)).toEqual([13, 14, 15, 16, 17, 18])
    const sourceSpans = [[222, 2109], [2110, 5015], [5016, 7900], [7902, 10818], [10819, 13688], [13689, 15553]] as const
    const pageText = pages.map((page, index) => {
      const pageParagraphs = sliceIllustratedParagraphs(chapter, page)
      expect(pageParagraphs[0]?.chapterMarker?.sourceHref).toBe(chapter[0]?.chapterMarker?.sourceHref)
      const sentences = pageParagraphs.flatMap((paragraph) => paragraph.sentences)
      expect(sentences[0]?.id).toBe(page.firstSentence.id)
      expect(sentences.at(-1)?.id).toBe(page.lastSentence.id)
      expect(sentences.every(({ id }) => chapter.some((paragraph) => paragraph.sentences.some((sentence) => sentence.id === id)))).toBe(true)
      const copy = sentences.map((sentence) => sentence.parts.map((part) => part.text).join('')).join(' ')
      expect(copy.replace(/\s+/g, ' ')).toBe(content.slice(...sourceSpans[index]!).replace(/\s+/g, ' '))
      return copy
    })
    expect(pageText[0]).toMatch(/^In the year 1878/)
    expect(pageText.map((copy) => copy.match(/[\p{L}\p{N}]+(?:['’‑-][\p{L}\p{N}]+)*/gu)?.length)).toEqual([342, 524, 527, 521, 514, 337])
    sourceSpans.slice(1).forEach(([start], index) => {
      expect(content.slice(sourceSpans[index]![1], start)).toMatch(/^\s*$/)
    })
    expect(pageText.join(' ').replace(/\s+/g, ' ')).toBe(content.slice(222).replace(/\s+/g, ' '))
  })

  it('resolves each scene clue to a sentence visible on that page', () => {
    const clues = ['bask a little upon the verandah', 'looked rather strangely at me over his wineglass', 'made our way to the hospital after leaving the Holborn', 'running towards us with a test-tube in his hand', 'He held out his hand as he spoke', 'said I, shaking his hand']
    pages.forEach((page, index) => {
      const clue = sliceIllustratedParagraphs(chapter, page).flatMap((paragraph) => paragraph.sentences).find(({ id }) => id === page.clueSentenceId)
      expect(clue?.parts.map((part) => part.text).join('')).toContain(clues[index])
    })
  })

  it('keeps intact word parts when a page starts in the middle of a sentence', () => {
    const page = pages[1]!
    const before = { text: 'I was ' }
    const wordPart = { text: 'dispatched' }
    const source = [{ id: 1, sentences: [{ id: page.firstSentence.id, parts: [before, wordPart] }] }]
    const first = sliceIllustratedParagraphs(source, page)[0]?.sentences[0]?.parts
    expect(first).toEqual([wordPart])
    expect(first?.[0]).toBe(wordPart)
    expect(source[0]?.sentences[0]?.parts).toEqual([before, wordPart])
  })

  it('falls back to ordinary reading when the source version or reading offsets do not match', () => {
    expect(resolveScarletIllustratedPages(content, 'other source', chapter)).toEqual([])
    expect(resolveScarletIllustratedPages(content, hash, [])).toEqual([])
  })

  it('can deep-link to the same print page in reading and listening', () => {
    expect(illustratedPageHref('chapter-one', 14)).toBe('/text/chapter-one?mode=read&illustration=14')
    expect(illustratedPageHref('chapter-one', 15, 'listen')).toBe('/text/chapter-one?mode=listen&illustration=15')
    expect(illustratedPageHref('chapter-one')).toBe('/text/chapter-one?mode=read')
    expect(illustratedPageHref('chapter-two', 1, 'listen', { fullscreen: true, sceneMotionOff: true }))
      .toBe('/text/chapter-two?mode=listen&illustration=1&readerFullscreen=1&sceneMotion=off')
  })

  it('moves between the correct scene edges even when the next or previous chapter uses different page numbering', () => {
    const chapters = [{ chapterIdx: 2, textId: 'two' }, { chapterIdx: 1, textId: 'one' }]
    const edges = scarletChapterEdges()
    expect(illustratedSceneNavigation('one', 1, chapters, edges, pages, 13)).toMatchObject({ position: 1, previous: undefined, next: { textId: 'one', number: 14 } })
    expect(illustratedSceneNavigation('one', 1, chapters, edges, pages, 18).next).toEqual({ textId: 'two', number: 1 })
    const second = [{ ...pages[0]!, number: 1 }, { ...pages[1]!, number: 2 }]
    expect(illustratedSceneNavigation('two', 2, chapters, edges, second, 1).previous).toEqual({ textId: 'one', number: 18 })
    expect(illustratedSceneNavigation('two', 2, chapters, edges, second, 2).next).toBeUndefined()
    expect(illustratedSceneNavigation('one', 1, chapters, edges.slice(0, 1), pages, 18).next).toBeUndefined()
  })
})
