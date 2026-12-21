// apps/web/src/lib/play-factory/__tests__/band-stock.test.ts
import { describe, expect, it } from 'vitest'
import { bandStock, bandsOf, narrationStateOf, unmet, type StockBook } from '../band-stock'

const clip = { url: 'https://x/a.wav', sha256: 'a'.repeat(64), seconds: 1.2 }
const usageOk = { read: { status: 'confirmed', bands: ['1-2'] } } as unknown as StockBook['usage']
const full: StockBook = {
  bookId: 'b1', title: 'Full', island: 1, status: 'approved', release: 'prod', ageBand: 'kids', licenseOk: true,
  narration: { sentences: 4, clearDone: 4, storyDone: 4 }, usage: usageOk, seaStage: null, wordCount: 40,
}
const book = (o: Partial<StockBook>): StockBook => ({ ...full, ...o })

describe('구간별 재고 — 조건 넷', () => {
  it('조건 넷을 모두 채우면 운영·개발에서 열린다', () => {
    expect(unmet(full, 'prod')).toEqual([])
    expect(unmet(full, 'dev')).toEqual([])
  })
  it('일부 문장만 낭독된 책은 세지 않는다(또렷한만 다 있어도 이야기 벌이 빠지면 안 됨)', () => {
    expect(unmet(book({ narration: { sentences: 4, clearDone: 3, storyDone: 4 } }), 'dev')).toEqual(['narration'])
    expect(unmet(book({ narration: { sentences: 4, clearDone: 4, storyDone: 0 } }), 'dev')).toEqual(['narration'])
    expect(unmet(book({ narration: null }), 'dev')).toEqual(['narration'])
  })
  it('아이용·권리, 쓰임 초안, 관문을 각각 막는다', () => {
    expect(unmet(book({ ageBand: 'all' }), 'dev')).toEqual(['kids_rights'])
    expect(unmet(book({ licenseOk: false }), 'dev')).toEqual(['kids_rights'])
    expect(unmet(book({ usage: { read: { status: 'draft', bands: ['1-2'] } } as unknown as StockBook['usage'] }), 'dev')).toEqual(['usage'])
    expect(unmet(book({ status: 'draft', release: 'prod' }), 'dev')).toEqual(['gate'])
    // 개발 발행 표시는 개발에서만 열린다
    expect(unmet(book({ status: 'draft', release: 'dev' }), 'dev')).toEqual([])
    expect(unmet(book({ status: 'draft', release: 'dev' }), 'prod')).toEqual(['gate'])
    expect(unmet(book({ status: 'approved', release: 'dev' }), 'prod')).toEqual(['gate'])
  })
})

describe('구간 배치', () => {
  it('섬 → 구간, 열린 바다 쓰임은 라 열린 바다에도', () => {
    expect(bandsOf(book({ island: 1 }))).toEqual(['ga'])
    expect(bandsOf(book({ island: 3 }))).toEqual(['na'])
    expect(bandsOf(book({ island: 5 }))).toEqual(['da'])
    expect(bandsOf(book({ island: 6 }))).toEqual(['ra_island'])
    expect(bandsOf(book({ island: 3, usage: { read: { status: 'draft', bands: ['5-6', 'open'] } } as unknown as StockBook['usage'] }))).toEqual(['na', 'ra_sea'])
    expect(bandsOf(book({ island: null, usage: null }))).toEqual([])
  })
})

describe('bandStock', () => {
  const books = [
    full,
    book({ bookId: 'b2', title: 'Partial', narration: { sentences: 4, clearDone: 4, storyDone: 2 } }),
    book({ bookId: 'b3', title: 'Dev', status: 'draft', release: 'dev', island: 2 }),
    book({ bookId: 'b4', title: 'Draft', status: 'draft', island: 2, narration: null }),
  ]
  const s = bandStock(books)
  const row = (k: string) => s.rows.find((r) => r.def.key === k)!
  it('세 줄 — 운영·개발·초안', () => {
    expect([row('ga').prod, row('ga').dev, row('ga').draft]).toEqual([1, 1, 1])
    expect([row('na').prod, row('na').dev, row('na').draft]).toEqual([0, 1, 1])
    expect(row('ga').gapProd).toBe(29)
    expect(row('ga').blocked.narration).toBe(1)
  })
  it('가장 모자란 구간은 개발 기준 차이가 가장 큰 곳 — 책이 없는 열린 바다(150)', () => {
    expect(s.worst).toBe('ra_sea')
    expect(s.candidates).toEqual([])
  })
  it('후보는 막힌 조건이 적고 남은 낭독이 적은 책부터', () => {
    const t = bandStock([book({ bookId: 'x', title: 'X', island: 6, status: 'draft', narration: null }), book({ bookId: 'y', title: 'Y', island: 6, status: 'draft', narration: { sentences: 3, clearDone: 3, storyDone: 1 } })], 20)
    // 섬 6(60)·열린 바다(150) 중 열린 바다가 더 모자라지만 후보가 없다 → 후보 없음. 섬 6 만 보려면 열린 바다 책을 넣는다
    expect(t.worst).toBe('ra_sea')
    const u = bandStock([book({ bookId: 'y', title: 'Y', island: 2, status: 'draft', narration: { sentences: 3, clearDone: 3, storyDone: 1 } }), book({ bookId: 'x', title: 'X', island: 2, status: 'draft', narration: null })].map((b) => ({ ...b, usage: { read: { status: 'confirmed', bands: ['open'] } } as unknown as StockBook['usage'] })))
    expect(u.worst).toBe('ra_sea')
    expect(u.candidates.map((c) => c.bookId)).toEqual(['y', 'x'])
    expect(u.candidates[0].narrationLeft).toBe(2)
  })
})

describe('narrationStateOf', () => {
  it('연출표 문장이 「모든 문장」 — 클립 없는 문장은 미통과', () => {
    const e = { narration_v2: { direction: { sentences: [{ id: 'p01s1' }, { id: 'p01s2' }, { id: 'p02s1' }] }, sentences: [{ id: 'p01s1', clear: clip, story: clip }, { id: 'p01s2', clear: clip }] } }
    expect(narrationStateOf(e)).toEqual({ sentences: 3, clearDone: 2, storyDone: 1 })
  })
  it('해시가 없는 클립은 통과가 아니다 · 칸이 없으면 null', () => {
    expect(narrationStateOf({ narration_v2: { sentences: [{ id: 'a', clear: { url: 'u', seconds: 1 } }] } })).toEqual({ sentences: 1, clearDone: 0, storyDone: 0 })
    expect(narrationStateOf({})).toBeNull()
  })
})
