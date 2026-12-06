// apps/web/src/lib/reader/reviewed-book-illustrations.ts
import 'server-only'
import type { TextParagraph } from '@/app/(main)/text/[id]/text-content-helpers'
import { resolveIllustratedPageDefinitions, resolveScarletIllustratedPages, scarletChapterEdges, SCARLET_BOOK_ID, type IllustratedChapterEdge, type IllustratedPageDefinition } from './illustrated-pages'
import japaneseFairyTales from './books/japanese-fairy-tales.json'
import cranford from './books/cranford.json'
import twentyYearsAfter from './books/twenty-years-after.json'
import blueCastle from './books/the-blue-castle.json'
import prideAndPrejudice from './books/pride-and-prejudice.json'
import senseAndSensibility from './books/sense-and-sensibility.json'
import anneOfGreenGables from './books/anne-of-green-gables.json'
import callOfTheWild from './books/the-call-of-the-wild.json'
import christmasCarol from './books/a-christmas-carol.json'
import ozmaOfOz from './books/ozma-of-oz.json'
import magicCity from './books/the-magic-city.json'
import northangerAbbey from './books/northanger-abbey.json'
import anneOfAvonlea from './books/anne-of-avonlea.json'
import farFromMaddingCrowd from './books/far-from-the-madding-crowd.json'
import enchantedCastle from './books/the-enchanted-castle-modern-fantasy.json'
import lilithModernFantasy from './books/lilith-modern-fantasy.json'
import antimemeticsOriginalFirstCycleReviewed from './books/antimemetics-original-first-cycle.json'
import dearBrutusReviewed from './books/dear-brutus.json'
import hyacinthHalveyReviewed from './books/hyacinth-halvey.json'
import playboyWesternWorldReviewed from './books/playboy-western-world.json'
import scp1730Reviewed from './books/scp-1730.json'
import scp173NewReviewed from './books/scp-173.json'
import scp049Reviewed from './books/scp-049.json'
import procrastinatiReviewed from './books/scp-j.json'
import scp096Reviewed from './books/scp-096.json'
import scp055Reviewed from './books/scp-055.json'
import spreadingTheNewsReviewed from './books/spreading-the-news.json'
import sugarReviewed from './books/sugar.json'
import suppressedDesiresReviewed from './books/suppressed-desires.json'
import theProposalWestReviewed from './books/the-proposal-west.json'
import theWoodBeyondTheWorldReviewed from './books/the-wood-beyond-the-world.json'
import ticklessTimeReviewed from './books/tickless-time.json'
import triflesReviewed from './books/trifles.json'
import trollReviewed from './books/troll.json'
import peterAndWendy from './books/peter-and-wendy-film-2023.json'
import tomSawyer from './books/the-adventures-of-tom-sawyer.json'
import tomSawyerFilm from './books/the-adventures-of-tom-sawyer-film-2014.json'
import greatExpectations from './books/great-expectations.json'
import huckleberryFinn from './books/the-adventures-of-huckleberry-finn.json'
import odyssey from './books/the-odyssey.json'
import treasureIsland from './books/treasure-island.json'
import lostIllusions from './books/lost-illusions-film-2021.json'
import threeMusketeers from './books/the-three-musketeers-film-2023.json'
import timeMachine from './books/the-time-machine.json'
import lesMiserables from './books/les-miserables-film-2026.json'
import greatExpectationsFilm from './books/great-expectations-film-2016.json'
import huckleberryFinnFilm from './books/the-adventures-of-huckleberry-finn-film-2012.json'
import odysseyFilm from './books/the-odyssey-film-2026.json'
import prideAndPrejudiceFilm from './books/pride-and-prejudice-film-2019.json'
import twentyYearsAfterFilm from './books/twenty-years-after-film-1989.json'
import type { IllustrationStyle } from './illustration-preference'
import { illustrationAssetBase } from './illustration-storage'
import { summarizeBookIllustrations, type IllustrationChapterEvidence } from '@/lib/library/book-illustration-status'

interface ReviewedBook {
  bookId: string
  chapters: readonly { chapter: number; sourceHash: string; basis?: string; textOnlyPageNumbers?: readonly number[]; pages: readonly IllustratedPageDefinition[] }[]
}

