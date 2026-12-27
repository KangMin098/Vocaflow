// apps/web/src/app/dev/play-day/__tests__/play-day-page.test.tsx
// 개발 하루 화면이 섬 1~6 유닛을 그 섬 생성기로 연다(?unit=i3- … i6-) — 52차.
import { describe, expect, it, vi } from 'vitest'
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('notFound') } }))
vi.mock('../day', () => ({ PlayDayDev: () => null }))
import Page from '../page'

type Element = { props: { course: { id: string; unitId?: string; activities: { kind: string }[] } } }

describe('/dev/play-day 섬 1~6', () => {
  it.each([['my-room'], ['i2-l06-u1'], ['i3-l11-u1'], ['i4-l16-u1'], ['i5-l21-u1'], ['i6-l26-u1']])('%s 의 2일 코스를 연다', unit => {
    const el = Page({ searchParams: { unit, day: '2' } }) as unknown as Element
    expect(el.props.course.unitId).toBe(unit)
    expect(el.props.course.activities.length).toBeGreaterThan(0)
  })
  it('섬 6 다시 말하기 날도 연다', () => {
    const el = Page({ searchParams: { unit: 'i6-l26-u1', day: '2' } }) as unknown as Element
    expect(el.props.course.activities.map(a => a.kind).slice(-3)).toEqual(['scene-order', 'say-frame', 'write-frame'])
  })
})
