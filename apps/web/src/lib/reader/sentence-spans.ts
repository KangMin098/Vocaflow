// apps/web/src/lib/reader/sentence-spans.ts
export type ReaderSpan = { id: number; start: number; end: number; text: string }
type ReaderParagraph = { sentences: Array<{ id: number; parts: Array<{ text: string }> }> }

/** Locate the reader's unchanged sentence IDs in source order. */
export function locateReaderSentences(content: string, paragraphs: ReadonlyArray<ReaderParagraph>): ReaderSpan[] {
  const spans: ReaderSpan[] = []
  let cursor = 0
  for (const paragraph of paragraphs) {
    for (const sentence of paragraph.sentences) {
      const text = sentence.parts.map(part => part.text).join('')
      if (!text) continue
      const start = content.indexOf(text, cursor)
      if (start < 0) continue
      spans.push({ id: sentence.id, start, end: start + text.length, text })
      cursor = start + text.length
    }
  }
  return spans
}
