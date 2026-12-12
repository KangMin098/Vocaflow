// apps/web/src/lib/learner/__tests__/record-ladder.test.ts
import { describe, expect, it } from 'vitest'

import { buildRecordLadder, countArticlesRead, countBooksRead } from '../record-ladder'

describe('buildRecordLadder', () => {
  it('미진단이면 열두 칸 모두 ahead · 날짜 없음', () => {
    const r = buildRecordLadder(null, [])
    expect(r).toHaveLength(12)
    expect(r.every((x) => x.state === 'ahead' && x.reachedOn === null)).toBe(true)
  })

  it('기록이 없으면 현재 칸 이하가 지나온 칸 · 날짜는 null', () => {
    const r = buildRecordLadder(3, null)
    expect(r.slice(0, 3).map((x) => x.state)).toEqual(['passed', 'passed', 'passed'])
    expect(r[3]!.state).toBe('current')
    expect(r[4]!.state).toBe('ahead')
    expect(r.every((x) => x.reachedOn === null)).toBe(true)
  })

  it('기록이 있으면 도착 칸의 첫 날짜(KST)를 쓰고 건너뛴 칸은 skipped', () => {
    const r = buildRecordLadder(5, [
      { from_level: 2, to_level: 4, created_at: '2026-11-01T16:00:00Z' },
      { from_level: 4, to_level: 5, created_at: '2026-12-01T01:00:00Z' },
      { from_level: 4, to_level: 5, created_at: '2026-12-03T01:00:00Z' },
    ])
    expect(r[2]!.state).toBe('passed')
    expect(r[3]!.state).toBe('skipped')
    expect(r[4]).toEqual({ level: 4, state: 'passed', reachedOn: '2026-11-02' })
    expect(r[5]).toEqual({ level: 5, state: 'current', reachedOn: '2026-12-01' })
    expect(r[0]!.state).toBe('skipped')
  })

  it('잘못된 날짜는 무시한다', () => {
    const r = buildRecordLadder(1, [{ from_level: 0, to_level: 1, created_at: 'x' }])
    expect(r[1]!.reachedOn).toBeNull()
  })
})

describe('counts', () => {
  it('서로 다른 책 중 진도 > 0 만 센다', () => {
    expect(
      countBooksRead([
        { library_book_id: 'a', progress_percent: 10 },
        { library_book_id: 'a', progress_percent: 100 },
        { library_book_id: 'b', progress_percent: 0 },
        { library_book_id: null, progress_percent: 50 },
      ]),
    ).toBe(1)
  })
  it('서로 다른 글을 센다', () => {
    expect(countArticlesRead([{ article_id: 'x' }, { article_id: 'x' }, { article_id: 'y' }, { article_id: null }])).toBe(2)
  })
})
