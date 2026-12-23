// apps/web/src/components/kids/__tests__/play-reading-amount-ui.test.ts
// 보호자 주간 리포트의 읽은 양 줄과 아이 나무의 이정표 글 — 재촉·목표·남은 수가 없는지.
import { describe, expect, it } from 'vitest'
import { readingRows, walkCounts, walkOnlyNote } from '../PlayWeeklyReport'
import { milestoneLabel } from '../PlayReadShelf'

const totals = (books: number, alone: number, words: number, seconds: number, rereads = 0) => ({ books, rereads, byWay: { alone, together: books - alone, aloud: 0 }, words, listenedSeconds: seconds })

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
  it('책이 없으면 비율 줄을 그리지 않는다(10차 — 「기록 없음」이 모자람처럼 읽혔다)', () => {
    const rows = readingRows({ week: totals(0, 0, 0, 0), before: totals(0, 0, 0, 0) })!
    expect(rows.lastWeek.map(row => row.label)).toEqual(['읽은 책', '읽은 낱말', '들은 시간'])
    expect(JSON.stringify(rows)).not.toMatch(/남았|목표|더 읽으면|다른 아이|기록 없음/)
  })
})

describe('다시 읽은 책(12차)', () => {
  it('있을 때만 「읽은 책」 바로 아래 따로 한 줄 — 읽은 책 수에는 넣지 않는다', () => {
    const rows = readingRows({ week: totals(2, 0, 0, 300, 3), before: totals(1, 0, 0, 200) })!
    expect(rows.lastWeek.map(row => row.label).slice(0, 2)).toEqual(['읽은 책', '다시 읽은 책'])
    expect(rows.lastWeek[0].value).toBe('2권')
    expect(rows.lastWeek[1]).toMatchObject({ value: '3권', note: null })
    expect(readingRows({ week: totals(2, 0, 0, 300), before: totals(1, 0, 0, 200) })!.lastWeek.some(row => row.label === '다시 읽은 책')).toBe(false)
  })
  it('다시 읽기만 한 주: 비교·칸은 그대로, 그림 산책만 한 줄은 쓰지 않는다', () => {
    const reading = { week: totals(0, 0, 0, 120, 2), before: totals(0, 0, 0, 0) }
    expect(readingRows(reading)!.lastWeek.find(row => row.label === '다시 읽은 책')?.value).toBe('2권')
    expect(walkOnlyNote(reading, { lastWeek: 1, thisWeek: 0 })).toBeNull()
  })
})

describe('읽어 준 책 0 · 그림 산책 n(10차)', () => {
  const reading = { now: totals(0, 0, 0, 0), week: totals(0, 0, 0, 0), before: totals(0, 0, 0, 0) }
  const report = { lastWeek: { from: '2026-12-14', to: '2026-12-20' }, today: { from: '2026-12-23', to: '2026-12-23' } } as unknown as Parameters<typeof walkCounts>[1]
  const seen = [
    { bookId: 'red-string', at: '2026-12-22T03:00:00Z', childId: 'na' },
    { bookId: 'red-string', at: '2026-12-22T05:00:00Z', childId: 'na' }, // 같은 날 같은 책은 한 번
    { bookId: 'dogs-day', at: '2026-12-23T01:00:00Z', childId: 'na' },
    { bookId: 'my-street', at: '2026-12-16T01:00:00Z', childId: 'na' },
    { bookId: 'josias', at: '2026-12-22T01:00:00Z', childId: 'sibling' }, // 형제 기록은 세지 않는다
    { bookId: 'abcd', at: '2026-12-22T01:00:00Z' }, // 아이를 모르는 옛 줄도 세지 않는다
  ]
  it('그림 산책 줄을 기간별로, 이 아이 것만 센다', () => {
    const walks = walkCounts('na', report, seen)!
    expect(walks).toEqual({ lastWeek: 1, thisWeek: 2 })
    const rows = readingRows(reading, walks)!
    expect(rows.thisWeek!.find(row => row.label === '그림 산책')).toMatchObject({ value: '2권', detail: '글 없는 그림책 · 이 기기에서 본 것만' })
    expect(rows.thisWeek!.find(row => row.label === '읽은 책')).toMatchObject({ value: '0권', detail: null })
    expect(walkCounts(null, report, seen)).toBeNull()
  })
  it('읽어 준 책이 없을 때의 한 줄은 재촉·모자람 없이 지금 하는 것과 열리는 때만', () => {
    const note = walkOnlyNote(reading, { lastWeek: 1, thisWeek: 2 })!
    expect(note).toContain('그림 산책')
    expect(note).not.toMatch(/아직|못|부족|모자|늦|서둘|더 해|해야|목표|남았|다른 아이|!/)
    // 읽어 준 책이 있거나 그림 산책도 없으면 그리지 않는다.
    expect(walkOnlyNote({ ...reading, week: totals(1, 0, 0, 60) }, { lastWeek: 1, thisWeek: 0 })).toBeNull()
    expect(walkOnlyNote(reading, { lastWeek: 0, thisWeek: 0 })).toBeNull()
    expect(walkOnlyNote(reading, null)).toBeNull()
  })
})

describe('이정표 글', () => {
  it('영어 표시와 한국어 화면 읽기, 남은 수 없음', () => {
    expect(milestoneLabel(1000)).toEqual({ en: '1,000 words', ko: '읽은 낱말 천 개를 지났어요' })
    expect(milestoneLabel(100000).ko).toBe('읽은 낱말 십만 개를 지났어요')
  })
})
