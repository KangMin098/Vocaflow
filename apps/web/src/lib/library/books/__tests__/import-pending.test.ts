// apps/web/src/lib/library/books/__tests__/import-pending.test.ts
// 챕터 세트 담기 부분 성공(구독 행만 남고 단어 미적재)의 새로고침 뒤 식별 — 선정기(deliver_chapter_vocab)를 신호로.
//   (a) 확인: deliver 1행 이상(담겼어야 할 단어가 있는데 출처 행 0) → missing · 0행(풀 비어 0건 적재가 정상) → imported · RPC 실패 → unknown
//   (b) 후보: 구독 중 · 단어 있음 · 출처 행 0 만(공용 단어장과 같은 규칙) · 챕터 순 · 상한 CHAPTER_IMPORT_PROBE_MAX
//   (c) 비로그인 · 후보 없음 → RPC 0. 후보마다 그 챕터로 RPC 하나. 실패한 후보는 pending 으로 말하지 않고 나머지 판정은 유지
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  deliver: vi.fn<[unknown, string, number], Promise<{ words: unknown[]; meta: null }>>(),
}))

vi.mock('@/lib/library/chapter-words-queries', () => ({ deliverChapterVocab: h.deliver }))

import {
  CHAPTER_IMPORT_PROBE_MAX,
  chapterImportPendingCandidates,
  fetchChapterImportPendingSetIds,
  probeChapterSetImport,
} from '../import-pending'

const client = {} as never
const S = (id: string, chapterIdx: number, wordCount: number, ownedCount?: number | null) => ({ id, chapterIdx, wordCount, ownedCount })

beforeEach(() => {
  h.deliver.mockReset().mockResolvedValue({ words: [], meta: null })
})

describe('probeChapterSetImport', () => {
  it('(a) deliver 1행 이상 → missing · 0행 → imported · 실패는 던진다(호출부가 unknown)', async () => {
    h.deliver.mockResolvedValueOnce({ words: [{ word: 'abate' }], meta: null })
    expect(await probeChapterSetImport(client, 'book-1', 3)).toBe('missing')
    expect(h.deliver).toHaveBeenLastCalledWith(client, 'book-1', 3)
    h.deliver.mockResolvedValueOnce({ words: [], meta: null })
    expect(await probeChapterSetImport(client, 'book-1', 3)).toBe('imported')
    h.deliver.mockRejectedValueOnce(new Error('챕터 단어 전달 실패'))
    await expect(probeChapterSetImport(client, 'book-1', 3)).rejects.toThrow()
  })
})

describe('chapterImportPendingCandidates', () => {
  it('(b) 구독 중 · 단어 있음 · 출처 행 0 만 · 챕터 순', () => {
    const sets = [S('c9', 9, 30, 0), S('c2', 2, 30, 0), S('owned', 3, 30, 12), S('empty', 4, 0, 0), S('uncounted', 5, 30, null), S('omitted', 6, 30), S('not-sub', 1, 30, 0)]
    const subscribed = new Set(['c9', 'c2', 'owned', 'empty', 'uncounted', 'omitted'])
    expect(chapterImportPendingCandidates(sets, subscribed).map((s) => s.id)).toEqual(['c2', 'c9'])
  })

  it('(b) 상한 — 앞 챕터부터 CHAPTER_IMPORT_PROBE_MAX 개까지만', () => {
    const sets = Array.from({ length: CHAPTER_IMPORT_PROBE_MAX + 5 }, (_, i) => S(`c${i + 1}`, i + 1, 30, 0))
    const picked = chapterImportPendingCandidates(sets, new Set(sets.map((s) => s.id)))
    expect(picked.length).toBe(CHAPTER_IMPORT_PROBE_MAX)
    expect(picked[0]!.chapterIdx).toBe(1)
    expect(picked[picked.length - 1]!.chapterIdx).toBe(CHAPTER_IMPORT_PROBE_MAX)
    expect(chapterImportPendingCandidates(sets, new Set(sets.map((s) => s.id)), 2).map((s) => s.id)).toEqual(['c1', 'c2'])
  })
})

describe('fetchChapterImportPendingSetIds', () => {
  it('(c) 비로그인 · 후보 없음 → RPC 0 · 빈 집합', async () => {
    expect((await fetchChapterImportPendingSetIds(client, null, 'book-1', [S('a', 1, 30, 0)], new Set(['a']))).size).toBe(0)
    expect((await fetchChapterImportPendingSetIds(client, 'u1', 'book-1', [S('a', 1, 30, 4), S('b', 2, 30, 0)], new Set(['a']))).size).toBe(0)
    expect(h.deliver).not.toHaveBeenCalled()
  })

  it('(c) 후보마다 그 챕터로 RPC 하나 — missing 만 pending · 0행 · 실패는 제외', async () => {
    h.deliver.mockImplementation(async (_c, _book, chapterIdx) => {
      if (chapterIdx === 1) return { words: [{ word: 'abate' }], meta: null }
      if (chapterIdx === 2) return { words: [], meta: null }
      throw new Error('챕터 단어 전달 실패')
    })
    const sets = [S('a', 1, 30, 0), S('b', 2, 30, 0), S('c', 3, 30, 0), S('d', 4, 30, 7)]
    const r = await fetchChapterImportPendingSetIds(client, 'u1', 'book-1', sets, new Set(['a', 'b', 'c', 'd']))
    expect(Array.from(r)).toEqual(['a'])
    expect(h.deliver).toHaveBeenCalledTimes(3)
    expect(h.deliver.mock.calls.map((c) => [c[1], c[2]])).toEqual([['book-1', 1], ['book-1', 2], ['book-1', 3]])
  })
})
