// apps/web/src/lib/play-content/__tests__/companion-mood.test.ts
import { describe, expect, it } from 'vitest'
import { companionMood, isNight, MOOD_BUBBLE, type CompanionMoodInput } from '../companion-mood'

const base: CompanionMoodInput = { careMood: 0, playedToday: false, snackToday: false, recent: null, levelledUp: false, hour: 9 }
const at = (patch: Partial<CompanionMoodInput>) => companionMood({ ...base, ...patch })

describe('동료 표정 상태', () => {
  it('단계 오름·방금 놀기는 신남, 방금 먹기는 기분 좋음', () => {
    expect(at({ levelledUp: true, hour: 23 })).toBe('excited')
    expect(at({ recent: 'toy' })).toBe('excited')
    expect(at({ recent: 'snack', hour: 23 })).toBe('happy')
  })
  it('밤이고 오늘 놀지 않았으면 졸림, 놀았으면 졸리지 않다', () => {
    expect(at({ hour: 22 })).toBe('sleepy')
    expect(at({ hour: 3 })).toBe('sleepy')
    expect(at({ hour: 22, playedToday: true })).toBe('happy')
  })
  it('낮에 오늘 간식이 없으면 가벼운 배고픔 — 오전에는 아니다', () => {
    expect(at({ hour: 14 })).toBe('hungry')
    expect(at({ hour: 14, playedToday: true })).toBe('hungry')
    expect(at({ hour: 9 })).toBe('calm')
    expect(at({ hour: 14, snackToday: true })).toBe('calm')
    expect(at({ hour: 14, snackToday: true, playedToday: true })).toBe('happy')
  })
  it('돌봄 기분이 높으면 기분 좋음', () => {
    expect(at({ hour: 14, careMood: 2 })).toBe('happy')
    expect(at({ careMood: 1, snackToday: true })).toBe('happy')
  })
  it('배고픔 문구는 벌·슬픔 말이 아니다, 이모지 없음', () => {
    for (const text of Object.values(MOOD_BUBBLE)) {
      expect(text).not.toMatch(/슬퍼|배고파 죽|아파|잃|\p{Extended_Pictographic}/u)
    }
  })
  it('밤 판정 경계', () => {
    expect(isNight(21)).toBe(true)
    expect(isNight(5)).toBe(true)
    expect(isNight(6)).toBe(false)
    expect(isNight(20)).toBe(false)
  })
})
