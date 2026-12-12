// apps/web/src/lib/library/storyweaver-gates.ts
// /admin/quality 관문 — StoryWeaver 책의 공급 토대 3종(2026-12-08 StoryWeaver 설계 §4.2·§5).
//   출처 있음:     curation_metadata.publication_attribution 이 vocaflow/book-attribution@1 로 읽힌다
//   외부 음성 없음: audio_url 이 비었다(Readalong 은 CC BY-NC-ND)
//   삽화 보관:     삽화·표지 주소가 자체 저장소이고 삽화마다 SHA-256 이 있다
// 보관(archived) 책도 센다 — 화면에서 내려도 행이 남아 있으면 같은 규칙을 지켜야 한다.
import type { SupabaseClient } from '@supabase/supabase-js'
import { bookAttributionFromMetadata } from './book-attribution'

export interface StoryweaverGateRow {
  pipeline: 'storyweaver'
  invariant: 'storyweaver.attribution' | 'storyweaver.no_external_audio' | 'storyweaver.images_archived'
  severity: 'critical'
  fail_count: number
  verdict: 'PASS' | 'FAIL'
  detail: { checked: number; samples: { id: string; title: string }[] }
}

export interface StoryweaverBookRow {
  id: string
  title: string
  audio_url: string | null
  cover_image_url: string | null
  illustrations: unknown
  curation_metadata: unknown
}

/** 자체 저장소 공개 주소인지 — Supabase storage 공개 경로만 인정한다. */
export function isOwnStorageUrl(url: unknown, storageOrigin: string): boolean {
  if (typeof url !== 'string') return false
  try {
    const parsed = new URL(url)
    return parsed.origin === storageOrigin && parsed.pathname.startsWith('/storage/v1/object/public/book-reader-assets/')
  } catch {
    return false
  }
}

export function evaluateStoryweaverGates(books: readonly StoryweaverBookRow[], storageOrigin: string): StoryweaverGateRow[] {
  const checks: [StoryweaverGateRow['invariant'], (book: StoryweaverBookRow) => boolean][] = [
    ['storyweaver.attribution', (book) => bookAttributionFromMetadata(book.curation_metadata) !== null],
    ['storyweaver.no_external_audio', (book) => book.audio_url === null || book.audio_url === ''],
    [
      'storyweaver.images_archived',
      (book) => {
        const pages = Array.isArray(book.illustrations) ? (book.illustrations as { url?: unknown; sha256?: unknown }[]) : []
        const coverOk = book.cover_image_url === null || isOwnStorageUrl(book.cover_image_url, storageOrigin)
        return coverOk && pages.every((page) => isOwnStorageUrl(page?.url, storageOrigin) && typeof page?.sha256 === 'string' && /^[0-9a-f]{64}$/.test(page.sha256))
      },
    ],
  ]
  return checks.map(([invariant, ok]) => {
    const failed = books.filter((book) => !ok(book))
    return {
      pipeline: 'storyweaver',
      invariant,
      severity: 'critical',
      fail_count: failed.length,
      verdict: failed.length ? 'FAIL' : 'PASS',
      detail: { checked: books.length, samples: failed.slice(0, 5).map((book) => ({ id: book.id, title: book.title })) },
    }
  })
}

export async function runStoryweaverQualityGates(client: SupabaseClient, storageOrigin: string): Promise<StoryweaverGateRow[]> {
  const books: StoryweaverBookRow[] = []
  for (let from = 0; ; from += 500) {
    const { data, error } = await client
      .from('library_books')
      .select('id, title, audio_url, cover_image_url, illustrations, curation_metadata')
      .eq('source', 'storyweaver')
      .order('id')
      .range(from, from + 499)
    if (error) throw new Error(`StoryWeaver 책을 읽지 못했다: ${error.message}`)
    books.push(...((data ?? []) as StoryweaverBookRow[]))
    if (!data || data.length < 500) break
  }
  return evaluateStoryweaverGates(books, storageOrigin)
}
