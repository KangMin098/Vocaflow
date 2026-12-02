// apps/web/src/lib/reader/illustrated-pages.ts
import type { TextParagraph } from '@/app/(main)/text/[id]/text-content-helpers'
import { locateReaderSentences } from './sentence-spans'
import scarletChapters from './scarlet/chapters.json'

export const SCARLET_BOOK_ID = 'b7706416-107f-4758-9402-f90603c7310c'
export const SCARLET_ILLUSTRATED_CHAPTER = 1
const SCARLET_SOURCE_HASH = 'a582bfdddbbcad9f906a28332edde1c9ee4a1fa6e4deecbae26b1150f4f585b0'

// Print page boundaries in the matching Vocaflow source. End offsets are exclusive.
const SCARLET_PAGES = [
  { number: 13, start: 222, end: 2109, alt: '페샤와르 병원 베란다에 앉은 왓슨이 햇볕을 쬐며 회복 중이다.', imagePosition: 'center 36%', clue: 'bask a little upon the verandah' },
  { number: 14, start: 2110, end: 5015, alt: '홀번 식당에서 왼쪽의 왓슨과 오른쪽의 스탬퍼드가 함께 지낼 동거인에 대해 이야기한다.', imagePosition: 'center', clue: 'looked rather strangely at me over his wineglass' },
  { number: 15, start: 5016, end: 7900, alt: '병원으로 가는 길에 왼쪽의 스탬퍼드가 오른쪽의 왓슨에게 셜록 홈스를 설명한다.', imagePosition: 'center 30%', clue: 'made our way to the hospital after leaving the Holborn' },
  { number: 16, start: 7902, end: 10818, alt: '병원 실험실에서 홈스가 시험관을 들고 왼쪽의 스탬퍼드와 오른쪽의 왓슨에게 달려온다.', imagePosition: 'center 33%', clue: 'running towards us with a test-tube in his hand' },
  { number: 17, start: 10819, end: 13688, alt: '홈스가 반창고와 화학약품 얼룩이 있는 손을 내보이자 왓슨이 관심 있게 바라본다.', imagePosition: 'center 50%', clue: 'He held out his hand as he spoke' },
  { number: 18, start: 13689, end: 15553, alt: '실험실에서 홈스와 왓슨이 함께 살 방을 보러 가기로 약속하며 악수하고 스탬퍼드가 지켜본다.', imagePosition: 'center 48%', clue: 'said I, shaking his hand' },
] as const

export const SCARLET_FIRST_ILLUSTRATED_PAGE = SCARLET_PAGES[0].number

export interface IllustratedPage {
  number: number
  alt: string
  imageBase: string | null
  imagePosition: string
  sceneFocus?: { x: number; y: number; radiusX: number; radiusY: number; positionY: number }
  clueSentenceId: number
  firstSentence: { id: number; offset: number }
  lastSentence: { id: number; offset: number }
}

export interface IllustratedPageDefinition {
  number: number
  start: number
  end: number
  alt: string
  imageBase: string | null
  textOnlyReason?: string
  imagePosition: string
  clue: string
}

// The 480/720 variants share a 2:3 canvas. Match the image's fit and positioning.
export function illustratedSceneFocusBox(page: IllustratedPage, width: number, height: number, fit: 'cover' | 'contain' = 'cover') {
  if (!page.sceneFocus || width <= 0 || height <= 0) return null
  const { x, y, radiusX, radiusY, positionY } = page.sceneFocus
  const scale = (fit === 'contain' ? Math.min : Math.max)(width / 480, height / 720)
  const imageWidth = 480 * scale
  const imageHeight = 720 * scale
  return {
    left: (width - imageWidth) / 2 + imageWidth * (x - radiusX),
    top: (height - imageHeight) * (fit === 'contain' ? 0.5 : positionY) + imageHeight * (y - radiusY),
    width: imageWidth * radiusX * 2,
    height: imageHeight * radiusY * 2,
  }
}

export interface IllustratedReaderOptions {
  fullscreen?: boolean
  sceneMotionOff?: boolean
}

export function illustratedPageHref(textId: string, number?: number, mode: 'read' | 'listen' = 'read', options: IllustratedReaderOptions = {}) {
  const query = new URLSearchParams({ mode })
  if (number !== undefined) query.set('illustration', String(number))
  if (options.fullscreen) query.set('readerFullscreen', '1')
  if (options.sceneMotionOff) query.set('sceneMotion', 'off')
  return `/text/${textId}?${query}`
}

export interface IllustratedChapterEdge {
  chapterIdx: number
  first: number
  last: number
}

export function scarletChapterEdges(): IllustratedChapterEdge[] {
  return [
    { chapterIdx: 1, first: SCARLET_PAGES[0].number, last: SCARLET_PAGES[SCARLET_PAGES.length - 1]!.number },
    ...scarletChapters.map(({ chapter, pages }) => ({ chapterIdx: chapter, first: pages[0]!.number, last: pages.at(-1)!.number })),
  ]
}

