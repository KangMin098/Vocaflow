// apps/web/src/lib/course/__tests__/actions.test.ts
import { beforeEach, expect, it, vi } from 'vitest'
import { getCourseSnapshot, gradeCourseItem, openCourseStep, registerCourse, saveCourseOutcome } from '../actions'

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser }, rpc: mocks.rpc }) }))
beforeEach(() => {
  vi.clearAllMocks()
  mocks.getUser.mockResolvedValue({ data: { user: { id: 'owner' } }, error: null })
})

it('checks expected owner before registration, grade and checkpoint RPCs', async () => {
  expect((await registerCourse('other', 'c', 20)).ok).toBe(false)
  expect((await gradeCourseItem('other', 'attempt', 'item', { choice: 1 })).ok).toBe(false)
  expect((await saveCourseOutcome('other', { attempt_id: 'attempt', revision: 1, status: 'paused', elapsed_ms: 0, resume: { index: 0, itemId: 'item' } })).ok).toBe(false)
  expect(mocks.rpc).not.toHaveBeenCalled()
})

it('keeps missing migration and read failure separate from an empty course catalog', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } })
  expect(await getCourseSnapshot()).toMatchObject({ viewerId: 'owner', available: false })
  mocks.rpc.mockResolvedValue({ data: { courses: [], enrollment: null, outcomes: [] }, error: null })
  expect(await getCourseSnapshot()).toMatchObject({ available: true, courses: [] })
})

it('does not turn RPC failures into an incorrect answer or an acknowledged save', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { code: '40001' } })
  expect(await gradeCourseItem('owner', 'attempt', 'item', { choice: 1 })).toMatchObject({ ok: false })
  expect(await saveCourseOutcome('owner', { attempt_id: 'attempt', revision: 0, status: 'completed', elapsed_ms: 10, resume: { index: 1, itemId: null } })).toMatchObject({ ok: false })
})

it('requires an actual server grade and receipt', async () => {
  mocks.rpc.mockResolvedValue({ data: { correct: false, attempt_id: 'receipt', answer_key: { answer: 2 } }, error: null })
  expect(await gradeCourseItem('owner', 'attempt', 'item', { choice: 1 })).toEqual({ ok: true, correct: false, attemptId: 'receipt', answerKey: { answer: 2 } })
  mocks.rpc.mockResolvedValue({ data: { correct: false }, error: null })
  expect((await gradeCourseItem('owner', 'attempt', 'item', { choice: 1 })).ok).toBe(false)
})

const itemId = '11111111-1111-1111-1111-111111111111'
const catalogCourse = { id: 'reading-2', series: 'reading', volume_step: 2, title: '읽기', units: [{
  id: 'unit', goal: '원인과 결과', wordTags: ['light'], structureTags: ['cause'], steps: [{ id: 'step', activity: 'read', materialId: '22222222-2222-2222-2222-222222222222', itemIds: [itemId], minutes: 5 }],
}] }
const validItem = { id: itemId, type: 'topic', paragraph_idx: 0, payload: {
  passage: 'Before it fell, the old tree was the tallest tree in the forest. Its canopy caught most of the light, and the ground beneath stayed dark. Seedlings lived there but grew slowly, and few reached above the knee. Then a storm pushed the tree over across the slope. Light poured into the open space. Within one season the bare ground was covered with young plants. Meanwhile the fallen trunk began to soften. Rain, insects and fungus worked into the wood year after year. The hard trunk turned into soil. Seeds landed on the softened trunk and found it easier than the crowded ground below. Today a line of young trees grows along that trunk.',
  choices: ['How a fallen tree supports new growth', 'How storms are predicted', 'Why forests have no light', 'How insects migrate', 'Why young trees stop growing'], stem_ko: '글의 주제는?',
} }

it('lists and registers only courses whose entire queue passes the canonical payload checks', async () => {
  const data = { courses: [catalogCourse], items: [validItem], enrollment: null, outcomes: [] }
  mocks.rpc.mockResolvedValue({ data, error: null })
  expect((await getCourseSnapshot()).courses).toHaveLength(1)
  expect((await registerCourse('owner', 'reading-2', 20)).ok).toBe(true)
  expect(mocks.rpc).toHaveBeenCalledWith('course_register', { p_course: 'reading-2', p_budget: 20 })
})

it.each([
  { ...validItem, payload: { ...validItem.payload, passage: 'Too short.' } },
  { ...validItem, payload: { ...validItem.payload, choices: [] } },
  { ...validItem, payload: null },
])('fails closed for malformed or short content at list, registration and open', async (item) => {
  mocks.rpc.mockResolvedValue({ data: { courses: [catalogCourse], items: [item], enrollment: null, outcomes: [] }, error: null })
  expect((await getCourseSnapshot()).courses).toEqual([])
  expect((await registerCourse('owner', 'reading-2', 20)).ok).toBe(false)
  expect(mocks.rpc.mock.calls.some(([name]) => name === 'course_register')).toBe(false)
  mocks.rpc.mockResolvedValue({ data: { outcome: { attempt_id: 'attempt' }, items: [item] }, error: null })
  expect((await openCourseStep('owner', 'reading-2', 'unit', 'step')).ok).toBe(false)
})

it('allows free learning without a readable catalog when an enrolled course was withdrawn', async () => {
  mocks.rpc.mockResolvedValue({ data: { courses: [], items: [], enrollment: null, outcomes: [] }, error: null })
  expect((await registerCourse('owner', null, 20)).ok).toBe(true)
  expect(mocks.rpc).toHaveBeenCalledOnce()
  expect(mocks.rpc).toHaveBeenCalledWith('course_register', { p_course: null, p_budget: 20 })
})
