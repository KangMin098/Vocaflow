// apps/web/src/lib/play-content/__tests__/pet-diary.test.ts
import { describe, expect, it } from 'vitest'
import { cleanDiary, dayLabel, diaryEntries, recordDiaryDay, sameDiary } from '../pet-diary'
import type { PlayGrowth } from '../growth'

function growth(speak: number, read = 0): PlayGrowth {
  const s = (today: number) => ({ total: today, today, week: today })
  return { skills: { listen: s(0), speak: s(speak), read: s(read), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 1 }
}
const DEC11 = Date.UTC(2026, 11, 11) / 86_400_000

describe('함께한 일기 — 실제 놀이·돌봄 기록만', () => {
  it('날짜 표기', () => { expect(dayLabel(DEC11)).toBe('12월 11일') })
  it('오늘 기록을 남기고, 같은 날은 큰 값 유지, 오래된 날은 지운다', () => {
    let log = recordDiaryDay({}, DEC11 - 20, growth(1))
    log = recordDiaryDay(log, DEC11, growth(2))
    expect(Object.keys(log)).toEqual([String(DEC11)])
    const again = recordDiaryDay(log, DEC11, growth(1))
    expect(again[String(DEC11)].speak).toBe(2)
    expect(sameDiary(log, again)).toBe(true)
  })
  it('최근 7일만, 쉰 날은 건너뛰고, 간식 이름을 적는다', () => {
    const log = recordDiaryDay(recordDiaryDay({}, DEC11 - 2, growth(0, 3)), DEC11, growth(2))
    const entries = diaryEntries(log, [{ item: 'cookie', day: DEC11 }, { item: 'ball', day: DEC11 - 9 }], DEC11)
    expect(entries.map(e => `${e.date} · ${e.parts.join(' · ')}`)).toEqual(['12월 11일 · 말하기 2번 · 간식 별 꿀쿠키', '12월 9일 · 읽기 3번'])
    expect(entries.map(e => e.sentence)).toEqual(['말하기 2번 놀고 별 꿀쿠키을(를) 먹었어요.', '영어 놀이를 읽기 3번 했어요.'])
    expect(diaryEntries({}, [], DEC11)).toEqual([])
  })
  it('깨진 저장값은 버린다', () => {
    expect(cleanDiary('x')).toEqual({})
    expect(cleanDiary({ abc: {}, 5: { speak: 2, read: -1, listen: 'a' } })).toEqual({ 5: { listen: 0, speak: 2, read: 0, write: 0 } })
  })
})

describe('동료 1인칭 일기 — 낱말은 기록에 있을 때만', () => {
  it('낱말 기록이 없으면 낱말을 넣지 않는다', () => {
    const log = recordDiaryDay({}, DEC11, growth(2))
    const [entry] = diaryEntries(log, [{ item: 'cookie', day: DEC11 }], DEC11)
    expect(entry.voice).toBe('오늘 너랑 말하기 2번 해서 신났어! 별 꿀쿠키 고마워, 정말 맛있었어.')
    expect(entry.word).toBeUndefined()
    expect(entry.voice).not.toMatch(/「/)
  })
  it('그날 실제로 연습한 낱말이 있으면 그 낱말을 말한다', () => {
    const log = recordDiaryDay({}, DEC11, growth(0, 1), 'apple')
    const [entry] = diaryEntries(log, [], DEC11)
    expect(entry.word).toBe('apple')
    expect(entry.voice).toContain('「apple」')
    expect(recordDiaryDay(log, DEC11, growth(0, 2))[String(DEC11)].word).toBe('apple')
  })
  it('이상한 낱말 값은 버린다', () => {
    expect(cleanDiary({ 5: { speak: 1, word: '<script>' } })[5].word).toBeUndefined()
    expect(recordDiaryDay({}, DEC11, growth(1), '사과')[String(DEC11)].word).toBeUndefined()
  })
})
