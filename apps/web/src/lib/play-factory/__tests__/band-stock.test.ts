// apps/web/src/lib/play-factory/__tests__/band-stock.test.ts
import { describe, expect, it } from 'vitest'
import { bandStock, bandsOf, devOpenOf, isWordless, walkUnmet, narrationSets, narrationStateOf, unmet, type StockBook } from '../band-stock'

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
  it('보완 1 — 또렷한 벌이 모든 문장에 있으면 열린다(이야기 벌은 조건 아님), 일부 문장만이면 세지 않는다', () => {
    expect(unmet(book({ narration: { sentences: 4, clearDone: 4, storyDone: 0 } }), 'dev')).toEqual([])
    expect(unmet(book({ narration: { sentences: 4, clearDone: 4, storyDone: 0 } }), 'prod')).toEqual([])
    expect(unmet(book({ narration: { sentences: 4, clearDone: 3, storyDone: 4 } }), 'dev')).toEqual(['narration'])
    expect(unmet(book({ narration: null }), 'dev')).toEqual(['narration'])
    expect(narrationSets({ sentences: 4, clearDone: 4, storyDone: 0 })).toEqual(['clear'])
    expect(narrationSets({ sentences: 4, clearDone: 4, storyDone: 4 })).toEqual(['clear', 'story'])
    expect(narrationSets({ sentences: 4, clearDone: 3, storyDone: 4 })).toEqual([])
  })
  it('보완 2 — 서로 다른 계열 AI 둘의 일치는 개발에서만 쓰임 판정으로 센다', () => {
    const draft = { read: { status: 'draft', bands: ['1-2'] }, drafted_at: 'd1' }
    const agreed = (judges: string[], drafted = 'd1') => book({ usage: { ...draft, ai_agreement: { kind: 'ai_review', judges: judges.map((model) => ({ model, at: 't' })), entries: { read: { bands: ['1-2'] } }, drafted_at: drafted, at: 't' } } as unknown as StockBook['usage'] })
    expect(unmet(agreed(['claude-opus-5-5', 'gpt-6-codex']), 'dev')).toEqual([])
    expect(unmet(agreed(['claude-opus-5-5', 'gpt-6-codex']), 'prod')).toEqual(['usage'])
    expect(unmet(agreed(['claude-opus-5-5', 'claude-sonnet-5-5']), 'dev')).toEqual(['usage'])
    expect(unmet(agreed(['claude-opus-5-5', 'gpt-6-codex'], 'd0'), 'dev')).toEqual(['usage'])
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
    book({ bookId: 'b2', title: 'Partial', narration: { sentences: 4, clearDone: 2, storyDone: 4 } }),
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
  it('가장 모자란 구간은 차이가 가장 큰 곳(참고), 채울 구간은 가 → 나 → 다 → 라 차례의 첫 모자란 곳', () => {
    expect(s.worst).toBe('ra_sea')
    expect(s.focus).toBe('ga')
    expect(s.candidates.map((c) => c.bookId)).toEqual(['b2'])
    expect(s.candidates[0].narrationLeft).toBe(2)
  })
  it('후보는 막힌 조건이 적고 남은 낭독이 적은 책부터', () => {
    const u = bandStock([book({ bookId: 'y', title: 'Y', island: 1, status: 'draft', narration: { sentences: 3, clearDone: 1, storyDone: 0 } }), book({ bookId: 'x', title: 'X', island: 1, status: 'draft', narration: null })])
    expect(u.focus).toBe('ga')
    expect(u.candidates.map((c) => c.bookId)).toEqual(['y', 'x'])
    expect(u.candidates[0].narrationLeft).toBe(2)
  })
  it('글 없는 책은 그림 산책으로 따로 — 읽어 줄 책 줄·막힘·후보에 넣지 않고 낭독 없이도 열린다', () => {
    const w = bandStock([
      book({ bookId: 'w1', title: 'Walk', island: 1, wordCount: 0, narration: null }),
      book({ bookId: 'w2', title: 'WalkDraft', island: 1, wordCount: 0, narration: null, status: 'draft' }),
    ])
    const ga = w.rows.find((r) => r.def.key === 'ga')!
    expect([ga.prod, ga.dev, ga.draft]).toEqual([0, 0, 0])
    expect(ga.walk).toEqual({ prod: 1, dev: 1, total: 2 })
    expect(ga.blocked.narration).toBe(0)
    expect(w.candidates).toEqual([])
    expect(isWordless(book({ wordCount: 0 }))).toBe(true)
    expect(walkUnmet(book({ wordCount: 0, narration: null }), 'prod')).toEqual([])
  })
})

