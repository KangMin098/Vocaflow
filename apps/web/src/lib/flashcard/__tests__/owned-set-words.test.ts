// apps/web/src/lib/flashcard/__tests__/owned-set-words.test.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VocabRow } from '@/lib/wordvault/browse-queries'

const extras = vi.hoisted(() => ({ fetch: vi.fn(async (client: unknown, words: string[]) => { void client; void words; return new Map() }) }))
vi.mock('@/lib/flashcard/dict-extras', () => ({ fetchDictExtras: extras.fetch, exampleKey: (s: string) => s.trim().toLowerCase() }))

import { fetchOwnedSetFlashcardWords, ownedSetSessionLinks, parseOwnedSetScope } from '../owned-set-words'

const B = '22222222-2222-4222-8222-222222222222', A = '11111111-1111-4111-8111-111111111111', USER = 'owner-a'
const row = (id: string, word: string, origin = A): VocabRow => ({ id, word, meaning: `personal meaning ${id}`, pronunciation: 'personal pronunciation', example_sentence: `I can ${word}.`, pos: 'verb', cefr_level: 'B1', difficulty: 5.2, stability: 17.5, last_review_at: '2026-10-01T00:00:00Z', next_review_at: '2026-11-07T00:00:00Z', module_history: ['flashcard', 'spellforge'], review_count: 9, text_id: 'personal-text', shared_set_id: origin, created_at: '2026-10-01T00:00:00Z' })
type Options = { set?: { id: string; title: string; is_published: boolean; category?: string } | null; members?: Array<{ word: unknown; lemma: unknown }>; mine?: VocabRow[]; fail?: { table: string; from: number }; nullMembership?: boolean }

function fixture(options: Options = {}) {
  const calls: Array<{ table: string; filters: Record<string, string>; from?: number; to?: number; orders: string[] }> = []
  const client = {
    from(table: string) {
      const filters: Record<string, string> = {}, orders: string[] = []
      const chain = {
        select() { return chain },
        eq(key: string, value: string) { filters[key] = value; return chain },
        order(key: string) { orders.push(key); return chain },
        async maybeSingle() {
          calls.push({ table, filters: { ...filters }, orders })
          return { data: options.set === undefined ? { id: B, title: 'Recommended B', is_published: true } : options.set, error: options.fail?.table === table ? { message: 'controlled query error' } : null }
        },
        async range(from: number, to: number) {
          calls.push({ table, filters: { ...filters }, from, to, orders: [...orders] })
          if (options.fail?.table === table && options.fail.from === from) return { data: null, error: { message: 'controlled late-page error' } }
          if (table === 'shared_words' && options.nullMembership) return { data: null, error: null }
          const all = table === 'shared_words' ? (filters.set_id === B ? options.members ?? [{ word: 'abated', lemma: 'abate' }] : []) : (filters.user_id === USER ? options.mine ?? [row('personal-b', 'abate')] : [])
          return { data: all.slice(from, to + 1), error: null }
        },
      }
      return chain
    },
  } as unknown as SupabaseClient<Database>
  return { client, calls }
}

beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-01T00:00:00Z')) })
afterEach(() => { vi.useRealTimers() })

