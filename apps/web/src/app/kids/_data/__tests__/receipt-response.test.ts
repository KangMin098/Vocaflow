// apps/web/src/app/kids/_data/__tests__/receipt-response.test.ts
import { describe, expect, it } from 'vitest'
import { KIDS_COURSES } from '../catalog'
import { activityWords, expectedActivityResponse, type KidsActivity } from '@/components/kids/contracts'
import { activityMaterial, buildReceiptResponse, equalReceipt, ReceiptInputError, seenMaterial, stairOfCourse } from '../receipt-response'

const course = KIDS_COURSES[0]
const listen = course.activities.find(item => item.kind === 'listen')!
const modelFirst = KIDS_COURSES.flatMap(c => c.activities).find(item => item.kind === 'repeat')!
/** 서울 날짜: DAY1 = 2026-12-14, DAY2 = 2026-12-15. */
const DAY1 = new Date('2026-12-14T03:00:00Z'), DAY2 = new Date('2026-12-15T03:00:00Z')
const attempt = (activity: KidsActivity, over = {}) => ({ activityId: activity.id, kind: activity.kind, firstCorrect: true, assisted: false, firstResponse: expectedActivityResponse(activity) ?? undefined, independent: true, ...over })

describe('buildReceiptResponse', () => {
  it('keeps correct/assisted meaning and adds independent·unseen·stair', () => {
    const r = buildReceiptResponse(listen, attempt(listen), { seen: new Set(), stair: 2, now: DAY2 })
    expect(r).toEqual({ activityId: listen.id, kind: 'listen', firstResponse: expectedActivityResponse(listen), assisted: false, correct: true, independent: true, unseen: true, stair: 2 })
  })
  it('forces independent false when assisted, client says no, or model-first kind', () => {
    expect(buildReceiptResponse(listen, attempt(listen, { assisted: true })).independent).toBe(false)
    expect(buildReceiptResponse(listen, attempt(listen, { independent: undefined })).independent).toBe(false)
    expect(buildReceiptResponse(modelFirst, attempt(modelFirst)).independent).toBe(false)
  })
  it('unknown history or unknown date → unseen false (no guessing)', () => {
    expect(buildReceiptResponse(listen, attempt(listen), { now: DAY2 }).unseen).toBe(false)
    expect(buildReceiptResponse(listen, attempt(listen), { seen: new Set() }).unseen).toBe(false)
  })
  it('§1.2 word task: first day new word → false; next-day revisit → true; same day second time → false', () => {
    const word = activityWords(listen)[0].word
    const intro: KidsActivity = { id: 'intro-1', kind: 'repeat', instruction: 'x', instructionAudio: 'x', target: activityWords(listen)[0] }
    const introCourse = { ...course, id: 'intro-course', revision: 'r1', activities: [intro] }
    const metToday = seenMaterial([{ course_id: 'intro-course', revision: 'r1', activity_id: 'intro-1', created_at: '2026-12-14T00:30:00Z' }], [introCourse])
    expect(buildReceiptResponse(listen, attempt(listen), { seen: metToday, now: DAY1 }).unseen).toBe(false)
    expect(buildReceiptResponse(listen, attempt(listen), { seen: metToday, now: DAY2 }).unseen).toBe(true)
    const listenedToday = seenMaterial([{ course_id: course.id, revision: course.revision, activity_id: listen.id, created_at: '2026-12-15T01:00:00Z' }], KIDS_COURSES)
    expect(buildReceiptResponse(listen, attempt(listen), { seen: listenedToday, now: DAY2 }).unseen).toBe(false)
    expect(activityMaterial(listen, 5)).toContain(`word:5:${word.toLowerCase()}`)
  })
  it('picture speaking needs both a new task and a word not met earlier that day', () => {
    const target = activityWords(listen)[0]
    const intro: KidsActivity = { id: 'picture-intro', kind: 'repeat', instruction: 'x', instructionAudio: 'x', target }
    const say: KidsActivity = { id: 'picture-say', kind: 'say-picture', instruction: 'x', instructionAudio: 'x', target }
    const introCourse = { ...course, id: 'picture-course', revision: 'r1', activities: [intro, say] }
    const seen = seenMaterial([{ course_id: introCourse.id, revision: introCourse.revision, activity_id: intro.id, created_at: '2026-12-14T00:30:00Z' }], [introCourse])
    expect(buildReceiptResponse(say, attempt(say), { seen, now: DAY1 }).unseen).toBe(false)
    expect(buildReceiptResponse(say, attempt(say), { seen, now: DAY2 }).unseen).toBe(true)
    expect(buildReceiptResponse(say, attempt(say), { seen }).unseen).toBe(false)
    const seenTask = seenMaterial([{ course_id: introCourse.id, revision: introCourse.revision, activity_id: say.id, created_at: '2026-12-14T00:30:00Z' }], [introCourse])
    expect(buildReceiptResponse(say, attempt(say), { seen: seenTask, now: DAY2 }).unseen).toBe(false)
  })
  it('picture writing also requires both its task and the dated word', () => {
    const target = activityWords(listen)[0]
    const write: KidsActivity = { id: 'picture-write', kind: 'write-picture', instruction: 'x', instructionAudio: 'x', target, tiles: [...target.word].map(letter => ({ letter })) }
    const firstResponse = [...target.word]
    const day = Math.floor((DAY1.getTime() + 9 * 60 * 60 * 1000) / 86400000)
    const metToday = new Set([`word:${day}:${target.word.toLowerCase()}`])
    expect(buildReceiptResponse(write, attempt(write, { firstResponse }), { seen: metToday, now: DAY1 }).unseen).toBe(false)
    expect(buildReceiptResponse(write, attempt(write, { firstResponse }), { seen: metToday, now: DAY2 }).unseen).toBe(true)
    expect(buildReceiptResponse(write, attempt(write, { firstResponse }), { seen: new Set() }).unseen).toBe(false)
  })
  it('a row without created_at adds only its activity id, not dated words', () => {
    const seen = seenMaterial([{ course_id: course.id, revision: course.revision, activity_id: listen.id }], KIDS_COURSES)
    expect([...seen]).toEqual([`activity:${listen.id}`])
  })
  it('§1.2 sentence task: a new sentence made of learned words → true; the same sentence again → false', () => {
    const sentence = (id: string, text: string): KidsActivity => ({ id, kind: 'sentence-build', instruction: 'x', instructionAudio: 'x', audio: `/a/${id}.wav`, text, pieces: text.split(' '), shown: text.split(' ').map((_, i) => i) })
    const old = sentence('s-old', 'I like cake.')
    const seen = seenMaterial([{ course_id: 'c', revision: 'r', activity_id: 's-old', created_at: '2026-12-14T00:00:00Z' }], [{ ...course, id: 'c', revision: 'r', activities: [old] }])
    expect(buildReceiptResponse(sentence('s-new', 'I like milk.'), attempt(sentence('s-new', 'I like milk.')), { seen, now: DAY1 }).unseen).toBe(true)
    expect(buildReceiptResponse(sentence('s-again', 'I  like cake.'), attempt(sentence('s-again', 'I  like cake.')), { seen, now: DAY2 }).unseen).toBe(false)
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

describe('heard (speak confirmation path 1)', () => {
  const say: KidsActivity = { id: 'say-x', kind: 'say-picture', instruction: 'x', instructionAudio: 'x', target: activityWords(listen)[0] }
  const base = { activityId: 'say-x', kind: 'say-picture' as const, assisted: false }
  it('true only when the recognizer heard on the first try and the attempt is independent', () => {
    expect(buildReceiptResponse(say, { ...base, firstCorrect: true, independent: true }).heard).toBe(true)
    expect(buildReceiptResponse(say, { ...base, firstCorrect: null, independent: false }).heard).toBe(false)
    expect(buildReceiptResponse(say, { ...base, firstCorrect: true, assisted: true, independent: false }).heard).toBe(false)
    expect('heard' in buildReceiptResponse(listen, attempt(listen))).toBe(false)
  })
  it('equalReceipt accepts the heard key and rejects a non-boolean one', () => {
    const expected = buildReceiptResponse(say, { ...base, firstCorrect: true, independent: true })
    expect(equalReceipt(expected, expected)).toBe(true)
    expect(equalReceipt({ ...expected, heard: 'yes' }, expected)).toBe(false)
  })
})
