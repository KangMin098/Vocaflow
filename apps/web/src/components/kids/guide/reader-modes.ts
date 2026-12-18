// apps/web/src/components/kids/guide/reader-modes.ts
import type { BookReadMode, GuideBook } from './guide-types'

export type ShelfMode = 'listen' | 'echo' | 'resume' | 'marked'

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
