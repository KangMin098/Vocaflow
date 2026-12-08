// apps/web/src/app/kids/_data/__tests__/missions.test.ts
import { describe, expect, it } from 'vitest'
import { projectPlayMission } from '../missions'
import type { CurriculumProgress } from '../curriculum'

const receipt = (at: string | null, id = 'course'): CurriculumProgress => ({ course_id: id, revision: '1', ordinal: 0, activity_index: 6, completed_at: at })
const now = new Date('2026-12-08T03:00:00Z')

describe('Play daily mission and weekly participation footprints', () => {
  it('starts an empty Monday–Sunday goal without debt', () => {
    expect(projectPlayMission([], now)).toEqual({ available: true, from: '2026-12-07', to: '2026-12-13', asOf: now.toISOString(), todayComplete: false, completedDays: [], targetDays: 5 })
  })
  it('counts completed KST dates, not courses, revisions or repeated receipts', () => {
    const rows = [receipt('2026-12-06T15:00:00Z'), receipt('2026-12-07T01:00:00Z', 'another'), { ...receipt('2026-12-07T02:00:00Z'), revision: '2' }, receipt('2026-12-07T15:00:00Z', 'today')]
    expect(projectPlayMission(rows, now)).toMatchObject({ completedDays: ['2026-12-07', '2026-12-08'], todayComplete: true })
  })
  it('does not turn an unfinished activity into today completion', () => expect(projectPlayMission([receipt(null)], now)).toMatchObject({ completedDays: [], todayComplete: false }))
  it('ignores previous weeks and future timestamps even on the same date', () => {
    expect(projectPlayMission([receipt('2026-12-06T14:59:59Z'), receipt('2026-12-08T03:00:01Z')], now)).toMatchObject({ completedDays: [], todayComplete: false })
  })
  it('switches at KST midnight and never fills a skipped day', () => {
    const rows = [receipt('2026-12-06T15:00:00Z')]
    expect(projectPlayMission(rows, new Date('2026-12-07T14:59:59Z'))).toMatchObject({ todayComplete: true })
    expect(projectPlayMission(rows, new Date('2026-12-07T15:00:00Z'))).toMatchObject({ completedDays: ['2026-12-07'], todayComplete: false })
  })
  it('retains previous-month days in the same week', () => {
    expect(projectPlayMission([receipt('2026-11-29T15:00:00Z')], new Date('2026-12-01T03:00:00Z'))).toMatchObject({ from: '2026-11-30', to: '2026-12-06', completedDays: ['2026-11-30'] })
  })
  it('handles a year boundary and resets on the following Monday', () => {
    const rows = [receipt('2026-12-30T15:00:00Z')]
    expect(projectPlayMission(rows, new Date('2027-01-01T03:00:00Z'))).toMatchObject({ from: '2026-12-28', to: '2027-01-03', completedDays: ['2026-12-31'] })
    expect(projectPlayMission(rows, new Date('2027-01-03T15:00:00Z'))).toMatchObject({ from: '2027-01-04', completedDays: [] })
  })
  it('keeps all seven actual days while the visible goal remains five', () => {
    const rows = Array.from({ length: 7 }, (_, index) => receipt(`2026-12-${String(7 + index).padStart(2, '0')}T00:00:00+09:00`, String(index)))
    const before = structuredClone(rows)
    const result = projectPlayMission(rows, new Date('2026-12-13T03:00:00Z'))
    expect(result).toMatchObject({ targetDays: 5, todayComplete: true })
    if (result.available) expect(result.completedDays).toHaveLength(7)
    expect(rows).toEqual(before)
  })
  it.each(['invalid', ''])('reports invalid completion time %j as unavailable, not zero', at => expect(projectPlayMission([receipt(at)], now)).toEqual({ available: false }))
  it('rejects an invalid injected clock', () => expect(projectPlayMission([], new Date('invalid'))).toEqual({ available: false }))
  it('does not borrow another profile input or previous result', () => {
    expect(projectPlayMission([receipt('2026-12-08T00:00:00Z')], now)).toMatchObject({ todayComplete: true })
    expect(projectPlayMission([], now)).toMatchObject({ todayComplete: false, completedDays: [] })
  })
})
