// apps/web/src/app/kids/_data/__tests__/receipt-response.test.ts
import { describe, expect, it } from 'vitest'
import { KIDS_COURSES } from '../catalog'
import { expectedActivityResponse, type KidsActivity } from '@/components/kids/contracts'
import { activityMaterial, buildReceiptResponse, equalReceipt, ReceiptInputError, seenMaterial, stairOfCourse } from '../receipt-response'

const course = KIDS_COURSES[0]
const listen = course.activities.find(item => item.kind === 'listen')!
const modelFirst = KIDS_COURSES.flatMap(c => c.activities).find(item => item.kind === 'repeat')!
const attempt = (activity: KidsActivity, over = {}) => ({ activityId: activity.id, kind: activity.kind, firstCorrect: true, assisted: false, firstResponse: expectedActivityResponse(activity) ?? undefined, independent: true, ...over })

describe('buildReceiptResponse', () => {
  it('keeps correct/assisted meaning and adds independent·unseen·stair', () => {
    const r = buildReceiptResponse(listen, attempt(listen), { seen: new Set(), stair: 2 })
    expect(r).toEqual({ activityId: listen.id, kind: 'listen', firstResponse: expectedActivityResponse(listen), assisted: false, correct: true, independent: true, unseen: true, stair: 2 })
  })
  it('forces independent false when assisted, client says no, or model-first kind', () => {
    expect(buildReceiptResponse(listen, attempt(listen, { assisted: true })).independent).toBe(false)
    expect(buildReceiptResponse(listen, attempt(listen, { independent: undefined })).independent).toBe(false)
    expect(buildReceiptResponse(modelFirst, attempt(modelFirst)).independent).toBe(false)
  })
  it('unseen only when no material overlaps the child’s previous receipts; unknown history → false', () => {
    expect(buildReceiptResponse(listen, attempt(listen)).unseen).toBe(false)
    const seen = seenMaterial([{ course_id: course.id, revision: course.revision, activity_id: listen.id }], KIDS_COURSES)
    expect(buildReceiptResponse(listen, attempt(listen), { seen }).unseen).toBe(false)
    const word = activityMaterial(listen)[0]
    expect(buildReceiptResponse(listen, attempt(listen), { seen: new Set([word]) }).unseen).toBe(false)
    expect(buildReceiptResponse(listen, attempt(listen), { seen: new Set(['word:zzz']) }).unseen).toBe(true)
  })
  it('grades multi-answer frames any-of and rejects foreign responses', () => {
    const frame = { id: 'wf', instruction: '', instructionAudio: '', kind: 'write-frame', frame: 'I like ___', pieces: ['I', 'like', 'cats'], shown: [0, 1], allowed: ['I like cats', 'I like dogs'] } as unknown as KidsActivity
    expect(buildReceiptResponse(frame, attempt(frame, { firstResponse: ['I', 'like', 'dogs'] })).correct).toBe(true)
    expect(buildReceiptResponse(frame, attempt(frame, { firstResponse: ['I', 'like'] })).correct).toBe(false)
    expect(() => buildReceiptResponse(frame, attempt(frame, { firstResponse: ['secret'] }))).toThrow(ReceiptInputError)
  })
  it('stair from island order', () => {
    const islands = [{ levels: [{ unitIds: ['u0'] }] }, { levels: [{ unitIds: [course.unitId!] }] }]
    expect(stairOfCourse(course, islands)).toBe(2)
    expect(stairOfCourse(course, [])).toBeUndefined()
  })
})

describe('equalReceipt', () => {
  const expected = buildReceiptResponse(listen, attempt(listen), { seen: new Set(), stair: 1 })
  it('accepts an old 5-key receipt on replay', () => {
    const old = { activityId: listen.id, kind: 'listen', firstResponse: expected.firstResponse, assisted: false, correct: true }
    expect(equalReceipt(old, expected)).toBe(true)
  })
  it('accepts new keys even when unseen changed since storage, rejects unknown keys or different core', () => {
    expect(equalReceipt({ ...expected, unseen: true }, { ...expected, unseen: false })).toBe(true)
    expect(equalReceipt({ ...expected, extra: 1 }, expected)).toBe(false)
    expect(equalReceipt({ ...expected, correct: false }, expected)).toBe(false)
    expect(equalReceipt({ ...expected, independent: false }, expected)).toBe(false)
    expect(equalReceipt({ ...expected, stair: 9 }, expected)).toBe(false)
  })
})
