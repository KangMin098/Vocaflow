// apps/web/src/lib/play-content/__tests__/independent-stair.test.ts
import { confirmationKey } from '../output-confirmations'
import { describe, expect, it } from 'vitest'
import { independentMonthDays, independentStair, type GrowthReceipt } from '../growth'

const at = new Date('2026-12-10T01:00:00Z')
const r = (kind: string, stair: number, correct: boolean | null, over: Partial<GrowthReceipt> = {}): GrowthReceipt => ({ kind, correct, assisted: false, at, stair, independent: true, unseen: true, ...over })
const many = (n: number, f: (i: number) => GrowthReceipt) => Array.from({ length: n }, (_, i) => f(i))

describe('independentStair', () => {
  it('is unmeasured with no independent evidence; speak/write start at 준비', () => {
    const s = independentStair([r('listen', 1, true, { unseen: false }), r('listen', 1, true, { independent: false })])
    expect(s.listen).toMatchObject({ stair: 1, ready: false, measured: false, independentCount: 0, nextNeed: { count: 10, rate: null } })
    expect(s.speak).toMatchObject({ stair: 1, ready: true, nextNeed: null })
    expect(s.write).toMatchObject({ stair: 1, ready: true })
  })
  it('listen climbs only with ≥10 tasks at ≥70% first-response correct', () => {
    expect(independentStair(many(10, i => r('listen', 1, i < 7))).listen).toMatchObject({ stair: 2, measured: true, independentCount: 10 })
    expect(independentStair(many(10, i => r('listen', 1, i < 6))).listen).toMatchObject({ stair: 1, nextNeed: { count: 0, rate: 60 } })
    expect(independentStair(many(9, () => r('listen-story', 1, true))).listen).toMatchObject({ stair: 1, nextNeed: { count: 1, rate: 100 } })
  })
  it('does not skip a stair and ignores receipts without stair', () => {
    const s = independentStair([...many(10, () => r('read-alone', 2, true)), r('read-pick', 0, true)])
    expect(s.read.stair).toBe(1)
    expect(s.read.independentCount).toBe(10)
  })
  it('ready stairs pass once a higher island is reached; speak needs confirmations', () => {
    const says = many(10, i => r('say-picture', 2, null, { activityId: `say-${i}` }))
    expect(independentStair(says).speak).toMatchObject({ stair: 2, ready: false, measured: false, nextNeed: { count: 10 } })
    expect(independentStair(says, says.map(x => x.activityId!)).speak).toMatchObject({ stair: 3, independentCount: 10 })
    // 1번 길: 기기 인식기가 첫 시도에 알아들은 영수증(heard)도 확인으로 센다.
    expect(independentStair(says.map(x => ({ ...x, heard: true }))).speak).toMatchObject({ stair: 3, independentCount: 10 })
    // 2번 길의 열쇠: 코스를 아는 확인은 같은 코스·개정의 영수증만 확인한다(다른 코스의 같은 활동 id 는 아니다).
    const inCourse = says.map(x => ({ ...x, courseId: 'course-a', revision: '1' }))
    const keyed = (courseId: string) => inCourse.map(x => confirmationKey({ activityId: x.activityId!, courseId, revision: '1' }))
    expect(independentStair(inCourse, keyed('course-a')).speak).toMatchObject({ stair: 3, independentCount: 10 })
    expect(independentStair(inCourse, keyed('course-b')).speak).toMatchObject({ stair: 2, independentCount: 0 })
    const writes = many(10, () => r('write-picture', 3, true))
    expect(independentStair(writes).write).toMatchObject({ stair: 4, ready: false, independentCount: 10 })
  })
})

describe('independentMonthDays (14차 · 보호자 「이번 달 스스로 한 날」)', () => {
  const now = new Date('2026-12-23T03:00:00Z') // 한국 12-23 12시
  const day = (iso: string) => new Date(iso)
  it('counts distinct Seoul days this month with counted independent evidence, per skill', () => {
    const days = independentMonthDays([
      r('listen', 1, true, { at: day('2026-12-02T01:00:00Z') }),
      r('listen', 1, false, { at: day('2026-12-02T05:00:00Z') }), // 같은 날 두 번 → 하루
      r('listen', 1, true, { at: day('2026-12-22T16:00:00Z') }), // 한국 12-23
      r('listen', 1, true, { at: day('2026-11-30T16:00:00Z') }), // 한국 12-01 01시 → 이번 달
      r('listen', 1, true, { at: day('2026-11-30T14:00:00Z') }), // 한국 11-30 → 지난달
      r('listen', 1, true, { at: day('2026-12-24T01:00:00Z') }), // 미래 → 세지 않음
      r('read', 1, true, { at: day('2026-12-05T01:00:00Z'), unseen: false }), // 스스로 아님
      r('read', 1, null, { at: day('2026-12-06T01:00:00Z') }), // 정답 없는 응답
      r('say-picture', 2, null, { at: day('2026-12-07T01:00:00Z') }), // 확인 안 된 말
      r('say-picture', 2, null, { at: day('2026-12-08T01:00:00Z'), heard: true }), // 기기가 알아들음
      r('write', 2, true, { at: day('2026-12-09T01:00:00Z'), stair: undefined }), // 계단 없음
    ], [], now)
    expect(days).toEqual({ listen: 3, speak: 1, read: 0, write: 0 })
  })
})
