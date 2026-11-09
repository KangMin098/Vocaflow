// apps/web/src/app/(main)/library/vocab/__tests__/subscribe-error-copy.test.ts
//
// 단어장 담기(subscribeSet)의 조회 · 구독 · 적재 실패 메시지는 학습자 문장이어야 한다(lib/supabase/error-message 규칙).
// 예전에는 세트 조회 · 구독 upsert · 챕터 RPC · 단어 조회 · 보유 조회 다섯 경로가 DB 오류 원문(HTML 응답 · 긴 Postgres 문장)을
// 그대로 돌려줬고 VocabSetGrid 가 그것을 토스트에 그렸다. 실제 subscribeSet 에 Supabase 응답만 통제한다(실제 Auth · DB 0).
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Res = { data: unknown; error: { message: string } | null; count?: number | null }
const HTML = '<!DOCTYPE html>\n<html><head><title>502 Bad Gateway</title></head><body>upstream timed out</body></html>'
const LONG = 'duplicate key value violates unique constraint "vocabularies_user_id_word_key" DETAIL: Key (user_id, word)=(…) already exists. '.repeat(3)

const ctl = vi.hoisted(() => ({
  tables: {} as Record<string, Res>,
  rpc: { data: 3, error: null } as Res,
}))

vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
    rpc: async () => ctl.rpc,
    from: (table: string) => {
      const res = ctl.tables[table] ?? { data: null, error: null }
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'in', 'order', 'limit', 'upsert', 'delete']) q[m] = () => q
      q.maybeSingle = async () => res
      q.then = (f: (r: Res) => unknown, r?: (e: unknown) => unknown) => Promise.resolve(res).then(f, r)
      return q
    },
  }),
}))

import { subscribeSet } from '../actions'

const publishedSet = { id: 'set-1', is_published: true, category: 'general', curation_query: null }

beforeEach(() => {
  ctl.tables = {
    shared_word_sets: { data: publishedSet, error: null },
    user_word_set_subscriptions: { data: null, error: null },
    shared_words: { data: [], error: null, count: 0 },
    vocabularies: { data: [], error: null },
  }
  ctl.rpc = { data: 3, error: null }
})

async function failed(): Promise<string> {
  const r = await subscribeSet('set-1')
  expect(r.ok).toBe(false)
  if (r.ok) throw new Error('unreachable')
  expect(r.reason).toBe('error')
  return r.message ?? ''
}

describe('subscribeSet — 실패 메시지는 학습자 문장', () => {
  it('세트 조회가 HTML 오류 응답 → DOCTYPE 을 내지 않는다', async () => {
    ctl.tables.shared_word_sets = { data: null, error: { message: HTML } }
    const m = await failed()
    expect(m).not.toContain('<!DOCTYPE')
    expect(m).toContain('다시 시도')
  })

  it('구독 upsert 가 긴 Postgres 원문으로 실패 → 대체 문장', async () => {
    ctl.tables.user_word_set_subscriptions = { data: null, error: { message: LONG } }
    const m = await failed()
    expect(m).not.toContain('violates unique constraint')
    expect(m).toBe('잠시 후 다시 시도해 주세요')
  })

  it('챕터 세트의 commit RPC 오류 → 원문 HTML 비노출', async () => {
    ctl.tables.shared_word_sets = { data: { ...publishedSet, category: 'library_book', curation_query: { book_id: 'b1', chapter_idx: 2 } }, error: null }
    ctl.rpc = { data: null, error: { message: HTML } }
    expect(await failed()).not.toContain('<html')
  })

  it('단어 조회 · 보유 조회 오류 → 대체 문장', async () => {
    ctl.tables.shared_words = { data: null, error: { message: LONG } }
    expect(await failed()).toBe('잠시 후 다시 시도해 주세요')
    ctl.tables.shared_words = { data: [{ word: 'abated', lemma: 'abate', meaning_ko: '약해지다', source_sentence: null, example_en: null, pronunciation: null, part_of_speech: null, cefr_level: null }], error: null, count: 1 }
    ctl.tables.vocabularies = { data: null, error: { message: HTML } }
    expect(await failed()).not.toContain('<!DOCTYPE')
  })

  it('빈 메시지도 삼키지 않는다 — 실패 사실은 남는다', async () => {
    ctl.tables.shared_word_sets = { data: null, error: { message: '' } }
    expect((await failed()).length).toBeGreaterThan(0)
  })
})

async function failure() {
  const r = await subscribeSet('set-1')
  if (r.ok) throw new Error('unreachable')
  return r
}

describe('subscribeSet — 부분 성공(구독 행은 남고 단어 적재만 실패)은 subscribed:true 로 가른다', () => {
  it('세트 조회 · 구독 upsert 실패(구독 행 없음) → subscribed 표지 없음', async () => {
    ctl.tables.shared_word_sets = { data: null, error: { message: 'boom' } }
    expect((await failure()).subscribed).toBeUndefined()
    ctl.tables.shared_word_sets = { data: publishedSet, error: null }
    ctl.tables.user_word_set_subscriptions = { data: null, error: { message: 'boom' } }
    expect((await failure()).subscribed).toBeUndefined()
  })

  it('단어 조회 실패 · 보유 조회 실패 · 챕터 RPC 실패 → subscribed:true', async () => {
    ctl.tables.shared_words = { data: null, error: { message: 'boom' } }
    expect((await failure()).subscribed).toBe(true)
    ctl.tables.shared_words = { data: [{ word: 'abated', lemma: 'abate', meaning_ko: '약해지다', source_sentence: null, example_en: null, pronunciation: null, part_of_speech: null, cefr_level: null }], error: null, count: 1 }
    ctl.tables.vocabularies = { data: null, error: { message: 'boom' } }
    expect((await failure()).subscribed).toBe(true)
    ctl.tables.shared_word_sets = { data: { ...publishedSet, category: 'library_book', curation_query: { book_id: 'b1', chapter_idx: 2 } }, error: null }
    ctl.rpc = { data: null, error: { message: 'boom' } }
    expect((await failure()).subscribed).toBe(true)
  })

  it('실패 뒤 같은 세트를 다시 담으면(재호출) 구독 upsert 는 다시 지나가고 단어 담기만 끝낸다 — ok:true', async () => {
    ctl.tables.shared_words = { data: null, error: { message: 'boom' } }
    expect((await failure()).subscribed).toBe(true)
    ctl.tables.shared_words = { data: [{ word: 'abated', lemma: 'abate', meaning_ko: '약해지다', source_sentence: null, example_en: null, pronunciation: null, part_of_speech: null, cefr_level: null }], error: null, count: 1 }
    const again = await subscribeSet('set-1')
    expect(again).toMatchObject({ ok: true, importedCount: 1, alreadyOwnedCount: 0, totalWords: 1 })
  })
})
