// apps/web/src/lib/reader/illustrated-pages.ts
import type { TextParagraph } from '@/app/(main)/text/[id]/text-content-helpers'
import { locateReaderSentences } from '@/lib/lineart/resolve'

export const SCARLET_BOOK_ID = 'b7706416-107f-4758-9402-f90603c7310c'
export const SCARLET_ILLUSTRATED_CHAPTER = 1
const SCARLET_SOURCE_HASH = 'a582bfdddbbcad9f906a28332edde1c9ee4a1fa6e4deecbae26b1150f4f585b0'

// Print page boundaries in the matching Vocaflow source. End offsets are exclusive.
const SCARLET_PAGES = [
  { number: 14, start: 2110, end: 5015, alt: '호텔 식당에서 왼쪽의 왓슨과 오른쪽의 스탬퍼드가 함께 지낼 동거인에 대해 이야기한다.', imagePosition: 'center' },
  { number: 15, start: 5016, end: 7900, alt: '병원으로 가는 길에 왼쪽의 스탬퍼드가 오른쪽의 왓슨에게 셜록 홈스를 설명한다.', imagePosition: 'center 30%' },
] as const

export interface IllustratedPage {
  number: number
  alt: string
  imageBase: string
  imagePosition: string
  firstSentence: { id: number; offset: number }
  lastSentence: { id: number; offset: number }
}

export function illustratedPageHref(textId: string, number?: number, mode: 'read' | 'listen' = 'read') {
  return `/text/${textId}?mode=${mode}${number === undefined ? '' : `&illustration=${number}`}`
}

export function resolveScarletIllustratedPages(content: string, sourceHash: string, paragraphs: TextParagraph[]): IllustratedPage[] {
  if (sourceHash !== SCARLET_SOURCE_HASH) return []
  const spans = locateReaderSentences(content, paragraphs)
  return SCARLET_PAGES.flatMap(({ number, start, end, alt, imagePosition }) => {
    const first = spans.find((span) => span.start <= start && span.end > start)
    const last = spans.find((span) => span.start < end && span.end >= end)
    if (!first || !last) return []
    const page: IllustratedPage = {
      number,
      alt,
      imageBase: `/reading-illustrations/scarlet/p${number}-v2`,
      imagePosition,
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
