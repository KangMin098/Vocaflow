// apps/web/src/app/(main)/text/[id]/__tests__/chapter-progress.test.ts
// 헤더 진척률은 읽기 완료 정의(reading-lifecycle: completed · conquered) 하나로 센다 — extracted 는 읽던 장이다.
//   한때(25f72ef9d) 삭제된 DB 뷰를 따라 extracted 를 완료로 세어 헤더만 책장·이어 읽기보다 높게 보였다.
import { describe, expect, it } from 'vitest'
import { chapterProgressPercent, isDoneChapterStatus } from '../chapter-progress'
import { isReadingDoneStatus } from '@/lib/library/reading-lifecycle'

const ch = (textId: string, status: string) => ({ textId, status })

describe('chapterProgressPercent', () => {
  it('completed · conquered 를 완료로 센다 — 정복한 장이 진척률에서 빠지지 않는다', () => {
    const chapters = [ch('a', 'completed'), ch('b', 'conquered'), ch('c', 'locked'), ch('d', 'locked')]
    expect(chapterProgressPercent(chapters, 'd', 'locked')).toBe(50)
  })
  it.each(['completed', 'conquered'])('%s 단독도 완료로 센다', (s) => {
    expect(isDoneChapterStatus(s)).toBe(true)
    expect(chapterProgressPercent([ch('a', s), ch('b', 'locked')], 'b', 'locked')).toBe(50)
  })
  it('extracted 는 완료가 아니다 — 책장 · 이어 읽기(reading-lifecycle)와 같은 집합', () => {
    expect(isDoneChapterStatus('extracted')).toBe(false)
    expect(isReadingDoneStatus('extracted')).toBe(false)
    // 5장 중 completed 3 · extracted 1: 전에는 80%, 책장과 같은 60% 여야 한다
    const chapters = [ch('a', 'completed'), ch('b', 'completed'), ch('c', 'completed'), ch('d', 'extracted'), ch('e', 'locked')]
    expect(chapterProgressPercent(chapters, 'e', 'locked')).toBe(60)
  })
  it('in_progress · available 등은 완료가 아니다', () => {
    for (const s of ['in_progress', 'available', 'locked', 'unlocked', 'not_started']) expect(isDoneChapterStatus(s)).toBe(false)
  })
  it('지금 챕터가 읽던 장(in_progress · extracted)이면 0.5 를 더한다 · 목록에 없으면 더하지 않는다', () => {
    const chapters = [ch('a', 'conquered'), ch('b', 'in_progress')]
    expect(chapterProgressPercent(chapters, 'b', 'in_progress')).toBe(75)
    expect(chapterProgressPercent(chapters, 'zzz', 'in_progress')).toBe(50)
    expect(chapterProgressPercent([ch('a', 'conquered'), ch('b', 'extracted')], 'b', 'extracted')).toBe(75)
  })
  it('지금 챕터가 완료 · 시작 전이면 0.5 를 더하지 않는다', () => {
    const chapters = [ch('a', 'conquered'), ch('b', 'completed')]
    expect(chapterProgressPercent(chapters, 'b', 'completed')).toBe(100)
    expect(chapterProgressPercent([ch('a', 'conquered'), ch('b', 'not_started')], 'b', 'not_started')).toBe(50)
    expect(chapterProgressPercent([ch('a', 'conquered'), ch('b', 'locked')], 'b', null)).toBe(50)
  })
  it('챕터가 없으면 0', () => {
    expect(chapterProgressPercent([], 'a', 'in_progress')).toBe(0)
  })
})
