// apps/web/src/components/hub-band/__tests__/line-text.test.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { loadLineText } from '../line-text'

type Row = { id: string; title: string; readable_from_v: number; age_band: string }

function fakeDb(rows: Row[], calls: Array<[number, number]>): SupabaseClient {
  const q = () => {
    let lo = -Infinity
    let hi = Infinity
    let ages: string[] = []
    const b = {
      select: () => b,
      eq: () => b,
      in: (_c: string, v: string[]) => ((ages = v), b),
      gte: (_c: string, v: number) => ((lo = v), b),
      lte: (_c: string, v: number) => ((hi = v), b),
      order: () => b,
      limit: async () => {
        calls.push([lo, hi])
        const data = rows
          .filter((r) => ages.includes(r.age_band) && r.readable_from_v >= lo && r.readable_from_v <= hi)
          .sort((a, c) => a.readable_from_v - c.readable_from_v || a.title.localeCompare(c.title))
        return { data, error: null }
      },
    }
    return b
  }
  return { from: q } as unknown as SupabaseClient
}

describe('loadLineText (6막 결함 #5 한 줄 책)', () => {
  it('미취학 흔한 칸(V0~V1)의 kids 글을 연다', async () => {
    const calls: Array<[number, number]> = []
    const t = await loadLineText(
      fakeDb(
        [
          { id: 'a', title: 'Rain Day', readable_from_v: 1, age_band: 'kids' },
          { id: 'b', title: 'Bath Time', readable_from_v: 1, age_band: 'kids' },
          { id: 'c', title: 'Adult', readable_from_v: 0, age_band: 'adult' },
        ],
        calls,
      ),
      'preschool',
    )
    expect(t).toEqual({ id: 'b', title: 'Bath Time', level: 1, href: '/library/scripts/b' })
    expect(calls).toEqual([[0, 1]])
  })
  it('흔한 칸에 없으면 구간 전체(V0~V2)로 넓힌다 · 그래도 없으면 null', async () => {
    const calls: Array<[number, number]> = []
    const t = await loadLineText(fakeDb([{ id: 'x', title: 'Ten Seeds', readable_from_v: 2, age_band: 'kids' }], calls), 'preschool')
    expect(t?.href).toBe('/library/scripts/x')
    expect(calls).toEqual([[0, 1], [0, 2]])
    expect(await loadLineText(fakeDb([], []), 'preschool')).toBeNull()
  })
})
