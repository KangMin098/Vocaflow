// apps/web/src/components/kids/guide/reader-modes.ts
import { splitSentences } from '@/lib/play-content/sentences'
import type { BookReadMode, GuideBook } from './guide-types'

export type ShelfFilter = 'listen' | 'echo' | 'marked'
export type ShelfMode = { start: number } | ShelfFilter | 'resume' | { query: string; page: number; mode?: 'listen' | 'echo' }

export function normalizeSearch(text: string) {
  return text.toLowerCase().replace(/[’‘]/g, "'")
}

/** 본문 검색은 읽기 화면의 문장 경계와 같은 단위로 한다. */
export function shelfMatch(book: GuideBook, term: string) {
  let page = -1, count = 0, example = ''
  for (const [index, scene] of book.pages.entries()) {
    for (const line of splitSentences(scene.text)) {
      if (!normalizeSearch(line).includes(term)) continue
      if (!count) { page = index; example = line }
      count++
    }
  }
  return count || normalizeSearch(book.title).includes(term) ? { page, count, example } : null
}

export function lastIncompletePage(pages: GuideBook['pages']) {
  return pages.reduce((last, p, index) =>
    (p.voice?.length ? p.voice.every(v => v.story || v.clear) : !!p.audio) ? last : index, -1)
}

/** 책장과 읽기 화면에 같은 섬·낭독 조건을 적용한다. */
export function readerModes(book: GuideBook, island: number) {
  const anyAudio = book.pages.some(page => page.audio || page.voice?.length)
  const clearShort = !!book.twoVoice && !!book.clearMissing
  return (mode: BookReadMode) => {
    if ((mode === 'listen' || mode === 'echo') && (book.narrationMissing || !anyAudio)) return false
    if (clearShort && (mode === 'echo' || ((mode === 'listen' || mode === 'together') && island <= 2))) return false
    return true
  }
}