describe('narrationStateOf', () => {
  it('연출표 문장이 「모든 문장」 — 클립 없는 문장은 미통과', () => {
    const e = { narration_v2: { direction: { sentences: [{ id: 'p01s1' }, { id: 'p01s2' }, { id: 'p02s1' }] }, sentences: [{ id: 'p01s1', clear: clip, story: clip }, { id: 'p01s2', clear: clip }] } }
    expect(narrationStateOf(e)).toEqual({ sentences: 3, clearDone: 2, storyDone: 1 })
  })
  it('되풀이 문장은 원 문장 클립으로 센다', () => {
    const e = { narration_v2: { direction: { sentences: [{ id: 'a' }, { id: 'b', refrain_of: 'a' }, { id: 'c', refrain_of: 'x' }] }, sentences: [{ id: 'a', clear: clip }] } }
    expect(narrationStateOf(e)).toEqual({ sentences: 3, clearDone: 2, storyDone: 0 })
  })
  it('해시가 없는 클립은 통과가 아니다 · 칸이 없으면 null', () => {
    expect(narrationStateOf({ narration_v2: { sentences: [{ id: 'a', clear: { url: 'u', seconds: 1 } }] } })).toEqual({ sentences: 1, clearDone: 0, storyDone: 0 })
    expect(narrationStateOf({})).toBeNull()
  })
})

describe('devOpenOf — 개발에서 열리는 책(계약 판 10 §27)', () => {
  it('글 있는 책은 읽어 줄 책(조건 넷), 글 없는 책은 낭독 없이 그림 산책으로', () => {
    const open = devOpenOf([
      book({ bookId: 'r', title: 'Read' }),
      book({ bookId: 'w', title: 'Walk', wordCount: 0, narration: null }),
      book({ bookId: 'x', title: 'NoNarr', narration: null }),
      book({ bookId: 'g', title: 'WalkGate', wordCount: 0, narration: null, status: 'draft', release: undefined }),
    ])
    expect(open.map((b) => [b.bookId, b.kind])).toEqual([['r', 'read_aloud'], ['w', 'picture_walk']])
  })
})

describe('계약 판 11 — 개발 열림은 읽어 줄 책·그림 산책 관문 + 그 관문의 개발 발행', () => {
  const draft = book({ status: 'draft', release: 'dev' })
  it('관문 통과 + dev_gates 에 그 관문이면 열린다(이끎 관문 없이)', () => {
    expect(unmet({ ...draft, open: { kind: 'read_aloud', ok: true, reasons: [] }, devGates: ['read_aloud'] }, 'dev')).toEqual([])
  })
  it('옛 이끎 관문 발행(dev_gates 칸 없음 = guide)만으로는 읽어 줄 책으로 세지 않는다', () => {
    expect(unmet({ ...draft, open: { kind: 'read_aloud', ok: false, reasons: ['question.none', 'text_picture'] }, devGates: ['guide'] }, 'dev')).toEqual(['question', 'text_picture', 'gate'])
  })
  it('관문은 통과했지만 아직 개발 발행 전이면 gate 하나만 남는다', () => {
    expect(unmet({ ...draft, release: 'prod', open: { kind: 'read_aloud', ok: true, reasons: [] }, devGates: [] }, 'dev')).toEqual(['gate'])
  })
  it('그림 산책은 그림 산책 관문으로 — 낭독 없이', () => {
    const w = { ...draft, wordCount: 0, narration: null, open: { kind: 'picture_walk' as const, ok: true, reasons: [] }, devGates: ['picture_walk' as const] }
    expect(walkUnmet(w, 'dev')).toEqual([])
    expect(devOpenOf([w])[0].kind).toBe('picture_walk')
    expect(walkUnmet({ ...w, open: { kind: 'picture_walk', ok: false, reasons: ['walk.ai_agree'] } }, 'dev')).toEqual(['walk_points'])
  })
  it('운영 열림은 옛 조건 넷 그대로(새 관문이 운영을 느슨하게 하지 않는다)', () => {
    expect(unmet({ ...draft, open: { kind: 'read_aloud', ok: true, reasons: [] }, devGates: ['read_aloud'] }, 'prod')).toEqual(['gate'])
  })
})
