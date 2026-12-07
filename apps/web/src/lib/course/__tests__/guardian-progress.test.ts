// apps/web/src/lib/course/__tests__/guardian-progress.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CourseDefinition, CourseEnrollment, CourseOutcome } from '../model'
import { projectCourseProgress, unavailableCourseProgress } from '../progress'
import { GuardianCourseProgress } from '@/components/course/GuardianCourseProgress'

const mocks = vi.hoisted(() => ({ client: vi.fn(), admin: vi.fn(), auth: vi.fn(), normalFrom: vi.fn(), adminFrom: vi.fn(), rpc: vi.fn(), playable: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.client }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.admin }))
vi.mock('../support-server', () => ({ playableSupportItem: mocks.playable }))
import { getGuardianCourseProgress } from '../guardian-progress'

const guardian = '10000000-0000-4000-8000-000000000001', child = '20000000-0000-4000-8000-000000000002', other = '30000000-0000-4000-8000-000000000003'
const item = '40000000-0000-4000-8000-000000000004', article = '50000000-0000-4000-8000-000000000005', record = '60000000-0000-4000-8000-000000000006'
type Row = Record<string, unknown>
type QueryCall = { table: string; side: 'normal' | 'admin'; filters: [string, unknown][] }
let tables: Record<string, Row[]>, errors: Set<string>, calls: QueryCall[], itemOverride: Row[] | null
let definition: CourseDefinition, enrollment: CourseEnrollment, outcomes: CourseOutcome[]

function query(table: string, side: QueryCall['side']) {
  const call: QueryCall = { table, side, filters: [] }; calls.push(call)
  let single = false
  const predicates: ((row: Row) => boolean)[] = []
  const chain = {
    select: () => chain,
    eq: (key: string, value: unknown) => { call.filters.push([key, value]); predicates.push(row => row[key] === value); return chain },
    in: (key: string, values: unknown[]) => { call.filters.push([key, values]); predicates.push(row => values.includes(row[key])); return chain },
    maybeSingle: () => { single = true; return chain },
    then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) => {
      const rows = table === 'csat_dcp_items' && itemOverride ? itemOverride : (tables[table] ?? []).filter(row => predicates.every(test => test(row)))
      return Promise.resolve({ data: single ? rows[0] ?? null : rows, error: errors.has(table) ? { code: 'unavailable' } : null }).then(resolve, reject)
    },
  }
  return chain
}

