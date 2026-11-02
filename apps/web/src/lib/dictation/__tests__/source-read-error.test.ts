// apps/web/src/lib/dictation/__tests__/source-read-error.test.ts
// T-0410 — 받아쓰기 설정의 자료 읽기 실패를 「받아쓸 수 없는 자료」로 바꾸지 않는다.
//   texts · shared_word_sets · shared_words 조회가 error 를 돌려주면 resolveDictationSource 가 던진다
//   → 기존 DictationSetupClient catch → 'failed'(다시 시도) 화면. 행이 없을 때(error 없음)는 그대로 null(→ 'missing').
//   바뀌지 않는 것: 내 단어(vocabularies · 활용형) 조회 실패는 타깃 없이 진행, get_chapter_content RPC 는 기존 null.
import { describe, expect, it, vi } from 'vitest'

// 활용형 조회는 이 계약 밖 — 빈 결과로 둔다(실패해도 타깃 없이 진행하는 기존 동작)
vi.mock('@/lib/workspace/scoped-words', () => ({ loadInflectedForms: async () => new Map<string, string[]>() }))

import { resolveDictationSource } from '../source'

type Res = { data: unknown; error: { message: string } | null }
const ERR = { data: null, error: { message: 'fetch failed' } }

/** 표마다 응답을 정하는 Supabase 대역 — 어떤 체인이든 마지막 await 에서 그 표의 응답을 준다 */
function client(tables: Record<string, Res>, rpc: Res = { data: null, error: null }) {
  const calls: string[] = []
  const builder = (res: Res) => {
    const b: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'order', 'limit', 'in']) b[m] = () => b
    b.maybeSingle = async () => res
    b.then = (ok: (r: Res) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(res).then(ok, bad)
    return b
  }
  return {
    calls,
    c: {
      from: (t: string) => {
        calls.push(t)
        return builder(tables[t] ?? { data: [], error: null })
      },
      rpc: async () => rpc,
    } as never,
  }
}

const TEXT_ROW = {
  id: 't1', title: 'My text', content: 'The river shifted its course after the flood. Farmers began to keep careful records.',
  translation: null, cefr_level: 'B1', library_book_id: null, chapter_idx: null, chapter_title: null,
}
const SET_ROW = { id: 's1', title: 'Set', cefr_level: 'B1', curation_query: null }
const WORD_ROWS = [
  { word: 'river', lemma: 'river', meaning_ko: '강', source_sentence: 'The river shifted its course after the flood.', example_en: null, chapter: 1 },
]

describe('읽기 실패는 던진다(→ 기존 failed · 다시 시도)', () => {
  it('texts 조회 error → reject(「받아쓸 수 없어요」 null 이 아니다)', async () => {
    const { c } = client({ texts: ERR })
    await expect(resolveDictationSource(c, { text: 't1', userId: 'u1' })).rejects.toThrow()
  })
  it('shared_word_sets 조회 error → reject', async () => {
    const { c } = client({ shared_word_sets: ERR })
    await expect(resolveDictationSource(c, { set: 's1', userId: 'u1' })).rejects.toThrow()
  })
  it('shared_words 조회 error → reject(빈 목록으로 삼키지 않는다)', async () => {
    const { c } = client({ shared_word_sets: { data: SET_ROW, error: null }, shared_words: ERR })
    await expect(resolveDictationSource(c, { set: 's1', chapter: 1, userId: 'u1' })).rejects.toThrow()
  })
})

describe('확인된 부재 · 기존 저하는 그대로', () => {
  it('texts 행 없음(error 없음) → null(기존 missing)', async () => {
    const { c } = client({ texts: { data: null, error: null } })
    expect(await resolveDictationSource(c, { text: 't1', userId: 'u1' })).toBeNull()
  })
  it('세트 없음 · 단어 0개(error 없음) → null', async () => {
    expect(await resolveDictationSource(client({ shared_word_sets: { data: null, error: null } }).c, { set: 's1', userId: null })).toBeNull()
    expect(
      await resolveDictationSource(client({ shared_word_sets: { data: SET_ROW, error: null }, shared_words: { data: [], error: null } }).c, { set: 's1', userId: null }),
    ).toBeNull()
  })
  it('본문 RPC(get_chapter_content) error 는 기존대로 null — 권한 거부와 구분할 수 없다', async () => {
    const { c } = client({ texts: { data: { ...TEXT_ROW, content: null, library_book_id: 'b1' }, error: null } }, ERR)
    expect(await resolveDictationSource(c, { text: 't1', userId: 'u1' })).toBeNull()
  })
  it('내 단어(vocabularies) 조회 error 는 타깃 없이 진행 — 자료는 그대로 열린다', async () => {
    const { c } = client({ texts: { data: TEXT_ROW, error: null }, vocabularies: ERR })
    const src = await resolveDictationSource(c, { text: 't1', userId: 'u1' })
    expect(src?.sentences.length).toBeGreaterThan(0)
    expect(src?.sentences.every((s) => s.targetWords.length === 0)).toBe(true)
  })
  it('정상 글 · 세트는 지금처럼 자료를 만든다', async () => {
    const t = await resolveDictationSource(client({ texts: { data: TEXT_ROW, error: null } }).c, { text: 't1', userId: null })
    expect(t?.kind).toBe('text')
    const s = await resolveDictationSource(
      client({ shared_word_sets: { data: SET_ROW, error: null }, shared_words: { data: WORD_ROWS, error: null } }).c,
      { set: 's1', chapter: 1, userId: null },
    )
    expect(s?.sentences.map((x) => x.text)).toEqual(['The river shifted its course after the flood.'])
  })
})
