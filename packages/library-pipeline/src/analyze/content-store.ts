// packages/library-pipeline/src/analyze/content-store.ts
// LCP v2.0 — chapter content를 content_chunks에 저장 + hash 반환
// Phase 2의 store_content_chunk SQL 함수를 직접 호출

import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * chapter content 배열을 content_chunks에 저장 + hash 배열 반환.
 * 동일 content는 hash dedup으로 자동 처리됨 (Phase 2 함수).
 */
export async function storeChapterChunks(
  client: SupabaseClient,
  chapterContents: string[],
  opts: { allowBlank?: boolean } = {},
): Promise<string[]> {
  const hashes: string[] = []
  for (const content of chapterContents) {
    // 글 없는 그림책(stage 0)만 공백 자리 문단뿐인 본문을 허용한다(2인자 오버로드). 그 밖엔 1인자 — 공백뿐이면 거부.
    const { data, error } = await client.rpc(
      'store_content_chunk',
      opts.allowBlank ? { p_content: content, p_allow_blank: true } : { p_content: content },
    )
    if (error) {
      throw new Error(`store_content_chunk failed: ${error.message}`)
    }
    if (typeof data !== 'string') {
      throw new Error('store_content_chunk: invalid hash returned')
    }
    hashes.push(data)
  }
  return hashes
}
