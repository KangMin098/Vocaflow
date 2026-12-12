// apps/web/src/components/csat/goal/v2/__tests__/PlanPositionBand.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { LessonRow } from '@/lib/csat/map/v5/bank'
import { LessonFilledV2, PlanPositionBand, positionOf } from '../PlanPositionBand'

const row = (id: string, done = false, closed = false): LessonRow => ({ lessonId: id, unitNo: 1, lessonNo: Number(id), itemType: 'blank', estMinutes: 10, items: 4, done, correct: 0, attempted: 0, lastAt: null, ...(closed ? { closed: true as const } : {}) })
const all = [row('1', true), row('2'), row('3'), row('9', true, true)]

describe('PlanPositionBand', () => {
  it('몇째 · 마친 수 — 닫힌 꼭지는 세지 않고 지금 마친 꼭지는 더한다', () => {
    expect(positionOf(all, '2')).toEqual({ index: 2, total: 3, done: 1 })
    expect(positionOf(all, '2', true)).toEqual({ index: 2, total: 3, done: 2 })
    expect(positionOf(all, '1', true).done).toBe(1)
  })
  it('띠와 채운 것 화면', () => {
    const h = renderToStaticMarkup(<PlanPositionBand all={all} lessonId="2" finished={false} />)
    expect(h).toMatch(/class="sticky top-0 z-\[19\][^"]*bg-\[var\(--bg\)\]/)
    expect(h).toContain('3꼭지 중 2번째')
    expect(h.match(/data-state="here"/g)?.length).toBe(1)
    const f = renderToStaticMarkup(<LessonFilledV2 all={all} lessonId="2" score={{ total: 4, correct: 3 }} />)
    expect(f).toContain('3 / 4'); expect(f).toContain('2 / 3')
  })
})
