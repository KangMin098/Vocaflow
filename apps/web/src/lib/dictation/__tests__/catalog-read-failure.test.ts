// apps/web/src/lib/dictation/__tests__/catalog-read-failure.test.ts
// 받아쓰기 자료 목록(도서 · 챕터 · 스크립트 · 단어장) — 조회 오류 · 배열 아님을 빈 목록으로 접지 않는다.
//   fetcher 는 던지고 fetchDictationCatalog 는 { ok:false } 로 접어 허브가 「받아쓸 자료가 아직 없어요」·빈 탭 대신 읽기 실패를 그린다.
//   확인된 0행 · 정상 행은 기존대로. 대역 클라이언트 — 실제 DB 요청 0.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

import { fetchBookChapters, fetchDictationBooks, fetchDictationCatalog, fetchDictationScripts, fetchDictationSets } from '../catalog'

type Res = { data: unknown; error: { message: string } | null }
const OK = (rows: unknown[]): Res => ({ data: rows, error: null })
const ERR: Res = { data: null, error: { message: 'permission denied' } }
const NOT_ARRAY: Res = { data: { odd: true }, error: null }

/** from(table) 체인 — 같은 표를 두 번 부르면 순서대로 돌려준다(texts: 도서 → 스크립트). */
function fake(tables: Record<string, Res | Res[]>): SupabaseClient {
  const used = new Map<string, number>()
  return {
    from: (table: string) => {
      const entry = tables[table] ?? OK([])
      const n = used.get(table) ?? 0
      used.set(table, n + 1)
      const r = Array.isArray(entry) ? (entry[Math.min(n, entry.length - 1)] ?? OK([])) : entry
      const c: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'is', 'not', 'order', 'in', 'limit']) c[m] = () => c
      c.then = (f: (x: Res) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(r).then(f, rej)
      return c
    },
  } as unknown as SupabaseClient
}

const CHAPTER = { id: 't1', title: 'Book', cefr_level: 'B1', library_book_id: 'b1', chapter_idx: 1, chapter_title: 'One', last_opened: null }
const BOOK = { id: 'b1', title: 'Book', author: 'A', cover_image_url: null, cefr_level: 'B1' }
const SCRIPT = { id: 't9', title: 'Script', content: 'one two three', cefr_level: null, last_opened: null }
const SUB = { set_id: 's1', subscribed_at: '2026-11-01T00:00:00Z' }
const SET = { id: 's1', title: 'Set', cover_emoji: null, cefr_level: 'A2', word_count: 20, category: 'library_book' }

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('fetcher 넷 — 조회 오류 · 배열 아님은 던진다', () => {
  it.each([ERR, NOT_ARRAY])('도서(texts) %#', async (r) => {
    await expect(fetchDictationBooks(fake({ texts: r }), 'u-1')).rejects.toThrow('받아쓰기 자료 조회 실패')
  })
  it('도서 메타(library_books) 오류도 던진다 — 챕터는 있는데 제목 없는 도서로 그리지 않는다', async () => {
    await expect(fetchDictationBooks(fake({ texts: OK([CHAPTER]), library_books: ERR }), 'u-1')).rejects.toThrow('library_books')
  })
  it.each([ERR, NOT_ARRAY])('챕터 목록 %#', async (r) => {
    await expect(fetchBookChapters(fake({ texts: r }), 'u-1', 'b1')).rejects.toThrow('받아쓰기 자료 조회 실패')
  })
  it.each([ERR, NOT_ARRAY])('스크립트 %#', async (r) => {
    await expect(fetchDictationScripts(fake({ texts: r }), 'u-1')).rejects.toThrow('받아쓰기 자료 조회 실패')
  })
  it('단어장 — 구독 조회 오류 · 세트 조회 오류 모두 던진다', async () => {
    await expect(fetchDictationSets(fake({ user_word_set_subscriptions: ERR }), 'u-1')).rejects.toThrow('user_word_set_subscriptions')
    await expect(fetchDictationSets(fake({ user_word_set_subscriptions: OK([SUB]), shared_word_sets: ERR }), 'u-1')).rejects.toThrow('shared_word_sets')
  })
})

describe('fetchDictationCatalog — StrictRead', () => {
  it('비로그인 → 확인된 빈 목록(ok)', async () => {
    expect(await fetchDictationCatalog(fake({}), null)).toEqual({ ok: true, value: { books: [], scripts: [], sets: [] } })
  })
  it('모두 0행 → ok · 빈 목록(진짜 빈 상태)', async () => {
    expect(await fetchDictationCatalog(fake({}), 'u-1')).toEqual({ ok: true, value: { books: [], scripts: [], sets: [] } })
  })
  it('정상 행 → ok · 세 목록 그대로', async () => {
    const r = await fetchDictationCatalog(
      fake({ texts: [OK([CHAPTER]), OK([SCRIPT])], library_books: OK([BOOK]), user_word_set_subscriptions: OK([SUB]), shared_word_sets: OK([SET]) }),
      'u-1',
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.books.map((b) => [b.bookId, b.title, b.resumeTextId])).toEqual([['b1', 'Book', 't1']])
    expect(r.value.scripts.map((s) => [s.textId, s.wordCount])).toEqual([['t9', 3]])
    expect(r.value.sets.map((s) => s.setId)).toEqual(['s1'])
  })
  it.each([
    ['도서', { texts: [ERR, OK([SCRIPT])] }],
    ['스크립트', { texts: [OK([]), ERR] }],
    ['단어장', { user_word_set_subscriptions: ERR }],
  ] as const)('%s 조회 실패 하나라도 → ok:false(빈 목록으로 접지 않는다)', async (_n, tables) => {
    expect(await fetchDictationCatalog(fake(tables as Record<string, Res | Res[]>), 'u-1')).toEqual({ ok: false })
  })
})

describe('회수된 도서(WP-A) — 오류 없이 원본이 보이지 않으면 시작할 수 없는 항목을 목록에 두지 않는다', () => {
  it('library_books 가 그 도서를 돌려주지 않으면 빠진다(오류 아님 · 던지지 않음)', async () => {
    const other = { ...CHAPTER, id: 't2', library_book_id: 'b2' }
    const items = await fetchDictationBooks(fake({ texts: OK([CHAPTER, other]), library_books: OK([BOOK]) }), 'u-1')
    expect(items.map((i) => i.bookId)).toEqual(['b1'])
  })
})
