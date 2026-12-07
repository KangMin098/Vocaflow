// apps/web/src/lib/course/__tests__/support-actions.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCourseSupport, submitCourseSupport } from '../support-actions'
import { getSupportLesson } from '../support-lessons'
import type { SupportReady, SupportStage } from '../support-model'

const mocks = vi.hoisted(() => ({ normal: vi.fn(), admin: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: () => mocks.normal() }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => mocks.admin() }))
const lesson = getSupportLesson('reading-2-study-method-v1', 'study-method')!
const passage = `${lesson.sentence} Before it fell, the old tree was the tallest tree in the forest. Its canopy caught most of the light, and the ground beneath stayed dark. Seedlings lived there but grew slowly, and few reached above the knee. Then a storm pushed the tree over across the slope. Light poured into the open space. Within one season the bare ground was covered with young plants. Meanwhile the fallen trunk began to soften. Rain, insects and fungus worked into the wood year after year. The hard trunk turned into soil. Seeds landed on the softened trunk and found it easier than the crowded ground below. Today a line of young trees grows along that trunk.`
const OWNER = '11111111-1111-1111-1111-111111111111'
const PARENT = '22222222-2222-2222-2222-222222222222'
type Row = Record<string, unknown>
let tables: Record<string, Row[]>
let snapshot: { courses: Row[]; items: Row[]; enrollment: Row | null; outcomes: Row[] }
let getUser: ReturnType<typeof vi.fn>
let rpc: ReturnType<typeof vi.fn>
let serviceRpc: ReturnType<typeof vi.fn>
let queryError: string | null
let parentThrows: boolean
let persist: boolean
let writeReplyError: boolean

