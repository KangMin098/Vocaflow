// apps/web/src/lib/curriculum/__tests__/start-open.test.ts
import { describe, expect, it } from 'vitest'

import { openForRungs, openHeading, openScopeNote } from '../start-open'

describe('openForRungs (6막 결함 #4)', () => {
  it('V0 이 0이면 바로 위 첫 공급 칸을 칸 이름을 붙여 보인다', () => {
    const m = openForRungs([
      { level: 0, items: [{ label: '글', count: 0 }] },
      { level: 1, items: [{ label: '글', count: 15 }, { label: '낱말 묶음', count: 14 }, { label: '도서', count: 0 }] },
    ])
    expect(m.get(0)).toEqual([
      { label: 'V1 글', count: 15, fromLevel: 1 },
      { label: 'V1 낱말 묶음', count: 14, fromLevel: 1 },
    ])
    expect(m.get(1)).toEqual([
      { label: 'V1 칸 글', count: 15 },
      { label: 'V1 칸 낱말 묶음', count: 14 },
    ])
  })
  it('머리말 — 위 칸에서 빌려 왔으면 「이 칸」이라 하지 않는다 (6막 2차 N4)', () => {
    const m = openForRungs([
      { level: 0, items: [] },
      { level: 1, items: [{ label: '글', count: 15 }] },
    ])
    expect(openHeading(0, m.get(0) ?? null)).toBe('V0에는 아직 없어요 — 바로 위 V1에서 열린 것')
    expect(openHeading(1, m.get(1) ?? null)).toBe('이 칸에서 지금 열린 것')
    expect(openHeading(0, null)).toBe('이 칸에서 지금 열린 것')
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

describe('openScopeNote (6막 2차 #13)', () => {
  it('그 칸 하나의 수임을 밝힌다 — 빌려 온 칸이면 그 칸 이름', () => {
    expect(openScopeNote(4, [{ label: '짧은 글', count: 28 }])).toBe('V4 칸 하나에서 읽히는 수예요 — 아래 칸 자료는 세지 않았어요')
    expect(openScopeNote(0, [{ label: 'V1 글', count: 15, fromLevel: 1 }])).toBe('V1 칸 하나에서 읽히는 수예요 — 아래 칸 자료는 세지 않았어요')
    expect(openScopeNote(4, [])).toBeNull()
    expect(openScopeNote(4, null)).toBeNull()
  })
})
