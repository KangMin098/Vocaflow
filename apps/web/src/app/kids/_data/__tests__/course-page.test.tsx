// apps/web/src/app/kids/_data/__tests__/course-page.test.tsx
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsCurriculumState } from '../curriculum'
import { KIDS_COURSES } from '../catalog'
import { KIDS_UNIT_QUIZZES, publicKidsQuiz } from '../quiz-catalog'

const mocks = vi.hoisted(() => ({ account: vi.fn(), enabled: vi.fn(), curriculum: vi.fn(), course: vi.fn(), progress: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ loadKidsAccount: mocks.account }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumEnabled: mocks.enabled, loadKidsCurriculum: mocks.curriculum }))
vi.mock('../load-course', () => ({ loadKidsCourse: mocks.course }))
vi.mock('../rewards-server', () => ({ kidsRewardsEnabled: () => false }))
vi.mock('../rewards-actions', () => ({ beginKidsBookRead: vi.fn(), beginKidsCourse: vi.fn(), recordKidsBookPage: vi.fn(), reloadKidsRewards: vi.fn(), equipKidsRoomItem: vi.fn(), purchaseKidsRoomItem: vi.fn(), setKidsDailyLimit: vi.fn() }))
vi.mock('../../actions', () => ({ loadKidsProgress: mocks.progress, submitKidsQuizSupportStep: vi.fn(), saveKidsProgress: vi.fn(), submitKidsUnitQuiz: vi.fn(), createKidsProfile: vi.fn(), selectKidsProfile: vi.fn() }))
vi.mock('@/components/kids/KidsApp', () => ({ KidsComplete: () => null, KidsCoursePlayer: () => null, KidsHome: () => null }))
vi.mock('@/components/kids/KidsUnitQuiz', () => ({ KidsQuizSupport: () => null, KidsUnitQuiz: () => null }))
import KidsCoursePage from '../../course/page'

let child: string
let state: KidsCurriculumState
beforeEach(() => {
  vi.clearAllMocks()
  child = 'child-a'
  state = { status: 'quiz', unitId: 'sky-things', dayInUnit: 5, courseId: KIDS_COURSES[4].id, activityIndex: 5, completedCourseIds: [], quizAttemptNo: 1, quiz: publicKidsQuiz(KIDS_UNIT_QUIZZES[0]), lastQuiz: { attemptId: 'receipt-a', score: 3, passed: false, assisted: false }, supportIndex: 0 }
  mocks.account.mockImplementation(async () => ({ selectedId: child }))
  mocks.enabled.mockReturnValue(true)
  mocks.curriculum.mockImplementation(async () => state)
  mocks.course.mockResolvedValue({ course: KIDS_COURSES[0], reason: 'ready' })
  mocks.progress.mockResolvedValue(0)
})

describe('Play server screen identity', () => {
  it.each(['quiz', 'support', 'course', 'done_today', 'complete'] as const)('remounts %s when the selected child changes', async status => {
    state.status = status
    const previous = await KidsCoursePage()
    child = 'child-b'
    const current = await KidsCoursePage()
    expect(previous.key).not.toBeNull()
    expect(current.key).not.toBe(previous.key)
  })

  it('remounts the legacy free course for a different child too', async () => {
    mocks.enabled.mockReturnValue(false)
    const previous = await KidsCoursePage()
    child = 'child-b'
    expect((await KidsCoursePage()).key).not.toBe(previous.key)
  })

  it('separates quiz revisions and attempts while keeping the same server snapshot stable', async () => {
    const previous = await KidsCoursePage()
    expect((await KidsCoursePage()).key).toBe(previous.key)
    state.quizAttemptNo = 2
    const retry = await KidsCoursePage()
    expect(retry.key).not.toBe(previous.key)
    state.quiz = { ...state.quiz!, revision: '2' }
    expect((await KidsCoursePage()).key).not.toBe(retry.key)
  })

  it('separates support receipts and resynchronizes an updated server cursor', async () => {
    state.status = 'support'
    const previous = await KidsCoursePage()
    state.lastQuiz = { ...state.lastQuiz!, attemptId: 'receipt-b' }
    const retry = await KidsCoursePage()
    expect(retry.key).not.toBe(previous.key)
    state.supportIndex = 3
    const resumed = await KidsCoursePage()
    expect(resumed.key).not.toBe(retry.key)
    expect(resumed.props.data.supportIndex).toBe(3)
  })
})
