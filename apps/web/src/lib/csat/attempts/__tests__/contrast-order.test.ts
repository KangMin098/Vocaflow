// apps/web/src/lib/csat/attempts/__tests__/contrast-order.test.ts
import { describe, expect, it } from 'vitest'

import { contrastOrder } from '../contrast-order'

const base = { skipped: false, choice: 2, correct: false, answer: 3, mainDistractor: 5 }

describe('contrastOrder', () => {
  it('틀렸을 때 — 내가 고른 선지 → 정답 근거 → 많이 고른 오답 → 나머지 접음', () => {
    expect(contrastOrder(base)).toEqual({ open: [{ kind: 'mine', n: 2 }, { kind: 'answer', n: 3 }, { kind: 'main', n: 5 }], folded: [1, 4] })
  })
  it('틀렸을 때 — 많이 고른 오답이 내 선택과 같으면 생략', () => {
    expect(contrastOrder({ ...base, mainDistractor: 2 })).toEqual({ open: [{ kind: 'mine', n: 2 }, { kind: 'answer', n: 3 }], folded: [1, 4, 5] })
  })
  it('맞혔을 때 — 근거 일치 여부 → 많이 고른 오답 → 나머지 접음', () => {
    expect(contrastOrder({ ...base, choice: 3, correct: true })).toEqual({ open: [{ kind: 'evidence', n: 3 }, { kind: 'main', n: 5 }], folded: [1, 2, 4] })
  })
  it('건너뛰었을 때 — 정답 근거 → 많이 고른 오답 → 나머지 접음', () => {
    expect(contrastOrder({ skipped: true, choice: null, correct: null, answer: 3, mainDistractor: 5 })).toEqual({ open: [{ kind: 'answer', n: 3 }, { kind: 'main', n: 5 }], folded: [1, 2, 4] })
  })
  it('통계가 없으면 많이 고른 오답 없이 동작한다', () => {
    expect(contrastOrder({ ...base, mainDistractor: null })).toEqual({ open: [{ kind: 'mine', n: 2 }, { kind: 'answer', n: 3 }], folded: [1, 4, 5] })
    expect(contrastOrder({ skipped: true, choice: null, correct: null, answer: 3, mainDistractor: null })).toEqual({ open: [{ kind: 'answer', n: 3 }], folded: [1, 2, 4, 5] })
  })
  it('많이 고른 오답이 정답 번호 · 범위 밖이면 버린다', () => {
    expect(contrastOrder({ ...base, mainDistractor: 3 }).open).toEqual([{ kind: 'mine', n: 2 }, { kind: 'answer', n: 3 }])
    expect(contrastOrder({ ...base, mainDistractor: 9 }).open).toHaveLength(2)
  })
  it('정답을 모르면 블록이 없다 · 접힌 것과 펼친 것은 겹치지 않고 정답은 접히지 않는다', () => {
    expect(contrastOrder({ ...base, answer: null })).toEqual({ open: [], folded: [] })
    for (const choice of [1, 2, 4, 5]) for (const main of [null, 1, 2, 4, 5]) {
      const o = contrastOrder({ ...base, choice, mainDistractor: main })
      const openNs = o.open.map((b) => b.n)
      expect(new Set([...openNs, ...o.folded]).size).toBe(openNs.length + o.folded.length)
      expect(o.folded).not.toContain(3)
      expect([...new Set([...openNs, ...o.folded])].sort()).toEqual([1, 2, 3, 4, 5])
    }
  })
})