function from(table: string) {
  const filters: ((r: Row) => boolean)[] = []
  let single = false
  const query = {
    select: () => query,
    eq: (key: string, value: unknown) => { filters.push(r => r[key] === value); return query },
    in: (key: string, values: unknown[]) => { filters.push(r => values.includes(r[key])); return query },
    contains: (key: string, values: Row) => { filters.push(r => Object.entries(values).every(([k, v]) => (r[key] as Row)?.[k] === v)); return query },
    limit: () => query,
    maybeSingle: () => { single = true; return query },
    then: (resolve: (r: unknown) => unknown, reject: (e: unknown) => unknown) => {
      if (parentThrows && table === 'csat_item_attempts') return Promise.reject(new Error('query unavailable')).then(resolve, reject)
      const rows = tables[table].filter(r => filters.every(f => f(r)))
      return Promise.resolve({ data: single ? rows[0] ?? null : rows, error: queryError === table ? { code: 'unavailable' } : null }).then(resolve, reject)
    },
  }
  return query
}
async function ready(): Promise<SupportReady> {
  const result = await getCourseSupport(OWNER, lesson.courseId, lesson.unitId)
  expect(result).toMatchObject({ ok: true, support: { state: 'ready' } })
  if (!result.ok || result.support.state !== 'ready') throw new Error('expected ready support')
  return result.support
}
const submit = (view: SupportReady, stage: SupportStage, choice: number) => submitCourseSupport(OWNER, lesson.courseId, lesson.unitId, view.parentRecordId, view.contentHash, stage, { choice })

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-07T00:00:00Z'))
  queryError = null; parentThrows = false; persist = true; writeReplyError = false
  const item = { id: lesson.checkItemId, ref_id: lesson.sourceArticleId, kind: 'article', type: 'topic', v_level: 2, paragraph_idx: 0,
    payload: { passage, stem_ko: '주제는?', choices: ['one', 'two', 'three', 'four', 'five'] }, answer_key: { answer: 2, rationale_ko: '원문 근거' } }
  tables = {
    csat_dcp_items: [item, { ...item, id: lesson.transfer.itemId, ref_id: lesson.transfer.articleId, answer_key: { answer: 3, rationale_ko: '전이 근거' } }],
    library_articles: [lesson.sourceArticleId, lesson.transfer.articleId].map(id => ({ id, title: 'Article', content: passage, status: 'published', display_only: false })),
    textbook_volume_renders: [{ series: 'reading', step: 2, status: 'published', band: 2 }],
    csat_item_attempts: [{ id: PARENT, user_id: OWNER, dcp_item_id: lesson.checkItemId, text_id: lesson.sourceArticleId, is_correct: false }],
    learning_task_attempts: [],
  }
  snapshot = { courses: [{ id: lesson.courseId, title: 'Course', series: 'reading', volume_step: 2, units: [{ id: lesson.unitId, goal: 'Read', wordTags: [], structureTags: [], steps: [{ id: 'last', activity: 'read', materialId: lesson.sourceArticleId, itemIds: [lesson.checkItemId], minutes: 5 }] }] }],
    items: [item], enrollment: { course_id: lesson.courseId, active: true }, outcomes: [{ course_id: lesson.courseId, unit_id: lesson.unitId, step_id: 'last', status: 'paused', evidence: [{ itemId: lesson.checkItemId, recordId: PARENT }] }] }
  getUser = vi.fn().mockResolvedValue({ data: { user: { id: OWNER, email: 'learner@example.com', app_metadata: {} } }, error: null })
  rpc = vi.fn().mockImplementation(async () => ({ data: snapshot, error: null }))
  serviceRpc = vi.fn().mockImplementation(async (name: string, args: Row) => {
    if (name === 'csat_source_is_eligible') return { data: true, error: null }
    if (name !== 'learning_attempt_submit') throw new Error('Unexpected write')
    if (persist && !tables.learning_task_attempts.some(r => r.client_mutation_id === args.p_mutation)) tables.learning_task_attempts.push({
      id: tables.learning_task_attempts.length + 1, user_id: args.p_user, task_key: args.p_task_key, activity: args.p_activity,
      phase: args.p_phase, help_level: args.p_help_level, item_ref: args.p_item_ref, content_hash: args.p_content_hash,
      response: args.p_response, client_mutation_id: args.p_mutation, synthetic: args.p_synthetic, is_correct: args.p_is_correct,
    })
    return writeReplyError ? { data: null, error: { code: 'timeout' } } : { data: [{ outcome: 'inserted', attempt_id: 1 }], error: null }
  })
  mocks.normal.mockReturnValue({ auth: { getUser }, rpc, from })
  mocks.admin.mockReturnValue({ rpc: serviceRpc, from })
})
afterEach(() => { vi.useRealTimers() })

