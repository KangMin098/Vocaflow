// apps/web/src/lib/reader/__tests__/reviewed-book-illustrations.test.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { readerWebpEvidence } from './reader-delivery-evidence'
import { describe, expect, it } from 'vitest'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { resolveReviewedBookIllustrations, reviewedIllustratedChapterEdges, reviewedIllustrationStyles, reviewedBookIllustrationStatus } from '../reviewed-book-illustrations'
import { illustratedSceneNavigation, sliceIllustratedParagraphs, resolveIllustratedPageDefinitions } from '../illustrated-pages'
import cranford from '../books/cranford.json'
import twenty from '../books/twenty-years-after.json'
import blueCastle from '../books/the-blue-castle.json'
import pride from '../books/pride-and-prejudice.json'
import anne from '../books/anne-of-green-gables.json'
import callOfTheWild from '../books/the-call-of-the-wild.json'
import christmasCarol from '../books/a-christmas-carol.json'
import ozmaOfOz from '../books/ozma-of-oz.json'
import magicCity from '../books/the-magic-city.json'
import antimemeticsOriginalFirstCycleReviewed from '../books/antimemetics-original-first-cycle.json'
import dearBrutusReviewed from '../books/dear-brutus.json'
import hyacinthHalveyReviewed from '../books/hyacinth-halvey.json'
import playboyWesternWorldReviewed from '../books/playboy-western-world.json'
import scp1730Reviewed from '../books/scp-1730.json'
import spreadingTheNewsReviewed from '../books/spreading-the-news.json'
import sugarReviewed from '../books/sugar.json'
import suppressedDesiresReviewed from '../books/suppressed-desires.json'
import theProposalWestReviewed from '../books/the-proposal-west.json'
import theWoodBeyondTheWorldReviewed from '../books/the-wood-beyond-the-world.json'
import ticklessTimeReviewed from '../books/tickless-time.json'
import triflesReviewed from '../books/trifles.json'
import trollReviewed from '../books/troll.json'
import peterAndWendy from '../books/peter-and-wendy-film-2023.json'
import tomSawyer from '../books/the-adventures-of-tom-sawyer.json'
import tomSawyerFilm from '../books/the-adventures-of-tom-sawyer-film-2014.json'
import greatExpectations from '../books/great-expectations.json'
import huckleberryFinn from '../books/the-adventures-of-huckleberry-finn.json'
import odyssey from '../books/the-odyssey.json'
import treasureIsland from '../books/treasure-island.json'
import lostIllusions from '../books/lost-illusions-film-2021.json'
import threeMusketeers from '../books/the-three-musketeers-film-2023.json'
import timeMachine from '../books/the-time-machine.json'
import lesMiserables from '../books/les-miserables-film-2026.json'
import greatExpectationsFilm from '../books/great-expectations-film-2016.json'
import huckleberryFinnFilm from '../books/the-adventures-of-huckleberry-finn-film-2012.json'
import odysseyFilm from '../books/the-odyssey-film-2026.json'
import prideFilm from '../books/pride-and-prejudice-film-2019.json'
import twentyFilm from '../books/twenty-years-after-film-1989.json'

