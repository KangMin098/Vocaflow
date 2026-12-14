// apps/web/src/lib/play-content/__tests__/graduation-motto-entry.test.ts
import { describe, expect, it } from 'vitest'
import { gradeGraduation, graduationRetellActivityId, withGuardianRetell, type GraduationResponses } from '../graduation'
import { GRADUATION_DRAFT_RACE as set } from '../graduation-fixtures'
import { responseTooLarge, RESPONSE_MAX_BYTES } from '../response-limits'

const responses = (): GraduationResponses => ({
  listen: { independent: true, first: set.listen.questions.map(q => [q.answer]) },
  read: { independent: true, first: set.read.questions.map(q => [q.answer]) },
  speak: { confirmed: [false, false, false] },
  write: { first: set.write.sentences.map(s => [...s.pieces]) },
})

describe('withGuardianRetell', () => {
  it('counts a guardian confirmation only for this attempt retell task id', () => {
    expect(gradeGraduation(set, withGuardianRetell(set, responses(), [graduationRetellActivityId(set.id)], false)).speak).toBe(true)
  })
  it('ignores confirmations of other activities (recognizer result only)', () => {
    expect(gradeGraduation(set, withGuardianRetell(set, responses(), ['other:speak', `${set.id}:write:0`, 'motto-pilot:say-frame'], false)).speak).toBe(false)
  })
  it('ignores confirmations in admin preview', () => {
    expect(withGuardianRetell(set, responses(), [graduationRetellActivityId(set.id)], true).speak.confirmed).toEqual([false, false, false])
  })
})

describe('responseTooLarge', () => {
  it('accepts a normal response and rejects JSON over 8 KB', () => {
    expect(responseTooLarge(responses())).toBe(false)
    expect(responseTooLarge({ pad: 'x'.repeat(RESPONSE_MAX_BYTES) })).toBe(true)
    expect(responseTooLarge('한'.repeat(3000))).toBe(true)
  })
  it('rejects values that cannot be serialized', () => {
    const loop: Record<string, unknown> = {}
    loop.self = loop
    expect(responseTooLarge(loop)).toBe(true)
  })
})
