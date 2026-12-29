// apps/web/src/app/dev/play-day/__tests__/play-day-page.test.tsx
// 개발 하루 화면이 섬 1~6 유닛을 그 섬 생성기로 연다(?unit=i3- … i6-) — 52차.
import { describe, expect, it, vi } from 'vitest'
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('notFound') } }))
vi.mock('../day', () => ({ PlayDayDev: () => null }))
import Page from '../page'
import { DEV_CHILD, devChildOf } from '../dev-child'
import { growthAtUnit } from '@/lib/play-device/hero-picks'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { groupAt } from '@/components/kids/papercut/motion/grow/growth'

type Element = { props: { devChild?: string; course: { id: string; unitId?: string; activities: { kind: string }[] } } }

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
  it('개발 아이 이름을 넘긴다(기본 · ?child= · 이상한 값은 기본)', () => {
    expect((Page({ searchParams: { unit: 'i6-l26-u1', day: '2' } }) as unknown as Element).props.devChild).toBe(DEV_CHILD)
    expect((Page({ searchParams: { unit: 'i6-l26-u1', child: 'walker-6' } }) as unknown as Element).props.devChild).toBe('walker-6')
    expect(devChildOf('<script>')).toBe(DEV_CHILD)
    expect(devChildOf('')).toBe(DEV_CHILD)
  })
  it('섬 6 유닛은 셋째 무리까지 자란 것으로 셈한다(핍이 아니다)', () => {
    expect(groupAt(growthAtUnit('i6-l26-u1', CURRICULUM_UNITS).islandsDone)).toBe(3)
    expect(groupAt(growthAtUnit('i4-l16-u1', CURRICULUM_UNITS).islandsDone)).toBe(2)
  })
})