const normalized = (text: string) => text.replace(/\s+/g, ' ').trim()
const cases = [{ slug: 'antimemetics-original-first-cycle', book: antimemeticsOriginalFirstCycleReviewed }, { slug: 'dear-brutus', book: dearBrutusReviewed }, { slug: 'hyacinth-halvey', book: hyacinthHalveyReviewed }, { slug: 'playboy-western-world', book: playboyWesternWorldReviewed }, { slug: 'scp-1730', book: scp1730Reviewed }, { slug: 'spreading-the-news', book: spreadingTheNewsReviewed }, { slug: 'sugar', book: sugarReviewed }, { slug: 'suppressed-desires', book: suppressedDesiresReviewed }, { slug: 'the-proposal-west', book: theProposalWestReviewed }, { slug: 'the-wood-beyond-the-world', book: theWoodBeyondTheWorldReviewed }, { slug: 'tickless-time', book: ticklessTimeReviewed }, { slug: 'trifles', book: triflesReviewed }, { slug: 'troll', book: trollReviewed }, { slug: 'cranford', book: cranford }, { slug: 'twenty-years-after', book: twenty }, { slug: 'the-blue-castle', book: blueCastle }, { slug: 'pride-and-prejudice', book: pride }, { slug: 'anne-of-green-gables', book: anne }, { slug: 'the-call-of-the-wild', book: callOfTheWild }, { slug: 'a-christmas-carol', book: christmasCarol }, { slug: 'ozma-of-oz', book: ozmaOfOz }, { slug: 'peter-and-wendy-film-2023', book: peterAndWendy }, { slug: 'great-expectations', book: greatExpectations }, { slug: 'the-adventures-of-huckleberry-finn', book: huckleberryFinn }, { slug: 'the-odyssey', book: odyssey }, { slug: 'treasure-island', book: treasureIsland }, { slug: 'lost-illusions-film-2021', book: lostIllusions }, { slug: 'the-three-musketeers-film-2023', book: threeMusketeers }, { slug: 'the-time-machine', book: timeMachine }, { slug: 'les-miserables-film-2026', book: lesMiserables }]

// The restored 1894 edition has standalone captions from its original plates between reviewed ranges.
const legacyCaption = /\[Illustration(?:\s*:[^\[\]]*(?:\[[^\[\]]*\][^\[\]]*)*)?\]/gi

