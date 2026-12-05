// apps/web/src/lib/csat/map/v5/__tests__/past-rounds.test.ts
import { describe, expect, it } from 'vitest'
import { pastRoundTimesOf } from '../past-rounds'
import { roundsOf } from '@/components/csat/goal/v2/PastRoads'

const rec = (takenAt: string, kind = 'exam', track = 'kice3') => ({ kind, takenAt, track, items: [] }) as never
const view = (from: string | null) => ({ basis: 'kice3', map: { window: { from } } }) as never

describe('판정 창 밖 회차 — 시각 목록만', () => {
  it('창 시작보다 앞선 같은 기준의 시험 응답지만 · 옛 → 새', () => {
    const records = [rec('2026-03-01T00:00:00Z'), rec('2025-11-01T00:00:00Z'), rec('2026-06-04T00:00:00Z'), rec('2025-12-01T00:00:00Z', 'score')]
    const out = pastRoundTimesOf(records, view('2026-06-01T00:00:00Z'))
    expect(out.map((x) => x.date)).toEqual(['2025-11-01', '2026-03-01'])
  })
  it('창이 없으면 없다', () => {
    expect(pastRoundTimesOf([rec('2025-01-01T00:00:00Z')], view(null))).toEqual([])
  })
  it('이어 붙인 회차 단추 — 옛 회차가 앞 번호, 마지막은 「지금」', () => {
    const rounds = roundsOf([{ at: 'a', date: '2025-11-01', cells: {} }, { at: 'b', date: '2026-06-04', cells: {} }, { at: 'c', date: '2026-09-03', cells: {} }])
    expect(rounds.map((r) => r.label)).toEqual(['1회 · 11.01', '2회 · 06.04', '지금'])
  })
})
