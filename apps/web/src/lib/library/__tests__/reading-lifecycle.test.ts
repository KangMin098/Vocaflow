// apps/web/src/lib/library/__tests__/reading-lifecycle.test.ts
// 읽기 완료 정의 하나(isReadingDoneStatus) — 책장 · 도서 목록 · 장 완료 판정이 모두 이 정의를 쓴다.
import { describe, expect, it } from 'vitest'

import { isReadingDoneStatus, readingLifecycleFromStatus } from '../reading-lifecycle'

describe('isReadingDoneStatus', () => {
  it.each(['completed', 'conquered'])('%s 는 읽기 완료', (s) => {
    expect(isReadingDoneStatus(s)).toBe(true)
    expect(readingLifecycleFromStatus(s, 0)).toBe('completed')
  })

  it.each(['extracted', 'in_progress', 'not_started', 'archived', '', null, undefined, 100])('%s 는 읽기 완료가 아니다', (s) => {
    expect(isReadingDoneStatus(s)).toBe(false)
  })

  it('extracted 는 읽던 장(in_progress)으로 남는다', () => {
    expect(readingLifecycleFromStatus('extracted', 0)).toBe('in_progress')
  })
})