describe('owned mode input and scope-preserving links', () => {
  it('legacy callers have no owned mode, while valid exclusive set defaults to at most40', () => {
    expect(parseOwnedSetScope({ set: B })).toEqual({ kind: 'none' })
    expect(parseOwnedSetScope({ owned: '1', set: B.toUpperCase() })).toEqual({ kind: 'owned', setId: B, limit: 40 })
    expect(parseOwnedSetScope({ owned: '1', set: B, limit: '4' })).toEqual({ kind: 'owned', setId: B, limit: 4 })
    expect(parseOwnedSetScope({ owned: '1', set: B, limit: '1000' })).toEqual({ kind: 'owned', setId: B, limit: 40 })
  })
  const invalid: Array<Record<string, unknown>> = [{ owned: '' }, { owned: '0' }, { owned: ' 1' }, { owned: ['1', '1'] }, { set: undefined }, { set: '' }, { set: 'not-a-uuid' }, { set: [B, B] }, { text: A }, { text: '' }, { chapter: '1' }, { limit: ['40', '40'] }, { limit: '40x' }, { limit: '0' }, { limit: '-1' }, { limit: '1.5' }]
  it.each(invalid)('rejects malformed/repeated/mixed scope %j without losing invalidity on reopen', bad => {
    const query = { owned: '1', set: B, ...bad }
    expect(parseOwnedSetScope(query)).toEqual({ kind: 'invalid' })
    const url = new URL(ownedSetSessionLinks(query).reopenHref, 'https://local.test')
    const parsed: Record<string, string | string[]> = {}
    for (const key of new Set(url.searchParams.keys())) { const values = url.searchParams.getAll(key); parsed[key] = values.length > 1 ? values : values[0]! }
    expect(parseOwnedSetScope(parsed)).toEqual({ kind: 'invalid' })
  })
  it('preserves owned set/limit and internal diagnostic return; foreign from never selects content', () => {
    const links = ownedSetSessionLinks({ owned: '1', set: B, limit: '40', from: '/diagnostic' })
    const url = new URL(links.reopenHref, 'https://local.test')
    expect(Object.fromEntries(url.searchParams)).toEqual({ set: B, owned: '1', limit: '40', from: '/diagnostic' })
    expect(links.backHref).toBe('/diagnostic')
    for (const from of ['//foreign.example', '/\\foreign.example', 'https://foreign.example', ['/diagnostic']]) {
      const bad = ownedSetSessionLinks({ owned: '1', set: B, from })
      expect(bad.backHref).toBe('/diagnostic')
      expect(new URL(bad.reopenHref, 'https://local.test').searchParams.has('from')).toBe(false)
    }
  })
})

