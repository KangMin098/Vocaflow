// apps/web/src/lib/reader/public-book-sample.ts
import 'server-only'
import { createHash } from 'node:crypto'
import type { ChapterContent } from '@/lib/library/reader-queries'
import { SCARLET_BOOK_ID } from './illustrated-pages'
import scarlet from './public-samples/scarlet-ch1.json'
import ozma from './public-samples/ozma-of-oz-ch1.json'
import magicCity from './public-samples/the-magic-city-ch1.json'

const samples: ReadonlyMap<string, ChapterContent> = new Map([
  [SCARLET_BOOK_ID, { chapter_idx: 1, chapter_title: 'Mr. Sherlock Holmes', ...scarlet, word_count: scarlet.content.trim().split(/\s+/).length }],
  ['8e299351-da9c-47ab-827d-9badd9084fd4', ozma],
  ['b2069d6f-a058-42ad-898a-f194841d219c', magicCity],
])

/** Explicitly released sample edition, independent of private DB content. Never accepts a text ID. */
export function publicBookSample(bookId: string): ChapterContent | null {
  const sample = samples.get(bookId)
  if (!sample || sample.chapter_idx !== 1 || createHash('sha256').update(sample.content).digest('hex') !== sample.content_hash) return null
  return sample
}