describe('assisted course support actions', () => {
  it('requires authenticated owner before course/content/service access', async () => {
    expect((await getCourseSupport('other', lesson.courseId, lesson.unitId)).ok).toBe(false)
    expect(rpc).not.toHaveBeenCalled()
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('distinguishes not-yet-answered and correct receipts without privileged access', async () => {
    snapshot.outcomes = []
    expect(await getCourseSupport(OWNER, lesson.courseId, lesson.unitId)).toEqual({ ok: true, support: { state: 'waiting' } })
    snapshot.outcomes = [{ course_id: lesson.courseId, unit_id: lesson.unitId, step_id: 'last', evidence: [{ itemId: lesson.checkItemId, recordId: PARENT }] }]
    tables.csat_item_attempts[0].is_correct = true
    expect(await getCourseSupport(OWNER, lesson.courseId, lesson.unitId)).toEqual({ ok: true, support: { state: 'correct' } })
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it.each(['missing', 'error', 'throw', 'other-owner', 'wrong-item'])('fails closed for %s parent receipts', async mode => {
    if (mode === 'missing') tables.csat_item_attempts = []
    if (mode === 'error') queryError = 'csat_item_attempts'
    if (mode === 'throw') parentThrows = true
    if (mode === 'other-owner') tables.csat_item_attempts[0].user_id = 'other'
    if (mode === 'wrong-item') tables.csat_item_attempts[0].dcp_item_id = lesson.transfer.itemId
    expect((await getCourseSupport(OWNER, lesson.courseId, lesson.unitId)).ok).toBe(false)
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('rejects withdrawn courses, ineligible sources, and content query errors', async () => {
    const original = snapshot.courses
    snapshot.courses = []
    expect((await getCourseSupport(OWNER, lesson.courseId, lesson.unitId)).ok).toBe(false)
    expect(mocks.admin).not.toHaveBeenCalled()
    snapshot.courses = original
    serviceRpc.mockResolvedValueOnce({ data: false, error: null })
    expect((await getCourseSupport(OWNER, lesson.courseId, lesson.unitId)).ok).toBe(false)
    queryError = 'library_articles'
    expect((await getCourseSupport(OWNER, lesson.courseId, lesson.unitId)).ok).toBe(false)
  })
  it('allows support from the final item receipt before the navigation checkpoint is completed', async () => {
    const view = await ready()
    expect(view).toMatchObject({ parentRecordId: PARENT, stage: 'vocabulary', transferItem: null })
    expect(view.exercise).not.toHaveProperty('answer')
    expect(view.exercise).not.toHaveProperty('explanation')
  })
  it('rejects forged parent, changed content and skipped stages before write', async () => {
    const view = await ready()
    expect((await submitCourseSupport(OWNER, lesson.courseId, lesson.unitId, 'forged', view.contentHash, 'vocabulary', { choice: 0 })).ok).toBe(false)
    expect((await submit(view, 'transfer', 3)).ok).toBe(false)
    tables.csat_dcp_items[1].answer_key = { answer: 4 }
    expect((await submit(view, 'vocabulary', 0)).ok).toBe(false)
    expect(serviceRpc.mock.calls.some(([name]) => name === 'learning_attempt_submit')).toBe(false)
  })
  it('rechecks authentication and course withdrawal immediately before write', async () => {
    const view = await ready()
    getUser.mockResolvedValueOnce({ data: { user: { id: OWNER } }, error: null }).mockResolvedValueOnce({ data: { user: { id: 'other' } }, error: null })
    expect((await submit(view, 'vocabulary', 0)).ok).toBe(false)
    rpc.mockResolvedValueOnce({ data: snapshot, error: null }).mockResolvedValueOnce({ data: { ...snapshot, enrollment: null }, error: null })
    expect((await submit(view, 'vocabulary', 0)).ok).toBe(false)
    expect(serviceRpc.mock.calls.some(([name]) => name === 'learning_attempt_submit')).toBe(false)
  })
  it('blocks a source/key change discovered by the final content check', async () => {
    const view = await ready()
    const authenticated = { data: { user: { id: OWNER, email: 'learner@example.com' } }, error: null }
    getUser.mockResolvedValueOnce(authenticated).mockImplementationOnce(async () => {
      tables.csat_dcp_items[1].answer_key = { answer: 5 }
      return authenticated
    })
    expect((await submit(view, 'vocabulary', 0)).ok).toBe(false)
    expect(serviceRpc.mock.calls.some(([name]) => name === 'learning_attempt_submit')).toBe(false)
  })
  it('writes only assisted raw responses and reuses exact duplicates; changing the answer never overwrites', async () => {
    const view = await ready()
    expect(await submit(view, 'vocabulary', 1)).toMatchObject({ ok: true, support: { stage: 'structure' }, feedback: { correct: false, recordId: '1', answerKey: null } })
    const writes = () => serviceRpc.mock.calls.filter(([name]) => name === 'learning_attempt_submit')
    expect(writes()[0][1]).toMatchObject({ p_activity: 'practice', p_phase: 'practice', p_help_level: 'hint', p_user: OWNER,
      p_task_key: 'course-support-vocabulary', p_is_correct: false, p_synthetic: true })
    expect((writes()[0][1] as Row).p_response).not.toHaveProperty('correct')
    vi.setSystemTime(new Date('2026-12-08T00:00:00Z'))
    expect((await submit(view, 'vocabulary', 1)).ok).toBe(true)
    expect((await submit(view, 'vocabulary', 0)).ok).toBe(false)
    expect(writes()).toHaveLength(1)
    tables.learning_task_attempts[0].is_correct = true
    expect((await ready()).receipts[0].correct).toBe(false)
    expect(tables.csat_item_attempts).toHaveLength(1)
  })
  it('does not acknowledge an RPC response without an actual receipt and recovers a committed timeout', async () => {
    const view = await ready()
    persist = false
    expect(await submit(view, 'vocabulary', 0)).toMatchObject({ ok: false, outcomeUnknown: true })
    persist = true; writeReplyError = true
    expect(await submit(view, 'vocabulary', 0)).toMatchObject({ ok: true, support: { stage: 'structure' } })
  })
  it('resumes old nonsynthetic receipts while new responses use the current account classification', async () => {
    getUser.mockResolvedValue({ data: { user: { id: OWNER, email: 'learner@school.invalid' } }, error: null })
    const prior = await ready()
    expect((await submit(prior, 'vocabulary', 0)).ok).toBe(true)
    expect(tables.learning_task_attempts[0].synthetic).toBe(false)
    getUser.mockResolvedValue({ data: { user: { id: OWNER, email: 'learner@example.test' } }, error: null })
    const resumed = await ready()
    expect(resumed.stage).toBe('structure')
    expect((await submit(resumed, 'vocabulary', 0)).ok).toBe(true)
    expect((await submit(resumed, 'structure', 1)).ok).toBe(true)
    expect(tables.learning_task_attempts.map(r => r.synthetic)).toEqual([false, true])
  })
  it('resolves concurrent same-answer requests to the single stable receipt', async () => {
    const view = await ready()
    const results = await Promise.all([submit(view, 'vocabulary', 1), submit(view, 'vocabulary', 1)])
    expect(results.every(result => result.ok)).toBe(true)
    expect(tables.learning_task_attempts).toHaveLength(1)
    for (const result of results) expect(result).toMatchObject({ feedback: { recordId: '1', correct: false } })
  })
  it('returns unknown instead of a fabricated acknowledgement when receipt re-read fails', async () => {
    const view = await ready()
    const original = serviceRpc.getMockImplementation()!
    serviceRpc.mockImplementation(async (...args: unknown[]) => {
      const result = await original(...args)
      if (args[0] === 'learning_attempt_submit') queryError = 'learning_task_attempts'
      return result
    })
    expect(await submit(view, 'vocabulary', 0)).toMatchObject({ ok: false, outcomeUnknown: true })
    expect(tables.learning_task_attempts).toHaveLength(1)
    queryError = null
    expect(await submit(view, 'vocabulary', 0)).toMatchObject({ ok: true, feedback: { recordId: '1' } })
  })
  it('completes and resumes conditional support with transfer keys only returned after submission', async () => {
    let view = await ready()
    for (const [stage, choice] of [['vocabulary', 1], ['structure', 0], ['practice-vocabulary', 0], ['practice-structure', 1]] as const) {
      const result = await submit(view, stage, choice)
      expect(result.ok).toBe(true)
      view = await ready()
    }
    expect(view).toMatchObject({ stage: 'transfer', mini: null })
    expect(view.transferItem).not.toHaveProperty('answer_key')
    const result = await submit(view, 'transfer', 3)
    expect(result).toMatchObject({ ok: true, support: { stage: 'complete' }, feedback: { correct: true, answerKey: { answer: 3 } } })
    expect((await ready()).stage).toBe('complete')
    expect(tables.learning_task_attempts).toHaveLength(5)
    expect(tables.learning_task_attempts.at(-1)).toMatchObject({ activity: 'practice', phase: 'transfer', help_level: 'hint' })
  })
})