describe('canonical set intersection preserves owned identities and scheduling', () => {
  it.each(['generic', 'library_book', 'library_article'])('supports published %s membership without an article-only loader', async category => {
    const { client } = fixture({ set: { id: B, title: category, is_published: true } })
    const result = await fetchOwnedSetFlashcardWords(client, USER, B)
    expect(result?.title).toBe(category)
    expect(result?.words.map(word => word.id)).toEqual(['personal-b'])
  })
  it('includes canonical lemma preowned from A, excludes stale originB and keeps personal meaning/FSRS', async () => {
    const mine = [row('old-a', 'unrelated', A), row('stale-b', 'removed-from-canonical', B), row('personal-b', 'abate', A), row('personal-b-case', 'Abate', A)]
    const { client, calls } = fixture({ mine, members: [{ word: 'abated', lemma: ' abate ' }, { word: 'abating', lemma: 'abate' }] })
    const result = await fetchOwnedSetFlashcardWords(client, USER, B)
    expect(result?.words.map(word => word.id)).toEqual(['personal-b', 'personal-b-case'])
    const word = result!.words[0]!
    expect(word.meaning).toBe('personal meaning personal-b')
    expect(word.text).toBe('abate')
    expect(word.srsV2).toEqual({ id: 'personal-b', difficulty: 5.2, stability: 17.5, lastReviewAt: new Date('2026-10-01T00:00:00Z'), nextReviewAt: new Date('2026-11-07T00:00:00Z'), moduleHistory: ['flashcard', 'spellforge'], reviewCount: 9 })
    expect(calls.filter(call => call.table === 'vocabularies').every(call => call.filters.user_id === USER)).toBe(true)
    expect(extras.fetch.mock.calls[0]?.[1]).toEqual(['abate', 'Abate'])
  })
  it('reads past both1000-row pages before matching or cap, never truncates to oldA50', async () => {
    const mine = [...Array.from({ length: 1000 }, (_, i) => row(`old-${i}`, `old${i}`)), row('late-own-b', 'abate')]
    const members = [...Array.from({ length: 1000 }, (_, i) => ({ word: `filler${i}`, lemma: null })), { word: 'abated', lemma: 'abate' }]
    const { client, calls } = fixture({ mine, members })
    const result = await fetchOwnedSetFlashcardWords(client, USER, B)
    expect(result?.words.map(word => word.id)).toEqual(['late-own-b'])
    expect(calls.filter(call => call.table === 'shared_words').map(call => call.from)).toEqual([0, 1000])
    expect(calls.filter(call => call.table === 'vocabularies').map(call => call.from)).toEqual([0, 1000])
    expect(calls.find(call => call.table === 'vocabularies')?.orders).toEqual(['next_review_at', 'created_at'])
  })
  it('caps only after intersection and preserves the personal ordering', async () => {
    const target = Array.from({ length: 48 }, (_, i) => row(`b-${i}`, `member${i}`))
    const { client } = fixture({ mine: [...Array.from({ length: 60 }, (_, i) => row(`a-${i}`, `outside${i}`)), ...target], members: target.map(item => ({ word: item.word, lemma: null })) })
    expect((await fetchOwnedSetFlashcardWords(client, USER, B, 999))?.words.map(word => word.id)).toEqual(target.slice(0, 40).map(word => word.id))
    expect((await fetchOwnedSetFlashcardWords(client, USER, B, 3))?.words.map(word => word.id)).toEqual(['b-0', 'b-1', 'b-2'])
  })
  it('an empty canonical set and zero matching personal words are successful scoped empty', async () => {
    const empty = fixture({ members: [] })
    expect(await fetchOwnedSetFlashcardWords(empty.client, USER, B)).toEqual({ title: 'Recommended B', words: [] })
    expect(empty.calls.some(call => call.table === 'vocabularies')).toBe(false)
    const noOwn = fixture({ mine: [row('only-a', 'outside', B)] })
    expect(await fetchOwnedSetFlashcardWords(noOwn.client, USER, B)).toEqual({ title: 'Recommended B', words: [] })
  })
  it.each([null, { id: B, title: 'B', is_published: false }, { id: A, title: 'A', is_published: true }])('unknown/unpublished/wrong set is unavailable with no broad fallback', async set => {
    const { client, calls } = fixture({ set })
    expect(await fetchOwnedSetFlashcardWords(client, USER, B)).toBeNull()
    expect(calls.map(call => call.table)).toEqual(['shared_word_sets'])
  })
  it.each(['shared_words', 'vocabularies'])('any failed later %s page discards all partial rows', async table => {
    const many = Array.from({ length: 1001 }, (_, i) => ({ word: `member${i}`, lemma: null }))
    const { client } = fixture({ members: many, mine: many.map((item, i) => row(`mine-${i}`, item.word)), fail: { table, from: 1000 } })
    expect(await fetchOwnedSetFlashcardWords(client, USER, B)).toBeNull()
    expect(extras.fetch).not.toHaveBeenCalled()
  })
  it('null membership without error and malformed canonical entries are unavailable, not partial success', async () => {
    const missing = fixture({ nullMembership: true })
    expect(await fetchOwnedSetFlashcardWords(missing.client, USER, B)).toBeNull()
    const malformed = fixture({ members: [{ word: 'abate', lemma: null }, { word: 'invalid', lemma: 7 }] })
    expect(await fetchOwnedSetFlashcardWords(malformed.client, USER, B)).toBeNull()
  })
  it('rejects missing owner/invalidset before reading, and set query errors remain unavailable', async () => {
    const { client, calls } = fixture()
    expect(await fetchOwnedSetFlashcardWords(client, '', B)).toBeNull()
    expect(await fetchOwnedSetFlashcardWords(client, USER, 'broken')).toBeNull()
    expect(calls).toEqual([])
    const error = fixture({ fail: { table: 'shared_word_sets', from: 0 } })
    expect(await fetchOwnedSetFlashcardWords(error.client, USER, B)).toBeNull()
  })
})
