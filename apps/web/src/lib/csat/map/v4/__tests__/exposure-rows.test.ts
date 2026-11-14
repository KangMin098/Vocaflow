// apps/web/src/lib/csat/map/v4/__tests__/exposure-rows.test.ts
//
// 해설 열람 원장은 끝까지 읽는다 — API 가 한 번에 1,000행까지만 주는데 한 번만 읽으면 그 뒤 기록이 조용히 빠진다
// (2026-11-14 화면 확인: 시험 답안을 넣은 계정 1,012행 → 「오늘 할 일」 오류 · 「안 본 문항」 후보 잘림).
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { loadExposureRows } from '../past-item-load'

const row = (i: number) => ({ item_ref: `E#${i}`, kind: 'answer_direct', source: 'theater', received_at: `2026-11-01T00:00:${String(i % 60).padStart(2, '0')}Z`, clock_suspect: false, analysis_version: null })

function fakeDb(total: number, fail: { code?: string } | null = null, bad = false) {
  const ranges: [number, number][] = []
  const builder: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'order']) builder[m] = () => builder
  builder.range = async (from: number, to: number) => {
    ranges.push([from, to])
    if (fail) return { data: null, error: fail }
    const data = Array.from({ length: Math.max(0, Math.min(to + 1, total) - from) }, (_, k) => (bad && from + k === 3 ? { ...row(3), kind: 'unknown_kind' } : row(from + k)))
    return { data, error: null }
  }
  return { db: { from: () => builder } as unknown as SupabaseClient, ranges }
}

describe('해설 열람 원장 읽기', () => {
  it('1,000행을 넘으면 다음 쪽까지 읽는다', async () => {
    const { db, ranges } = fakeDb(1012)
    const rows = await loadExposureRows(db, 'u')
    expect(rows).toHaveLength(1012)
    expect(ranges).toEqual([[0, 999], [1000, 1999]])
    expect(rows?.[1011]).toMatchObject({ itemRef: 'E#1011', kind: 'answer_direct' })
  })
  it('딱 1,000행이면 한 쪽 더 물어 끝을 확인한다', async () => {
    const { db, ranges } = fakeDb(1000)
    expect(await loadExposureRows(db, 'u')).toHaveLength(1000)
    expect(ranges).toHaveLength(2)
  })
  it('표가 없으면 빈 원장 · 그 밖의 오류 · 모양이 어긋난 행은 null(일부만 읽은 원장을 쓰지 않는다)', async () => {
    expect(await loadExposureRows(fakeDb(0, { code: '42P01' }).db, 'u')).toEqual([])
    expect(await loadExposureRows(fakeDb(0, { code: '57014' }).db, 'u')).toBeNull()
    expect(await loadExposureRows(fakeDb(10, null, true).db, 'u')).toBeNull()
  })
})