describe('guardian course progress access and shared projection', () => {
  beforeEach(() => {
    vi.clearAllMocks(); calls = []; errors = new Set(); itemOverride = null
    definition = { id: 'course', series: 'reading', volume_step: 2, title: 'Read together', units: [{ id: 'unit', goal: 'Read a passage', wordTags: ['context'], structureTags: ['relation'], steps: [{ id: 'read', activity: 'read', materialId: article, itemIds: [item], minutes: 5 }, { id: 'check', activity: 'syntax', materialId: article, itemIds: [item], minutes: 5 }] }] }
    enrollment = { course_id: definition.id, active: true, budget_minutes: 20 }
    outcomes = [{ attempt_id: 'attempt', course_id: definition.id, unit_id: 'unit', step_id: 'read', activity: 'read', status: 'completed', elapsed_ms: 1000, resume: { index: 1, itemId: null }, evidence: [], revision: 1, updated_at: '2026-12-07T00:00:00Z' }, { attempt_id: 'check-attempt', course_id: definition.id, unit_id: 'unit', step_id: 'check', activity: 'syntax', status: 'skipped', elapsed_ms: 0, resume: { index: 0, itemId: item }, evidence: [{ itemId: item, recordId: record }], revision: 1, updated_at: '2026-12-07T00:00:00Z' }]
    tables = {
      guardian_links: [{ guardian_user_id: guardian, child_user_id: child, status: 'active' }],
      user_course_enrollments: [{ ...enrollment, user_id: child }, { course_id: 'other-course', active: true, budget_minutes: 60, user_id: other }],
      course_definitions: [{ ...definition, published: true }],
      course_activity_outcomes: [...outcomes.map(row => ({ ...row, user_id: child })), { ...outcomes[0], user_id: other, course_id: 'other-course' }],
      user_profiles: [{ user_id: child, status: 'active' }],
      csat_dcp_items: [{ id: item, type: 'topic', payload: {} }],
    }
    mocks.auth.mockResolvedValue({ data: { user: { id: guardian } }, error: null })
    mocks.normalFrom.mockImplementation(table => query(table, 'normal')); mocks.adminFrom.mockImplementation(table => query(table, 'admin'))
    mocks.client.mockResolvedValue({ auth: { getUser: mocks.auth }, from: mocks.normalFrom })
    mocks.admin.mockReturnValue({ from: mocks.adminFrom, rpc: mocks.rpc })
    mocks.rpc.mockResolvedValue({ data: true, error: null }); mocks.playable.mockImplementation(value => value)
  })
  it.each([null, { id: guardian }])('rejects absent or failed authentication before all privileged reads', async user => {
    mocks.auth.mockResolvedValue({ data: { user }, error: user ? { message: 'auth failed' } : null })
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
    expect(mocks.normalFrom).not.toHaveBeenCalled(); expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('rejects self ID before link or privileged reads', async () => {
    expect((await getGuardianCourseProgress(guardian)).available).toBe(false)
    expect(mocks.normalFrom).not.toHaveBeenCalled(); expect(mocks.admin).not.toHaveBeenCalled()
  })
  it.each(['pending', 'revoked'])('rejects %s links before privileged reads', async status => {
    tables.guardian_links[0].status = status
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('rejects a link belonging to another guardian and an unlinked requested child', async () => {
    tables.guardian_links[0].guardian_user_id = other
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
    tables.guardian_links[0].guardian_user_id = guardian
    expect((await getGuardianCourseProgress(other)).available).toBe(false)
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('rechecks live link each call and fails closed on link query error', async () => {
    expect((await getGuardianCourseProgress(child)).available).toBe(true)
    mocks.admin.mockClear(); tables.guardian_links[0].status = 'revoked'
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
    expect(mocks.admin).not.toHaveBeenCalled()
    tables.guardian_links[0].status = 'active'; errors.add('guardian_links')
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
  })
  it('scopes enrollment/outcomes/profile to verified child and definition to its published course', async () => {
    const result = await getGuardianCourseProgress(child)
    expect(result.available).toBe(true)
    expect(calls.find(call => call.table === 'guardian_links')?.filters).toEqual([['guardian_user_id', guardian], ['child_user_id', child], ['status', 'active']])
    expect(calls.find(call => call.table === 'user_course_enrollments')?.filters).toEqual([['user_id', child], ['active', true]])
    expect(calls.find(call => call.table === 'course_activity_outcomes')?.filters).toEqual([['user_id', child], ['course_id', 'course']])
    expect(calls.find(call => call.table === 'user_profiles')?.filters).toEqual([['user_id', child]])
    expect(calls.find(call => call.table === 'course_definitions')?.filters).toEqual([['id', 'course'], ['published', true]])
    expect(mocks.rpc).toHaveBeenCalledWith('course_is_available', { p_course: 'course' })
    expect(result.course?.id).toBe('course')
  })
  it('uses exactly the learner projection for step, unit, skip and next counts', async () => {
    const learner = projectCourseProgress({ available: true, viewerId: child, courses: [definition], enrollment, outcomes })
    const result = await getGuardianCourseProgress(child)
    for (const key of ['totalSteps', 'completedSteps', 'skippedSteps', 'completionPercent', 'totalUnits', 'completedUnits', 'next'] as const) expect(result.course?.[key]).toEqual(learner.course?.[key])
    expect(result.course).toMatchObject({ completedSteps: 1, skippedSteps: 1, completedUnits: 0, completionPercent: 50 })
  })
  it('exposes no raw record, attempt, article or item IDs in navigation-only result', async () => {
    const result = await getGuardianCourseProgress(child), serialized = JSON.stringify(result)
    expect(result.evidenceAvailable).toBe(false)
    expect(result.course?.units[0].check).toMatchObject({ state: 'unavailable', receipts: [], support: { state: 'unavailable' } })
    for (const raw of [record, article, item, 'check-attempt']) expect(serialized).not.toContain(raw)
  })
  it.each(['suspended', 'deleted', null])('rejects non-active child account %s', async status => {
    tables.user_profiles[0].status = status
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
  })
  it('distinguishes no active enrollment from failed source availability', async () => {
    tables.user_course_enrollments[0].active = false
    expect(await getGuardianCourseProgress(child)).toMatchObject({ available: true, course: null })
    tables.user_course_enrollments[0].active = true; mocks.rpc.mockResolvedValue({ data: false, error: null })
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
  })
  it.each(['user_course_enrollments', 'course_definitions', 'course_activity_outcomes', 'user_profiles', 'csat_dcp_items'])('fails closed on %s query error', async table => {
    errors.add(table)
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
  })
  it('rejects unpublished/invalid definition and unavailable item payload', async () => {
    tables.course_definitions[0].published = false
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
    tables.course_definitions[0].published = true; mocks.playable.mockImplementation(() => { throw new Error('hygiene failed') })
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
  })
  it('rejects a wrong item ID even if returned row count matches requested count', async () => {
    itemOverride = [{ id: other, type: 'topic', payload: {} }]
    expect((await getGuardianCourseProgress(child)).available).toBe(false)
  })
  it('renders passed projection counts without converting navigation into mastery', async () => {
    const html = renderToStaticMarkup(createElement(GuardianCourseProgress, { snapshot: await getGuardianCourseProgress(child) }))
    expect(html).toContain('data-completed-steps="1"'); expect(html).toContain('data-total-steps="2"'); expect(html).toContain('data-completed-units="0"')
    expect(html).toContain('건너뜀 1'); expect(html).toContain('숙달 판정과 달라요')
    expect(html).not.toContain(record); expect(html).not.toContain(item)
  })
  it('renders unavailable and no active enrollment as separate states', () => {
    expect(renderToStaticMarkup(createElement(GuardianCourseProgress, { snapshot: unavailableCourseProgress(guardian) }))).toContain('과정 진행을 확인하지 못했어요')
    const empty = projectCourseProgress({ available: true, viewerId: guardian, courses: [], enrollment: null, outcomes: [] })
    expect(renderToStaticMarkup(createElement(GuardianCourseProgress, { snapshot: empty }))).toContain('등록한 과정이 없어요')
  })
})
