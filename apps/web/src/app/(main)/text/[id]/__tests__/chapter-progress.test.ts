// apps/web/src/app/(main)/text/[id]/__tests__/chapter-progress.test.ts
// 진척률은 DB done_chapters 와 같은 집합(completed · conquered · extracted)을 완료로 센다(25f72ef9d 회귀).
import { describe, expect, it } from 'vitest'
import { DONE_CHAPTER_STATUSES, chapterProgressPercent } from '../chapter-progress'

const ch = (textId: string, status: string) => ({ textId, status })

describe('chapterProgressPercent', () => {
  it('completed · conquered · extracted 를 모두 완료로 센다', () => {
    const chapters = [ch('a', 'completed'), ch('b', 'conquered'), ch('c', 'extracted'), ch('d', 'locked')]
    expect(chapterProgressPercent(chapters, 'd', 'locked')).toBe(75)
  })
  it.each(['completed', 'conquered', 'extracted'])('%s 단독도 완료로 센다', (s) => {
    expect(DONE_CHAPTER_STATUSES.has(s)).toBe(true)
    expect(chapterProgressPercent([ch('a', s), ch('b', 'locked')], 'b', 'locked')).toBe(50)
  })
  it('in_progress · available 등은 완료가 아니다', () => {
    for (const s of ['in_progress', 'available', 'locked', 'unlocked']) expect(DONE_CHAPTER_STATUSES.has(s)).toBe(false)
  })
  it('지금 챕터가 in_progress 면 0.5 를 더한다 · 목록에 없으면 더하지 않는다', () => {
    const chapters = [ch('a', 'conquered'), ch('b', 'in_progress')]
    expect(chapterProgressPercent(chapters, 'b', 'in_progress')).toBe(75)
    expect(chapterProgressPercent(chapters, 'zzz', 'in_progress')).toBe(50)
  })
  it('챕터가 없으면 0', () => {
    expect(chapterProgressPercent([], 'a', 'in_progress')).toBe(0)
  })
})
