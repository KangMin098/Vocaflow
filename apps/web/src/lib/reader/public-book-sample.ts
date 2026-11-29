// apps/web/src/lib/reader/public-book-sample.ts
import 'server-only'
import { createHash } from 'node:crypto'
import type { ChapterContent } from '@/lib/library/reader-queries'
import { SCARLET_BOOK_ID } from './illustrated-pages'
import scarlet from './public-samples/scarlet-ch1.json'

/** Explicitly released sample edition, independent of private DB content. Never accepts a text ID. */
export function publicBookSample(bookId: string): ChapterContent | null {
  if (bookId !== SCARLET_BOOK_ID || createHash('sha256').update(scarlet.content).digest('hex') !== scarlet.content_hash) return null
  return {
    chapter_idx: 1,
    chapter_title: 'Mr. Sherlock Holmes',
    content: scarlet.content,
    content_hash: scarlet.content_hash,
    paragraph_offsets: scarlet.paragraph_offsets,
    sentence_offsets: scarlet.sentence_offsets,
    word_count: scarlet.content.trim().split(/\s+/).length,
  }
}
