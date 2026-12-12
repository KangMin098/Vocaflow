// apps/web/src/components/csat/goal/v2/__tests__/firstGoal.test.ts
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { firstGoalBody } from '../firstGoal'
import { kstDayOf, nextSuneungDate } from '@/lib/csat/suneung-dates'

describe('다음 수능일', () => {
  it('오늘 이후 가장 가까운 시행일', () => {
    expect(nextSuneungDate('2026-06-01')).toBe('2026-11-19')
    expect(nextSuneungDate('2026-12-05')).toBe('2027-11-18')
    expect(nextSuneungDate('2027-11-19')).toBe('2028-11-16')
  })
  it('목록 밖의 해는 지어내지 않는다', () => {
    expect(nextSuneungDate('2028-11-17')).toBeNull()
    expect(nextSuneungDate('nope')).toBeNull()
  })
  it('한국 날짜로 읽는다', () => {
    expect(kstDayOf('2026-12-04T16:00:00Z')).toBe('2026-12-05')
  })
})

describe('처음 화면 목표 본문', () => {
  const asOf = '2026-12-05T03:00:00Z'
  it('고3 · 수능 + 등급 → 등급 · 다음 수능일 · 주간 시간 없음', () => {
    const b = firstGoalBody('kice3', 2, asOf)
    expect(b).toEqual({ target: 80, grade: 2, exam: 'suneung', date: '2027-11-18' })
    expect(b).not.toHaveProperty('budget')
  })
  it('등급을 안 고르면 · 고1 · 고2 기준이면 · 목록 밖이면 null', () => {
    expect(firstGoalBody('kice3', null, asOf)).toBeNull()
    const other = (['hak2', 'hak1'] as const)
    for (const b of other) expect(firstGoalBody(b as never, 2, asOf)).toBeNull()
    expect(firstGoalBody('kice3', 2, '2029-01-01T00:00:00Z')).toBeNull()
  })
  it('미리보기에서는 저장 경로를 타지 않는다(소스)', () => {
    const src = readFileSync(join(__dirname, '..', '..', 'GoalReachScreen.tsx'), 'utf8')
    const start = src.slice(src.indexOf('const startFirst'), src.indexOf('const slimHead'))
    expect(start.indexOf('if (previewFirst)')).toBeLessThan(start.indexOf('firstGoalBody'))
    expect(start).toContain("'/api/csat/diagnosis/map/goal', 'PUT'")
  })
})
