// apps/web/src/lib/curriculum/__tests__/start-open.test.ts
import { describe, expect, it } from 'vitest'

import { openForRungs } from '../start-open'

describe('openForRungs (6막 결함 #4)', () => {
  it('V0 이 0이면 바로 위 첫 공급 칸을 칸 이름을 붙여 보인다', () => {
    const m = openForRungs([
      { level: 0, items: [{ label: '글', count: 0 }] },
      { level: 1, items: [{ label: '글', count: 15 }, { label: '낱말 묶음', count: 14 }, { label: '도서', count: 0 }] },
    ])
    expect(m.get(0)).toEqual([
      { label: 'V1 글', count: 15 },
      { label: 'V1 낱말 묶음', count: 14 },
    ])
    expect(m.get(1)).toEqual([
      { label: '글', count: 15 },
      { label: '낱말 묶음', count: 14 },
    ])
  })
  it('공급을 못 읽으면 null, 위 칸 어디에도 없으면 빈 목록', () => {
    const m = openForRungs([
      { level: 0, items: [] },
      { level: 1, items: null },
      { level: 2, items: [] },
    ])
    expect(m.get(0)).toEqual([])
    expect(m.get(1)).toBeNull()
    expect(m.get(2)).toEqual([])
  })
})
