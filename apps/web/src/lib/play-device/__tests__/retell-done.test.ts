// apps/web/src/lib/play-device/__tests__/retell-done.test.ts
// @vitest-environment happy-dom
// 보완 10.3 기기 저장: {bookId, steps, skipped, at} 만 · 같은 책은 한 번 · 꼴이 틀린 값은 버림 · 저장소가 막혀도 이번 실행에서는 기억.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseRetellDone, readRetellDone, resetRetellMemory, retellDoneFor, RETELL_DONE_LIMIT, saveRetellDone } from '../retell-done'

const AT = '2026-12-25T01:00:00.000Z'
afterEach(() => { localStorage.clear(); resetRetellMemory(); vi.restoreAllMocks() })

describe('retell-done (device only)', () => {
  it('saves one record per book and keeps only the four fields', () => {
    expect(saveRetellDone('kid-1', { bookId: 'book-a', steps: 3, skipped: false, at: AT })).toBe(true)
    expect(saveRetellDone('kid-1', { bookId: 'book-a', steps: 1, skipped: true, at: AT })).toBe(false)
    expect(readRetellDone('kid-1')).toEqual([{ bookId: 'book-a', steps: 3, skipped: false, at: AT }])
    expect(retellDoneFor('kid-1', 'book-a')).toBe(true)
    expect(retellDoneFor('kid-1', 'book-b')).toBe(false)
    expect(retellDoneFor('kid-2', 'book-a')).toBe(false)
    expect(Object.keys(JSON.parse(localStorage.getItem('everyen-play-retell-done:v1:kid-1')!)[0]).sort()).toEqual(['at', 'bookId', 'skipped', 'steps'])
  })

  it('refuses bad shapes and drops them when reading', () => {
    expect(saveRetellDone('kid-1', { bookId: 'bad id!', steps: 1, skipped: false, at: AT })).toBe(false)
    expect(saveRetellDone('kid-1', { bookId: 'b', steps: 4, skipped: false, at: AT })).toBe(false)
    expect(saveRetellDone('kid-1', { bookId: 'b', steps: 1, skipped: false, at: 'yesterday' })).toBe(false)
    expect(parseRetellDone('not json')).toEqual([])
    expect(parseRetellDone(JSON.stringify([{ bookId: 'b', steps: 1, skipped: false, at: AT, spoken: 'secret' }, { bookId: 'b', steps: 2, skipped: true, at: AT }, { nope: 1 }])))
      .toEqual([{ bookId: 'b', steps: 1, skipped: false, at: AT }])
  })

  it('keeps at most the newest RETELL_DONE_LIMIT books', () => {
    for (let i = 0; i < RETELL_DONE_LIMIT + 5; i++) saveRetellDone('kid-1', { bookId: `b-${i}`, steps: 1, skipped: false, at: AT })
    const list = readRetellDone('kid-1')
    expect(list).toHaveLength(RETELL_DONE_LIMIT)
    expect(list[0].bookId).toBe('b-5')
  })

  it('blocked storage: remembered for this run only', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(saveRetellDone('kid-1', { bookId: 'book-a', steps: 0, skipped: true, at: AT })).toBe(true)
    expect(retellDoneFor('kid-1', 'book-a')).toBe(true)
    expect(localStorage.getItem('everyen-play-retell-done:v1:kid-1')).toBeNull()
  })
})