export interface IllustratedSceneTarget {
  textId: string
  number: number
}

export function illustratedSceneNavigation(
  textId: string,
  chapterIdx: number | null,
  booksChapters: readonly { textId: string; chapterIdx: number }[],
  edges: readonly IllustratedChapterEdge[],
  pages: readonly IllustratedPage[],
  number: number | undefined,
) {
  const position = pages.findIndex(page => page.number === number)
  const sortChapters = [...booksChapters].sort((left, right) => left.chapterIdx - right.chapterIdx)
  const chapterPosition = sortChapters.findIndex(chapter => chapter.chapterIdx === chapterIdx)
  const chapterTarget = (direction: -1 | 1): IllustratedSceneTarget | undefined => {
    const adjacent = chapterPosition >= 0 ? sortChapters[chapterPosition + direction] : undefined
    const edge = adjacent && edges.find(item => item.chapterIdx === adjacent.chapterIdx)
    return adjacent && edge ? { textId: adjacent.textId, number: direction === 1 ? edge.first : edge.last } : undefined
  }
  const pageTarget = (direction: -1 | 1) => {
    if (position < 0) return undefined
    const page = pages[position + direction]
    return page ? { textId, number: page.number } : chapterTarget(direction)
  }
  return { position: position + 1, previous: pageTarget(-1), next: pageTarget(1), nextChapter: chapterTarget(1) }
}

export function resolveScarletIllustratedPages(content: string, sourceHash: string, paragraphs: TextParagraph[]): IllustratedPage[] {
  const opening = sourceHash === SCARLET_SOURCE_HASH
  const chapter = scarletChapters.find((entry) => entry.sourceHash === sourceHash)
  if (!opening && !chapter) return []
  const definitions = opening
    ? SCARLET_PAGES.map((page) => ({ ...page, imageBase: `/reading-illustrations/scarlet/p${page.number}-v2` }))
    : chapter!.pages
  return resolveIllustratedPageDefinitions(content, definitions, paragraphs).map(page => opening && page.number === 16
    ? { ...page, sceneFocus: { x: 0.412, y: 0.335, radiusX: 0.075, radiusY: 0.06, positionY: 0.33 } }
    : page)
}

/** Bind reviewed ranges to unchanged live sentence IDs; never infer pages from a title. */
export function resolveIllustratedPageDefinitions(content: string, definitions: readonly IllustratedPageDefinition[], paragraphs: TextParagraph[], textOnlyPageNumbers: readonly number[] = []): IllustratedPage[] {
  const spans = locateReaderSentences(content, paragraphs)
  return definitions.flatMap(({ number, start, end, alt, imagePosition, clue, imageBase, textOnlyReason }) => {
    if (imageBase === null ? textOnlyReason !== 'held-scene' || !textOnlyPageNumbers.includes(number) : !imageBase || textOnlyReason !== undefined) return []
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= end || end > content.length || !clue.trim()) return []
    const first = spans.find((span) => span.start <= start && span.end > start)
    const last = spans.find((span) => span.start < end && span.end >= end)
    const clueMatches = spans.filter((span) => {
      if (span.end <= start || span.start >= end) return false
      return content.slice(Math.max(start, span.start), Math.min(end, span.end)).includes(clue)
    })
    if (!first || !last || clueMatches.length !== 1) return []
    const page: IllustratedPage = {
      number,
      alt,
      imageBase,
      imagePosition,
      clueSentenceId: clueMatches[0]!.id,
      firstSentence: { id: first.id, offset: start - first.start },
      lastSentence: { id: last.id, offset: end - last.start },
    }
    const visibleText = sliceIllustratedParagraphs(paragraphs, page)
      .flatMap((paragraph) => paragraph.sentences.map((sentence) => sentence.parts.map((part) => part.text).join('')))
      .join(' ')
    return visibleText.replace(/\s+/g, ' ') === content.slice(start, end).replace(/\s+/g, ' ') ? [page] : []
  })
}

export function sliceIllustratedParagraphs(paragraphs: TextParagraph[], page: IllustratedPage): TextParagraph[] {
  const { firstSentence, lastSentence } = page
  return paragraphs.flatMap((paragraph) => {
    const sentences = paragraph.sentences
      .filter(({ id }) => id >= firstSentence.id && id <= lastSentence.id)
      .map((sentence) => {
        if (sentence.id !== firstSentence.id && sentence.id !== lastSentence.id) return sentence
        const start = sentence.id === firstSentence.id ? firstSentence.offset : 0
        const end = sentence.id === lastSentence.id ? lastSentence.offset : Infinity
        let offset = 0
        const parts = sentence.parts.flatMap((part) => {
          const partStart = offset
          offset += part.text.length
          if (offset <= start || partStart >= end) return []
          if (partStart >= start && offset <= end) return [part]
          return [{ text: part.text.slice(Math.max(0, start - partStart), end - partStart) }]
        })
        return { ...sentence, parts }
      })
    return sentences.length || paragraph.chapterMarker ? [{ ...paragraph, sentences }] : []
  })
}
