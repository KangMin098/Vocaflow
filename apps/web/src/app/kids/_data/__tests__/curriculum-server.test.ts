// apps/web/src/app/kids/_data/__tests__/curriculum-server.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES, KIDS_UNITS } from '../catalog'
import { KIDS_UNIT_QUIZZES, publicKidsQuiz } from '../quiz-catalog'

const mocks = vi.hoisted(() => ({ guardian: vi.fn(), owned: vi.fn(), from: vi.fn(), course: vi.fn(), quiz: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ guardianClient: mocks.guardian, ownedChild: mocks.owned }))
vi.mock('../load-course', () => ({ loadKidsCourse: mocks.course, loadKidsUnitQuiz: mocks.quiz }))
import { kidsCurriculumContext, loadKidsCurriculum } from '../curriculum-server'

type Row = Record<string, unknown>
let progress: Row[]
let receipts: Row[]
let errors: Record<string, unknown>
let missingCount: boolean
const child = 'child'
const guardian = 'guardian'
const now = new Date('2026-12-07T00:00:00Z')
const authored = KIDS_UNIT_QUIZZES[0]
const answers = authored.questions.map(q => ({ questionId: q.id, choiceWord: q.answer }))

function fiveDays() {
  progress = KIDS_UNITS[0].courseIds.map((course_id, ordinal) => ({ child_id: child, guardian_id: guardian, course_id, revision: '1', ordinal, activity_index: 5, completed_at: `2026-11-0${ordinal + 1}T00:00:00Z` }))
}
function failedReceipt() {
  const wrong = answers.map((answer, index) => index < 2 ? { ...answer, choiceWord: authored.questions[index].choices.find(c => c.word !== answer.choiceWord)!.word } : answer)
  receipts = [{ id: 'receipt', child_id: child, guardian_id: guardian, unit_id: authored.unitId, revision: '1', attempt_no: 1, answers: wrong, score: 3, assisted: false, submitted_at: '2026-11-06T00:00:00Z', support_answers: [], support_completed_at: null }]
}

describe('Kids curriculum authenticated snapshot', () => {
  beforeEach(() => {
    vi.stubEnv('PLAY_BUNDLES_ENABLED', '')
    vi.stubEnv('KIDS_CURRICULUM_ENABLED', '1')
    vi.clearAllMocks(); progress = []; receipts = []; errors = {}; missingCount = false
    mocks.guardian.mockResolvedValue({ db: { from: mocks.from }, guardianId: guardian })
    mocks.owned.mockResolvedValue(undefined)
    mocks.from.mockImplementation((table: string) => {
      const rows = table === 'kids_curriculum_progress' ? progress : receipts
      const result = { data: rows, count: missingCount ? null : rows.length, error: errors[table] ?? null }
      const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn().mockResolvedValue(result) }
      query.select.mockReturnValue(query); query.eq.mockReturnValue(query)
      return query
    })
    mocks.course.mockImplementation(async (id: string) => ({ course: KIDS_COURSES.find(c => c.id === id), reason: 'ready' }))
    mocks.quiz.mockResolvedValue({ quiz: publicKidsQuiz(authored), reason: 'ready' })
  })
  afterEach(() => { vi.unstubAllEnvs() })
  it('requires an explicit rollout flag before any ledger or authentication work', async () => {
    vi.stubEnv('KIDS_CURRICULUM_ENABLED', '')
    expect((await loadKidsCurriculum(child)).status).toBe('unavailable')
    expect(mocks.guardian).not.toHaveBeenCalled(); expect(mocks.from).not.toHaveBeenCalled()
  })
  it('requires owned-child authentication before reading either ledger', async () => {
    mocks.owned.mockRejectedValue(new Error('not owned'))
    await expect(kidsCurriculumContext(child, now)).rejects.toThrow('owned')
    expect(mocks.from).not.toHaveBeenCalled()
    expect((await loadKidsCurriculum(child)).status).toBe('unavailable')
  })
  it('treats missing schema, query failure and unknown/truncated count as unavailable', async () => {
    errors.kids_curriculum_progress = { code: '42P01' }
    expect((await loadKidsCurriculum(child)).status).toBe('unavailable')
    errors = {}; missingCount = true
    expect((await loadKidsCurriculum(child)).status).toBe('unavailable')
  })
  it('loads the first course with zero cursor and reuses current source gates', async () => {
    expect((await kidsCurriculumContext(child, now)).state).toMatchObject({ status: 'course', courseId: 'sun-moon-v0-01', activityIndex: 0 })
    mocks.course.mockResolvedValue({ course: null, reason: 'content_pending' })
    await expect(kidsCurriculumContext(child, now)).rejects.toThrow('확인')
  })
  it('projects quiz data without keys, while failing closed on unavailable quiz assets', async () => {
    fiveDays()
    const state = (await kidsCurriculumContext(child, now)).state
    expect(state.status).toBe('quiz')
    expect(state.quiz?.questions.every(q => !('answer' in q))).toBe(true)
    mocks.quiz.mockResolvedValue({ quiz: null, reason: 'content_pending' })
    await expect(kidsCurriculumContext(child, now)).rejects.toThrow()
  })
  it('recalculates stored grades and rejects owner or revision mismatches', async () => {
    fiveDays(); failedReceipt()
    expect((await kidsCurriculumContext(child, now)).state.status).toBe('support')
    receipts[0].score = 5
    await expect(kidsCurriculumContext(child, now)).rejects.toThrow()
    receipts[0].score = 3; receipts[0].guardian_id = 'other'
    await expect(kidsCurriculumContext(child, now)).rejects.toThrow()
    receipts[0].guardian_id = guardian; receipts[0].revision = 'changed'
    await expect(kidsCurriculumContext(child, now)).rejects.toThrow()
  })
  it('resumes ordered support from its raw receipts and rejects completion without five', async () => {
    fiveDays(); failedReceipt(); receipts[0].support_answers = answers.slice(0, 2)
    expect((await kidsCurriculumContext(child, now)).state).toMatchObject({ status: 'support', supportIndex: 2 })
    receipts[0].support_completed_at = '2026-11-07T00:00:00Z'
    await expect(kidsCurriculumContext(child, now)).rejects.toThrow()
    receipts[0].support_answers = answers
    expect((await kidsCurriculumContext(child, now)).state).toMatchObject({ status: 'quiz', quizAttemptNo: 2 })
    receipts[0].support_answers = [...answers].reverse()
    await expect(kidsCurriculumContext(child, now)).rejects.toThrow()
  })
})
