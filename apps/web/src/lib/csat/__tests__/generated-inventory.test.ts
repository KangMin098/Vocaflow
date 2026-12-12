// apps/web/src/lib/csat/__tests__/generated-inventory.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { mergeGeneratedInventory } from '../generated-inventory'

const INV = {
  ok: true as const,
  cells: [{ type: 'blank_word', vLevel: 1, items: 74, explained: 70 }],
  items: 74,
  explained: 70,
  refreshedAt: '2026-12-05T00:00:00Z',
}

describe('책장 재고 = 저장 + 생성형', () => {
  it('생성형 칸을 더하고 저장 칸은 건드리지 않는다', () => {
    const out = mergeGeneratedInventory(INV, [
      { type: 'spell_blank', vLevel: 1, items: 500, explained: 500 },
    ])
    expect(out.ok && out.cells).toEqual([
      { type: 'blank_word', vLevel: 1, items: 74, explained: 70 },
      { type: 'spell_blank', vLevel: 1, items: 500, explained: 500 },
    ])
    expect(out.ok && [out.items, out.explained]).toEqual([574, 570])
    expect(INV.cells).toHaveLength(1) // 원본을 바꾸지 않는다
  })

  it('못 읽은 재고는 그대로 「못 읽음」이다', () => {
    const bad = { ok: false as const, error: 'x' }
    expect(mergeGeneratedInventory(bad, [{ type: 'rhyme', vLevel: 1, items: 1, explained: 1 }])).toBe(bad)
  })

  it('시리즈·주문 화면이 생성형을 포함한 재고를 읽는다', () => {
    for (const f of ['series-view.ts', 'order-view.ts']) {
      const src = readFileSync(resolve(__dirname, '..', f), 'utf8')
      expect(src, f).toContain('loadShelfInventory(db)')
      expect(src, f).not.toContain('loadDcpInventory(db)')
    }
  })
})