// Server-only metadata: clients receive only the current chapter's resolved pages.
const books: readonly ReviewedBook[] = [japaneseFairyTales, cranford, twentyYearsAfter, blueCastle, prideAndPrejudice, senseAndSensibility, anneOfGreenGables, callOfTheWild, christmasCarol, ozmaOfOz, magicCity, northangerAbbey, anneOfAvonlea, farFromMaddingCrowd, enchantedCastle, lilithModernFantasy, antimemeticsOriginalFirstCycleReviewed, dearBrutusReviewed, hyacinthHalveyReviewed, playboyWesternWorldReviewed, scp1730Reviewed, scp173NewReviewed, scp049Reviewed, procrastinatiReviewed, scp096Reviewed, scp055Reviewed, spreadingTheNewsReviewed, sugarReviewed, suppressedDesiresReviewed, theProposalWestReviewed, theWoodBeyondTheWorldReviewed, ticklessTimeReviewed, triflesReviewed, trollReviewed, peterAndWendy, tomSawyer, greatExpectations, huckleberryFinn, odyssey, treasureIsland, lostIllusions, threeMusketeers, timeMachine, lesMiserables]
const filmBooks: readonly ReviewedBook[] = [tomSawyerFilm, prideAndPrejudiceFilm, twentyYearsAfterFilm, greatExpectationsFilm, huckleberryFinnFilm, odysseyFilm]

function findBook(bookId: string, style: IllustrationStyle) {
  const base = books.find(book => book.bookId === bookId)
  return style === 'film' ? filmBooks.find(book => book.bookId === bookId) ?? base : base
}

export interface BookShowcaseImage {
  bookId: string
  src: string
  position: string
}

/** A completed edition must cover every chapter; partial editions are never combined. */
export function reviewedBookIllustrationStatus(bookId: string, chapterCount: number | null) {
  const editions: { style: IllustrationStyle; chapters: readonly IllustrationChapterEvidence[] }[] = [
    ...books.filter(book => book.bookId === bookId).map(book => ({ style: 'base' as const, chapters: book.chapters })),
    ...filmBooks.filter(book => book.bookId === bookId).map(book => ({ style: 'film' as const, chapters: book.chapters })),
  ]
  if (bookId === SCARLET_BOOK_ID) editions.push({ style: 'base', chapters: scarletChapterEdges().map(edge => ({ chapter: edge.chapterIdx, basis: 'typeset', pages: [edge] })) })
  return summarizeBookIllustrations(editions, chapterCount)
}

/** Lightweight discovery artwork from published book IDs; chapter text and hashes stay on the server. */
export function reviewedBookShowcase(bookIds: readonly string[], metadataByBook?: ReadonlyMap<string, unknown>): BookShowcaseImage[] {
  const published = new Set(bookIds)
  return books.filter(book => published.has(book.bookId)).slice(0, 12).flatMap(book =>
    book.chapters.slice(0, 2).flatMap(chapter => chapter.pages.filter(page => page.imageBase !== null).slice(0, 1).map(page => ({
      bookId: book.bookId,
      src: `${illustrationAssetBase(page.imageBase, metadataByBook?.get(book.bookId))}-720.webp`,
      position: page.imagePosition,
    }))),
  )
}

export function reviewedIllustrationStyles(bookId: string) {
  const base = findBook(bookId, 'base')
  const film = filmBooks.find(book => book.bookId === bookId)
  if (!base || !film) return null
  return (['base', 'film'] as const).map(style => {
    const book = style === 'base' ? base : film
    return { style, chapters: book.chapters.length, pages: book.chapters.reduce((sum, chapter) => sum + chapter.pages.filter(page => page.imageBase !== null).length, 0) }
  })
}

export function reviewedIllustratedChapterEdges(bookId: string, style: IllustrationStyle = 'base'): IllustratedChapterEdge[] {
  if (bookId === SCARLET_BOOK_ID) return scarletChapterEdges()
  const book = findBook(bookId, style)
  return book?.chapters.flatMap(({ chapter, pages }) => {
    const first = pages[0], last = pages.at(-1)
    return first && last ? [{ chapterIdx: chapter, first: first.number, last: last.number }] : []
  }) ?? []
}

export function resolveReviewedBookIllustrations(bookId: string, chapterIndex: number, content: string, sourceHash: string, paragraphs: TextParagraph[], style: IllustrationStyle = 'base', metadata?: unknown) {
  const chapter = findBook(bookId, style)?.chapters.find(item => item.chapter === chapterIndex && item.sourceHash === sourceHash)
  const pages = bookId === SCARLET_BOOK_ID
    ? resolveScarletIllustratedPages(content, sourceHash, paragraphs)
    : chapter
      ? resolveIllustratedPageDefinitions(content, chapter.pages, paragraphs, chapter.textOnlyPageNumbers)
      : []
  return pages.map(page => ({ ...page, imageBase: illustrationAssetBase(page.imageBase, metadata) }))
}
