// apps/web/src/components/kids/__tests__/play-reading-amount-ui.test.ts
// 보호자 주간 리포트의 읽은 양 줄과 아이 나무의 이정표 글 — 재촉·목표·남은 수가 없는지.
import { describe, expect, it } from 'vitest'
import { listenedText, readingRows, walkCounts, walkOnlyNote } from '../PlayWeeklyReport'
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
      ['읽은 책', '1권', null], ['읽은 낱말', '81개', null], ['들은 시간', '31초', null], ['혼자 읽은 비율', '0%', null],
    ])
    expect(rows.lastWeek.every(row => row.note === null)).toBe(true)
  })
  it('이번 주 지금까지는 지난주에 값이 있어도 비교하지 않는다(13차 — 끝나지 않은 주의 「지난주보다 −1권」은 모자람으로 읽힌다)', () => {
    const rows = readingRows({ now: totals(0, 0, 0, 0), week: totals(1, 0, 0, 60), before: totals(0, 0, 0, 0) })!
    expect(rows.thisWeek!.map(row => row.note)).toEqual([null, null, null])
    const more = readingRows({ now: totals(3, 1, 300, 120), week: totals(2, 2, 200, 120), before: totals(0, 0, 0, 0) })!
    expect(more.thisWeek!.map(row => row.note)).toEqual([null, null, null, null])
  })
  it('책이 없으면 비율 줄을 그리지 않는다(10차 — 「기록 없음」이 모자람처럼 읽혔다)', () => {
    const rows = readingRows({ week: totals(0, 0, 0, 0), before: totals(0, 0, 0, 0) })!
    expect(rows.lastWeek.map(row => row.label)).toEqual(['읽은 책', '읽은 낱말', '들은 시간'])
    expect(JSON.stringify(rows)).not.toMatch(/남았|목표|더 읽으면|다른 아이|기록 없음/)
  })
})

describe('들은 시간 글(15차)', () => {
  it('1분이 안 되면 초로, 없으면 0분, 넘으면 분', () => {
    expect(listenedText(20)).toBe('20초')
    expect(listenedText(0)).toBe('0분')
    expect(listenedText(60)).toBe('1분')
    expect(listenedText(600)).toBe('10분')
  })
  it('읽어 주기로만 읽은 주는 혼자 읽은 비율 줄이 없다', () => {
    const aloud = { books: 1, rereads: 0, byWay: { alone: 0, together: 0, aloud: 1 }, words: 0, listenedSeconds: 20 }
    const rows = readingRows({ now: aloud, week: totals(0, 0, 0, 0), before: totals(0, 0, 0, 0) })!
    expect(rows.thisWeek!.map(row => [row.label, row.value])).toEqual([['읽은 책', '1권'], ['읽은 낱말', '0개'], ['들은 시간', '20초']])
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

describe('책 자리 문구 다시 훑기(13차) — 재촉·다른 아이 비교 없음', () => {
  // 비교는 끝난 지난주를 이 아이의 그 전 주와만 한다(「그 전 주보다 +1권」). 이번 주 지금까지는 비교하지 않는다. 다른 아이·평균·또래·목표·남은 수·서두르기는 어느 경우에도 없다.
  const NOT = /다른 (아이|친구)|친구들|평균|또래|상위|하위|순위|목표|남았|남은|더 읽으면|더 읽어|빨리|서둘|늦|부족|모자|못 했|안 했|기록 없음/
  const cases = [
    { now: totals(0, 0, 0, 0), week: totals(0, 0, 0, 0), before: totals(0, 0, 0, 0) },
    { now: totals(1, 0, 33, 60, 1), week: totals(0, 0, 0, 0), before: totals(0, 0, 0, 0) },
    { now: totals(3, 1, 300, 120, 2), week: totals(2, 2, 200, 120, 1), before: totals(4, 0, 500, 300) },
    { week: totals(0, 0, 0, 120, 2), before: totals(3, 1, 90, 60) },
  ]
  for (const [i, reading] of cases.entries()) for (const walks of [null, { lastWeek: 0, thisWeek: 0 }, { lastWeek: 2, thisWeek: 1 }]) {
    it(`경우 ${i + 1} · 그림 산책 ${walks ? walks.thisWeek + walks.lastWeek : '모름'}`, () => {
      const text = JSON.stringify([readingRows(reading, walks), walkOnlyNote(reading, walks)])
      expect(text).not.toMatch(NOT)
      // 다른 기간과의 차이 문구는 이 아이의 지난 기간만 가리킨다.
      for (const note of text.match(/[^"]*보다[^"]*/g) ?? []) expect(note).toMatch(/^그 전 주보다 /)
    })
  }
})