describe('reviewed illustration styles', () => {
  for (const [slug, film] of [['pride-and-prejudice', prideFilm], ['twenty-years-after', twentyFilm], ['great-expectations', greatExpectationsFilm], ['the-adventures-of-huckleberry-finn', huckleberryFinnFilm], ['the-odyssey', odysseyFilm]] as const) {
    for (const chapter of film.chapters) {
      it(`${slug} film chapter ${chapter.chapter}: resolves its exact source and both widths`, () => {
        const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/${slug}-ch${chapter.chapter}.json`), 'utf8'))
        expect(createHash('sha256').update(source.content, 'utf8').digest('hex')).toBe(chapter.sourceHash)
        const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
        const pages = resolveReviewedBookIllustrations(film.bookId, chapter.chapter, source.content, chapter.sourceHash, paragraphs, 'film')
        expect(pages.map(page => page.imageBase)).toEqual(chapter.pages.map(page => page.imageBase))
        const displayed = pages.flatMap(page => sliceIllustratedParagraphs(paragraphs, page)
          .flatMap(paragraph => paragraph.sentences.map(sentence => sentence.parts.map(part => part.text).join('')))).join(' ')
        expect(normalized(displayed)).toBe(normalized(chapter.pages.map(({ start, end }) => source.content.slice(start, end)).join(' ')))
        chapter.pages.forEach(({ end }, index) => {
          const nextStart = chapter.pages[index + 1]?.start ?? source.content.length
          expect(end).toBeLessThanOrEqual(nextStart)
          const gap = source.content.slice(end, nextStart)
          expect((slug === 'pride-and-prejudice' ? gap.replace(legacyCaption, '').trim().replace(/^[-–—]+$/, '') : gap.trim())).toBe('')
        })
        for (const page of pages.filter(page => page.imageBase !== null)) for (const width of [480, 720]) {
          expect(readerWebpEvidence(page.imageBase!, width).bytes).toBeGreaterThan(0)
        }
      })
    }
  }
  it('uses the accepted film plates for chapter 67 and keeps changed prose unillustrated', () => {
    const source = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/twenty-years-after-ch67.json'), 'utf8'))
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    expect(reviewedIllustratedChapterEdges(twenty.bookId, 'film')).toContainEqual(expect.objectContaining({ chapterIdx: 67 }))
    expect(reviewedIllustratedChapterEdges(twenty.bookId)).toContainEqual(expect.objectContaining({ chapterIdx: 67 }))
    const film = resolveReviewedBookIllustrations(twenty.bookId, 67, source.content, source.content_hash, paragraphs, 'film')
    expect(film.map(page => page.imageBase)).toEqual([1, 2, 3, 4].map(number => `/reading-illustrations/twenty-years-after-film-1989/ch67-p0${number}`))
    expect(resolveReviewedBookIllustrations(twenty.bookId, 67, source.content, '0'.repeat(64), paragraphs, 'film')).toEqual([])
    expect(paragraphs.length).toBeGreaterThan(0)
  })

  it('completes Odyssey film chapter 21 without losing its source or navigation', () => {
    const source = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/the-odyssey-ch21.json'), 'utf8'))
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    const definition = odysseyFilm.chapters.find(chapter => chapter.chapter === 21)!
    const pages = resolveReviewedBookIllustrations(odysseyFilm.bookId, 21, source.content, source.content_hash, paragraphs, 'film')
    expect(definition.basis).toBe('typeset')
    expect(pages.map(page => page.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(pages.every(page => Boolean(page.imageBase))).toBe(true)
    expect(pages[3].imageBase).toBe('/reading-illustrations/the-odyssey-film-2026/ch21-p04')
    const text = pages.flatMap(page => sliceIllustratedParagraphs(paragraphs, page))
      .flatMap(paragraph => paragraph.sentences.map(sentence => sentence.parts.map(part => part.text).join(''))).join(' ')
    expect(normalized(text)).toBe(normalized(source.content.slice(source.content.indexOf('\n\n') + 2)))
    const nav = illustratedSceneNavigation('current', 21, [{ textId: 'current', chapterIdx: 21 }], reviewedIllustratedChapterEdges(odysseyFilm.bookId, 'film'), pages, 4)
    expect(nav.previous).toEqual({ textId: 'current', number: 3 })
    expect(nav.next).toEqual({ textId: 'current', number: 5 })
  })

  it.each([
    ['great-expectations', greatExpectationsFilm, 1, 2],
    ['great-expectations', greatExpectationsFilm, 37, 5],
  ] as const)('keeps %s held prose, IDs and both navigation directions (case %#)', (slug, book, chapterIndex, heldNumber) => {
    const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/${slug}-ch${chapterIndex}.json`), 'utf8'))
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    const definition = book.chapters.find(chapter => chapter.chapter === chapterIndex)!
    const pages = resolveReviewedBookIllustrations(book.bookId, chapterIndex, source.content, source.content_hash, paragraphs, 'film')
    const held = pages.find(page => page.number === heldNumber)!
    expect(held.imageBase).toBeNull()
    expect(pages.filter(page => page.imageBase === null)).toHaveLength(1)
    expect(resolveIllustratedPageDefinitions(source.content, definition.pages, paragraphs).some(page => page.number === heldNumber)).toBe(false)
    const text = sliceIllustratedParagraphs(paragraphs, held).flatMap(paragraph => paragraph.sentences.map(sentence => {
      expect(paragraphs.flatMap(item => item.sentences).some(item => item.id === sentence.id)).toBe(true)
      return sentence.parts.map(part => part.text).join('')
    })).join(' ')
    const range = definition.pages.find(page => page.number === heldNumber)!
    expect(normalized(text)).toBe(normalized(source.content.slice(range.start, range.end)))
    const nav = (number: number) => illustratedSceneNavigation('current', chapterIndex, [{ textId: 'current', chapterIdx: chapterIndex }], reviewedIllustratedChapterEdges(book.bookId, 'film'), pages, number)
    expect(nav(heldNumber).previous).toEqual({ textId: 'current', number: heldNumber - 1 })
    expect(nav(heldNumber - 1).next).toEqual({ textId: 'current', number: heldNumber })
    if (heldNumber < pages.length) {
      expect(nav(heldNumber).next).toEqual({ textId: 'current', number: heldNumber + 1 })
      expect(nav(heldNumber + 1).previous).toEqual({ textId: 'current', number: heldNumber })
    }
    expect(reviewedBookIllustrationStatus(book.bookId, 59)?.status).toBe('in_progress')
  })

  it('preserves both original sections in Les Miserables stored chapter 130', () => {
    const chapter = lesMiserables.chapters.find(item => item.chapter === 130)!
    const source = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/les-miserables-film-2026-ch130.json'), 'utf8'))
    expect(chapter.pages).toHaveLength(2)
    expect(chapter.pages[0]!.end).toBeLessThanOrEqual(1192)
    expect(source.content.slice(chapter.pages[0]!.end, 1192).trim()).toBe('')
    expect(chapter.pages[1]!.start).toBe(1192)
    expect(source.content.slice(chapter.pages[1]!.end).trim()).toBe('')
  })

  it('connects independently accepted Les Miserables chapters without borrowing excluded art', () => {
    const accepted = Array.from({ length: 364 }, (_, index) => index + 1).filter(chapter => chapter !== 286)
    expect(lesMiserables.chapters.map(chapter => chapter.chapter)).toEqual(accepted)
    expect(lesMiserables.chapters.flatMap(chapter => chapter.pages)).toHaveLength(364)
    const additions = lesMiserables.chapters.filter(chapter => chapter.chapter >= 264)
    expect(additions).toHaveLength(100)
    expect(additions.every(chapter => chapter.basis === 'representative' && chapter.pages.length === 1)).toBe(true)
    for (const chapter of additions) {
      const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/les-miserables-film-2026-ch${chapter.chapter}.json`), 'utf8'))
      expect(chapter.pages[0]!.start).toBe(source.paragraph_offsets[1])
      expect(chapter.pages[0]!.end).toBe(source.content.length)
    }
    expect(reviewedBookIllustrationStatus(lesMiserables.bookId, 364)).toMatchObject({
      status: 'in_progress', representative: true, chapters: 363, total: 364,
    })
    const edges = reviewedIllustratedChapterEdges(lesMiserables.bookId)
    expect(edges.some(edge => edge.chapterIdx === 286)).toBe(false)
    for (const chapterIdx of [222, 263, 264, 282, 283, 284, 285, 287, 297, 364]) expect(edges.some(edge => edge.chapterIdx === chapterIdx)).toBe(true)
  })

  it('uses only the selected edition for the current chapter and next-scene edges', () => {
    const source = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/the-adventures-of-tom-sawyer-ch1.json'), 'utf8'))
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    const hash = createHash('sha256').update(source.content, 'utf8').digest('hex')
    const args = [tomSawyer.bookId, 1, source.content, hash, paragraphs] as const
    const base = resolveReviewedBookIllustrations(...args)
    const film = resolveReviewedBookIllustrations(...args, 'film')
    expect(base.map(page => page.imageBase)).toEqual(tomSawyer.chapters[0]!.pages.map(page => page.imageBase))
    expect(film.map(page => page.imageBase)).toEqual(tomSawyerFilm.chapters[0]!.pages.map(page => page.imageBase))
    expect(reviewedIllustrationStyles(tomSawyer.bookId)).toEqual([
      { style: 'base', chapters: 21, pages: 78 }, { style: 'film', chapters: 35, pages: 123 },
    ])
    expect(reviewedIllustratedChapterEdges(tomSawyer.bookId)).toHaveLength(21)
    expect(reviewedIllustratedChapterEdges(tomSawyer.bookId, 'film')).toHaveLength(35)
    expect(resolveReviewedBookIllustrations(tomSawyer.bookId, 1, source.content, '0'.repeat(64), paragraphs, 'film')).toEqual([])
    expect(reviewedIllustrationStyles(anne.bookId)).toBeNull()
  })
})

describe('reviewed illustrations bind only the accepted book, chapter and source version', () => {
  it('keeps Magic City reference-delivery gaps as text without claiming finished illustrations', () => {
    expect(magicCity.referenceDeliveryHolds).toEqual(['ch08-p08', 'ch08-p09', 'ch09-p01'])
    expect(magicCity.chapters.reduce((n, chapter) => n + chapter.pages.filter(page => page.imageBase !== null).length, 0)).toBe(98)
    expect(magicCity.chapters.reduce((n, chapter) => n + chapter.pages.filter(page => page.imageBase === null).length, 0)).toBe(3)
    expect(reviewedBookIllustrationStatus(magicCity.bookId, 12)?.status).toBe('in_progress')
    for (const [chapterIndex, heldNumbers] of [[8, [8, 9]], [9, [1]]] as const) {
      const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/the-magic-city-ch${chapterIndex}.json`), 'utf8'))
      const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
      const definition = magicCity.chapters.find(chapter => chapter.chapter === chapterIndex)!
      const pages = resolveReviewedBookIllustrations(magicCity.bookId, chapterIndex, source.content, source.content_hash, paragraphs)
      for (const number of heldNumbers) {
        expect(pages.find(page => page.number === number)?.imageBase).toBeNull()
        expect(resolveIllustratedPageDefinitions(source.content, definition.pages, paragraphs).some(page => page.number === number)).toBe(false)
      }
    }
  })
  for (const definition of magicCity.chapters) {
    it(`Magic City chapter ${definition.chapter}: preserves every source span and sentence identity`, () => {
      const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/the-magic-city-ch${definition.chapter}.json`), 'utf8'))
      expect(createHash('sha256').update(source.content).digest('hex')).toBe(definition.sourceHash)
      const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
      const pages = resolveReviewedBookIllustrations(magicCity.bookId, definition.chapter, source.content, definition.sourceHash, paragraphs)
      expect(pages).toHaveLength(definition.pages.length)
      const rendered = pages.map((page, index) => {
        const text = sliceIllustratedParagraphs(paragraphs, page).flatMap(paragraph => paragraph.sentences.map(sentence => {
        expect(paragraphs.flatMap(item => item.sentences).some(item => item.id === sentence.id)).toBe(true)
        return sentence.parts.map(part => part.text).join('')
        })).join(' ')
        const current = definition.pages[index]!
        expect(normalized(text)).toBe(normalized(source.content.slice(current.start, current.end)))
        const nextStart = definition.pages[index + 1]?.start ?? source.content.length
        expect(source.content.slice(current.end, nextStart).trim()).toBe('')
        return source.content.slice(current.start, nextStart)
      }).join('')
      expect(normalized(rendered)).toBe(normalized(source.content.slice(source.content.indexOf('\n\n') + 2)))
      pages.forEach((page, index) => {
        expect(source.content.slice(definition.pages[index]!.start, definition.pages[index]!.end)).toContain(definition.pages[index]!.clue)
        for (const width of page.imageBase === null ? [] : [480, 720]) expect(readerWebpEvidence(page.imageBase!, width).bytes).toBeGreaterThan(0)
      })
      expect(resolveReviewedBookIllustrations(magicCity.bookId, definition.chapter, source.content, '0'.repeat(64), paragraphs)).toEqual([])
      expect(resolveReviewedBookIllustrations('other-book', definition.chapter, source.content, definition.sourceHash, paragraphs)).toEqual([])
    })
  }
  it('continues from the last Call of the Wild page into the next illustrated chapter', () => {
    const edges = reviewedIllustratedChapterEdges(callOfTheWild.bookId)
    expect(edges.map(edge => edge.chapterIdx)).toEqual([1, 2, 3, 4, 5, 6, 7])
    for (const chapter of callOfTheWild.chapters.slice(0, -1)) {
      const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/the-call-of-the-wild-ch${chapter.chapter}.json`), 'utf8'))
      const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
      const pages = resolveReviewedBookIllustrations(callOfTheWild.bookId, chapter.chapter, source.content, chapter.sourceHash, paragraphs)
      const navigation = illustratedSceneNavigation(`text-${chapter.chapter}`, chapter.chapter,
        callOfTheWild.chapters.map(item => ({ textId: `text-${item.chapter}`, chapterIdx: item.chapter })),
        edges, pages, pages.at(-1)!.number)
      expect(navigation.next).toEqual({ textId: `text-${chapter.chapter + 1}`, number: 1 })
    }
  })
  for (const { slug, book } of cases) for (const definition of book.chapters) {
    it(`${slug} chapter ${definition.chapter}: preserves source and live sentence IDs with both image variants`, () => {
      const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/${slug}-ch${definition.chapter}.json`), 'utf8'))
      const hash = createHash('sha256').update(source.content, 'utf8').digest('hex')
      expect(hash).toBe(definition.sourceHash)
      const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
      const pages = resolveReviewedBookIllustrations(book.bookId, definition.chapter, source.content, hash, paragraphs)
      expect(pages).toHaveLength(definition.pages.length)
      const text = pages.map((page, index) => {
        expect(page.sceneFocus).toBeUndefined()
        expect(paragraphs.flatMap(p => p.sentences).some(sentence => sentence.id === page.clueSentenceId)).toBe(true)
        expect(source.content.slice(definition.pages[index]!.start, definition.pages[index]!.end)).toContain(definition.pages[index]!.clue)
        for (const width of page.imageBase === null ? [] : [480, 720]) {
          expect(readerWebpEvidence(page.imageBase!, width).bytes).toBeGreaterThan(1000)
        }
        return sliceIllustratedParagraphs(paragraphs, page).flatMap(p => p.sentences.map(s => s.parts.map(part => part.text).join(''))).join(' ')
      }).join(' ')
      const sourceText = definition.pages.map(({ start, end }) => source.content.slice(start, end)).join(' ')
      expect(normalized(text)).toBe(normalized(sourceText))
      definition.pages.forEach(({ end }, index) => {
        const nextStart = definition.pages[index + 1]?.start ?? source.content.length
        expect(end).toBeLessThanOrEqual(nextStart)
        const gap = source.content.slice(end, nextStart)
        const prose = slug === 'pride-and-prejudice' ? gap.replace(legacyCaption, '').trim().replace(/^[-–—]+$/, '') : gap.trim()
        expect(prose).toBe('')
      })
      expect(resolveReviewedBookIllustrations('different-book', definition.chapter, source.content, hash, paragraphs)).toEqual([])
      expect(resolveReviewedBookIllustrations(book.bookId, 999, source.content, hash, paragraphs)).toEqual([])
      expect(resolveReviewedBookIllustrations(book.bookId, definition.chapter, source.content, '0'.repeat(64), paragraphs)).toEqual([])
    })
  }
  it('Blue Castle opens on the narrative after its untitled source marker', () => {
    const source = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/the-blue-castle-ch1.json'), 'utf8'))
    expect(source.content.startsWith('CHAPTER 1. \u001ehttps://standardebooks.org/')).toBe(true)
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    const pages = resolveReviewedBookIllustrations(blueCastle.bookId, 1, source.content, blueCastle.chapters[0]!.sourceHash, paragraphs)
    const text = sliceIllustratedParagraphs(paragraphs, pages[0]!).flatMap(p => p.sentences.map(s => s.parts.map(part => part.text).join(''))).join(' ')
    expect(text.startsWith('If it had not rained on a certain May morning')).toBe(true)
    expect(text).not.toContain('https://standardebooks.org/')
  })
  it('Twenty Years After keeps the original TOC and offsets but displays only its reviewed narrative', () => {
    const source = JSON.parse(readFileSync(resolve('src/lib/reader/__fixtures__/illustrated-books/twenty-years-after-ch1.json'), 'utf8'))
    const definition = twenty.chapters[0]!
    expect(source.content.startsWith('Chapter I. The Shade of Cardinal Richelieu.')).toBe(true)
    expect(definition.displayRange).toEqual({ start: 4142, end: source.content.length })
    expect(definition.pages[0]!.start).toBe(4142)
    expect(source.content.slice(4142).startsWith('In a splendid chamber')).toBe(true)
  })
})

describe('Lost Illusions reviewed stored-source continuation', () => {
  const newlyConnected = [5, 17, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50]
  const sourceHeld = [[37, 1], [37, 3], [38, 3], [38, 5], [38, 6], [39, 7], [44, 5], [44, 6], [45, 1], [46, 1], [46, 3]]
  it('connects 125 reviewed paintings while preserving the unrepaired source distinction', () => {
    expect(lostIllusions.chapters).toHaveLength(50)
    const additions = lostIllusions.chapters.filter(chapter => newlyConnected.includes(chapter.chapter))
    expect(additions.reduce((count, chapter) => count + chapter.pages.filter(page => page.imageBase !== null).length, 0)).toBe(125)
    expect(additions.reduce((count, chapter) => count + chapter.pages.filter(page => page.imageBase === null).length, 0)).toBe(0)
    expect(lostIllusions.sourceCompleteness).toBe('stored-source-unrepaired')
    expect(lostIllusions.sourceRecovery.fullPageRepairApplied).toBe(false)
    expect(reviewedBookIllustrationStatus(lostIllusions.bookId, 50)?.status).toBe('in_progress')
  })
  it.each(newlyConnected)('stored segment %s preserves every paragraph, sentence ID and reading boundary', chapterIndex => {
    const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/lost-illusions-film-2021-ch${chapterIndex}.json`), 'utf8'))
    const definition = lostIllusions.chapters.find(chapter => chapter.chapter === chapterIndex)!
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    const pages = resolveReviewedBookIllustrations(lostIllusions.bookId, chapterIndex, source.content, source.content_hash, paragraphs)
    expect(pages).toHaveLength(definition.pages.length)
    expect(definition.pages[0]!.start).toBe(0)
    expect(source.content.slice(definition.pages.at(-1)!.end).trim()).toBe('')
    const allIds = new Set(paragraphs.flatMap(paragraph => paragraph.sentences.map(sentence => sentence.id)))
    const displayedIds = new Set<number>()
    const rendered = pages.map(page => sliceIllustratedParagraphs(paragraphs, page).flatMap(paragraph => paragraph.sentences.map(sentence => {
      expect(allIds.has(sentence.id)).toBe(true)
      displayedIds.add(sentence.id)
      return sentence.parts.map(part => part.text).join('')
    })).join(' ')).join(' ')
    expect(normalized(rendered)).toBe(normalized(source.content))
    expect([...displayedIds]).toEqual([...allIds])
    expect(resolveReviewedBookIllustrations(lostIllusions.bookId, chapterIndex, source.content, '0'.repeat(64), paragraphs)).toEqual([])
  })
  it.each(sourceHeld)('stored segment %s page %s binds its reviewed painting and retains next/previous including chapter edges', (chapterIndex, heldNumber) => {
    const source = JSON.parse(readFileSync(resolve(`src/lib/reader/__fixtures__/illustrated-books/lost-illusions-film-2021-ch${chapterIndex}.json`), 'utf8'))
    const definition = lostIllusions.chapters.find(chapter => chapter.chapter === chapterIndex)!
    const paragraphs = buildParagraphsFromContent(source.content, source.paragraph_offsets)
    const pages = resolveReviewedBookIllustrations(lostIllusions.bookId, chapterIndex, source.content, source.content_hash, paragraphs)
    const held = pages.find(page => page.number === heldNumber)!
    expect(held.imageBase).not.toBeNull()
    expect(resolveIllustratedPageDefinitions(source.content, definition.pages, paragraphs).some(page => page.number === heldNumber)).toBe(true)
    expect(sliceIllustratedParagraphs(paragraphs, held).flatMap(paragraph => paragraph.sentences)).not.toHaveLength(0)
    const chapters = lostIllusions.chapters.map(chapter => ({ textId: `segment-${chapter.chapter}`, chapterIdx: chapter.chapter }))
    const edges = reviewedIllustratedChapterEdges(lostIllusions.bookId)
    const nav = (number: number) => illustratedSceneNavigation(`segment-${chapterIndex}`, chapterIndex, chapters, edges, pages, number)
    const destination = { textId: `segment-${chapterIndex}`, number: heldNumber }
    if (heldNumber > 1) expect(nav(heldNumber - 1).next).toEqual(destination)
    else expect(nav(heldNumber).previous?.textId).toBe(`segment-${chapterIndex - 1}`)
    if (heldNumber < pages.length) {
      expect(nav(heldNumber).next).toEqual({ textId: `segment-${chapterIndex}`, number: heldNumber + 1 })
      expect(nav(heldNumber + 1).previous).toEqual(destination)
    } else expect(nav(heldNumber).next).toEqual({ textId: `segment-${chapterIndex + 1}`, number: 1 })
  })
  it.each([[5, 8], [17, 4], [17, 5]])('stored segment %s page %s illustrates only its source-verified subscene', (chapterIndex, pageNumber) => {
    const chapter = lostIllusions.chapters.find(item => item.chapter === chapterIndex)!
    const page = chapter.pages.find(item => item.number === pageNumber)!
    expect(page.imageBase).not.toBeNull()
    expect(page).toHaveProperty('sourceRecoveryRequired', true)
    expect(page).toHaveProperty('sceneEvidence.normalizedContiguousOfficialMatch', true)
    expect(chapter.basis).toBe('partial')
  })
})
