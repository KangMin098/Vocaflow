// apps/web/src/components/kids/__tests__/play-reading-amount-ui.test.ts
// 보호자 주간 리포트의 읽은 양 줄과 아이 나무의 이정표 글 — 재촉·목표·남은 수가 없는지.
import { describe, expect, it } from 'vitest'
import { readingRows } from '../PlayWeeklyReport'
import { milestoneLabel } from '../PlayReadShelf'

const totals = (books: number, alone: number, words: number, seconds: number) => ({ books, byWay: { alone, together: books - alone, aloud: 0 }, words, listenedSeconds: seconds })

describe('주간 리포트 읽은 양', () => {
  it('기록이 없으면 칸을 그리지 않는다', () => {
    expect(readingRows(undefined)).toBeNull()
  })
  it('지난주: 그 전 주와의 차이·방식 비율 — 이번 주 값이 없으면 이번 주 칸은 없다', () => {
    const rows = readingRows({ week: totals(4, 3, 1200, 600), before: totals(2, 1, 1500, 600) })!
    expect(rows.thisWeek).toBeNull()
    expect(rows.lastWeek.map(row => [row.label, row.value, row.note])).toEqual([
      ['읽은 책', '4권', '그 전 주보다 +2권'],
      ['읽은 낱말', '1,200개', '그 전 주보다 −300개'],
      ['들은 시간', '10분', '그 전 주와 같아요'],
      ['혼자 읽은 비율', '75%', '그 전 주 50%'],
    ])
    expect(rows.lastWeek[0].detail).toBe('혼자 3 · 같이 1 · 읽어 주기 0')
  })
  it('첫 주: 이번 주 지금까지가 먼저 보이고, 지난주가 비었으면 비교 문구가 없다', () => {
    const rows = readingRows({ now: totals(1, 0, 81, 31), week: totals(0, 0, 0, 0), before: totals(0, 0, 0, 0) })!
    expect(rows.thisWeek!.map(row => [row.label, row.value, row.note])).toEqual([
      ['읽은 책', '1권', null], ['읽은 낱말', '81개', null], ['들은 시간', '1분', null], ['혼자 읽은 비율', '0%', null],
    ])
    expect(rows.lastWeek.every(row => row.note === null)).toBe(true)
  })
  it('지난주에 값이 있으면 이번 주를 지난주와 비교한다', () => {
    const rows = readingRows({ now: totals(3, 1, 300, 120), week: totals(2, 2, 200, 120), before: totals(0, 0, 0, 0) })!
    expect(rows.thisWeek!.map(row => row.note)).toEqual(['지난주보다 +1권', '지난주보다 +100개', '지난주와 같아요', '지난주 100%'])
  })
  it('책이 없으면 비율은 「기록 없음」', () => {
    const rows = readingRows({ week: totals(0, 0, 0, 0), before: totals(0, 0, 0, 0) })!
    expect(rows.lastWeek[3]).toMatchObject({ value: '기록 없음', note: null })
    expect(JSON.stringify(rows)).not.toMatch(/남았|목표|더 읽으면|다른 아이/)
  })
})

describe('이정표 글', () => {
  it('영어 표시와 한국어 화면 읽기, 남은 수 없음', () => {
    expect(milestoneLabel(1000)).toEqual({ en: '1,000 words', ko: '읽은 낱말 천 개를 지났어요' })
    expect(milestoneLabel(100000).ko).toBe('읽은 낱말 십만 개를 지났어요')
  })
})
