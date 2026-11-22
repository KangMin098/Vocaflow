// apps/web/src/lib/csat/patterns/__tests__/entry-order.test.ts
import { describe, expect, it } from 'vitest'

import { orderEntry, rateBand, weakCellLinks } from '../entry-order'

describe('rateBand', () => {
  it('구간으로만 바꾼다', () => {
    expect(rateBand(0.8)).toBe('high')
    expect(rateBand(0.5)).toBe('mid')
    expect(rateBand(0.1)).toBe('low')
    expect(rateBand(null)).toBeNull()
    expect(rateBand(1.5)).toBeNull()
  })
})

describe('orderEntry', () => {
  const wrongs = [
    { no: 5, itemId: null },
    { no: 20, itemId: 'a' },
    { no: 31, itemId: 'b' },
    { no: 24, itemId: 'c' },
    { no: 40, itemId: 'd' },
  ]
  const rate = new Map([[5, 0.95], [20, 0.4], [31, 0.2], [24, 0.85], [40, 0.75]])
  const rows = orderEntry(wrongs, new Set([31]), rate)

  it('따라가 보기 → 정답률 높은 오답 → 화면 없는 문항', () => {
    expect(rows.map((r) => r.no)).toEqual([31, 24, 40, 20, 5])
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5])
  })
  it('까닭 한 줄에 정답률 숫자가 없다', () => {
    expect(rows[0].reason).toContain('따라가 볼 수 있어요')
    expect(rows[1].reason).toContain('많은 응시자가 맞힌')
    expect(rows[4].reason).toContain('화면이 아직 없는')
    for (const r of rows) expect(r.reason).not.toMatch(/\d/)
  })
  it('화면 없는 문항은 따라가 보기로 치지 않는다', () => {
    expect(orderEntry([{ no: 3, itemId: null }], new Set([3]), new Map())[0].walkable).toBe(false)
  })
  it('입력 순서와 무관', () => {
    expect(orderEntry([...wrongs].reverse(), new Set([31]), rate).map((r) => r.no)).toEqual(rows.map((r) => r.no))
  })
})

describe('weakCellLinks', () => {
  const SID = '11111111-2222-3333-4444-555555555555'
  it('다시 볼 오답이 있는 칸만 · 유형 주소 · 문항 화면 링크', () => {
    const out = weakCellLinks(
      [{ typeId: 'R-BLANK', answered: 6, correct: 2 }, { typeId: 'R-GIST', answered: 4, correct: 1 }],
      [{ typeId: 'R-BLANK', itemId: '2026#31', no: 31, sessionId: SID, examLabel: '2026 수능' }, { typeId: 'R-BLANK', itemId: null, no: 32, sessionId: SID }, { typeId: 'R-GIST', itemId: null, no: 22, sessionId: SID }],
      '/csat/diagnosis',
    )
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ typeId: 'R-BLANK', wrongWithScreen: 1, href: '/csat/diagnosis?tab=records&view=wrong&type=R-BLANK' })
    expect(out[0].items).toHaveLength(1)
    expect(out[0].items[0].href).toMatch(/^\/csat\/item\/.+\?dx=/)
    expect(out[0].items[0].label).toBe('2026 수능 31번')
  })
  it('칸은 실제 오답 유형에서 — 최소 문항 수에 못 미친 유형도 오답이 있으면 뜬다 · 오답 많은 순', () => {
    const out = weakCellLinks(
      [{ typeId: 'R-BLANK', answered: 6, correct: 5 }],
      [
        { typeId: 'R-PURPOSE', itemId: 'a', no: 18, sessionId: SID },
        { typeId: 'R-BLANK', itemId: 'b', no: 33, sessionId: SID },
        { typeId: 'R-LONG', itemId: 'c', no: 41, sessionId: SID },
        { typeId: 'R-LONG', itemId: 'd', no: 42, sessionId: SID },
      ],
      '/csat/diagnosis',
    )
    expect(out.map((c) => c.typeId)).toEqual(['R-LONG', 'R-BLANK', 'R-PURPOSE'])
    expect(out[0].wrongWithScreen).toBe(2)
  })
})
