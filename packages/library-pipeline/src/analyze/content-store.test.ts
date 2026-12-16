// packages/library-pipeline/src/analyze/content-store.test.ts
// 글 없는 그림책만 2인자(p_allow_blank) 오버로드를 부른다 — 기본은 1인자(공백뿐이면 DB 가 거부).
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { storeChapterChunks } from './content-store'

const HASH = 'a'.repeat(64)
function fakeClient() {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = []
  const client = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args })
      return { data: HASH, error: null }
    },
  } as unknown as SupabaseClient
  return { client, calls }
}

describe('storeChapterChunks', () => {
  it('기본은 p_content 하나만 넘긴다', async () => {
    const { client, calls } = fakeClient()
    await expect(storeChapterChunks(client, ['Hello.'])).resolves.toEqual([HASH])
    expect(calls).toEqual([{ fn: 'store_content_chunk', args: { p_content: 'Hello.' } }])
  })

  it('allowBlank 이면 p_allow_blank=true 를 함께 넘긴다', async () => {
    const { client, calls } = fakeClient()
    await storeChapterChunks(client, [' \n\n '], { allowBlank: true })
    expect(calls[0]!.args).toEqual({ p_content: ' \n\n ', p_allow_blank: true })
  })
})
