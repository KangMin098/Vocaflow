// apps/web/src/app/kids/_data/__tests__/home-speech-practice.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPlayHome } from '../home'

const m = vi.hoisted(() => ({ context: vi.fn(), account: vi.fn(), courses: vi.fn(), catalog: vi.fn(), curriculum: vi.fn(), expansion: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ loadKidsAccount: m.account }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumEnabled: () => true, loadKidsCurriculum: m.curriculum, kidsCurriculumContext: m.context }))
vi.mock('../load-course', () => ({ loadKidsCourse: async () => ({ course: null, reason: 'content_pending' }), loadKidsCourses: m.courses }))
vi.mock('../../actions', () => ({ loadKidsProgress: vi.fn() }))
vi.mock('../bundle-server', () => ({ playBundlesEnabled: () => true, loadPlayCatalog: m.catalog }))
vi.mock('../expansion-actions', () => ({ loadPlayExpansion: m.expansion }))
vi.mock('../rewards-server', () => ({ kidsRewardsEnabled: () => false, loadKidsRewards: vi.fn() }))
vi.mock('../library', () => ({ loadKidsLibrary: async () => [] }))
vi.mock('../learning-schedule-server', () => ({ loadPlayLearningSchedule: async () => null }))
vi.mock('../worksheets-server', () => ({ loadPlayWorksheets: async () => [] }))
vi.mock('../published-stories', () => ({ loadPublishedPlayStories: async () => [] }))
vi.mock('../original-books', () => ({ loadPlayOriginalBooks: async () => [] }))
vi.mock('../word-memory-server', () => ({ loadPlayGrowthHub: async () => ({ growth: null, recallCorrect: null }), loadPlayReview: async () => ({ week: [] }) }))
vi.mock('../today-book-server', () => ({ loadDayBookFor: async () => null }))
vi.mock('../magazine', () => ({ projectPlayMagazine: () => null }))
vi.mock('@/lib/play-content/guardian-preview', () => ({ projectGuardianPreview: () => [] }))

const child = 'child-1', now = new Date('2026-12-27T00:00:00Z')
const course = { id: 'c1', revision: '2', unitId: 'u1', title: 'u1', activities: [], welcomeAudio: '/kids/media/test/a.wav', completeAudio: '/kids/media/test/a.wav' }
const catalog = { islands: [{ id: 'letter-island', levels: [{ unitIds: ['u1'] }] }], units: [], courses: [course] }
beforeEach(() => {
  vi.clearAllMocks()
  m.account.mockResolvedValue({ profiles: [], selectedId: child, signedIn: true })
  m.curriculum.mockResolvedValue({ status: 'done_today', completedCourseIds: ['c1'], unitId: 'u1' })
  m.expansion.mockResolvedValue({ available: true })
  m.catalog.mockResolvedValue(catalog)
  m.courses.mockResolvedValue([course])
  m.context.mockResolvedValue({ catalog, progress: [{ course_id: 'c1', revision: '2', completed_at: '2026-12-27' }] })
})
describe('home speaking eligibility', () => {
  it('passes the selected child and time to the verified context and exposes only the completed revision', async () => {
    const home = await loadPlayHome(now)
    expect(m.context).toHaveBeenCalledWith(child, now)
    expect(home.mode === 'curriculum' && home.expansion?.speechPracticeCourses).toEqual([{ id: 'c1', revision: '2' }])
    m.context.mockResolvedValueOnce({ catalog, progress: [{ course_id: 'c1', revision: '1', completed_at: '2026-12-27' }] })
    const changed = await loadPlayHome(now)
    expect(changed.mode === 'curriculum' && changed.expansion?.speechPracticeCourses).toEqual([])
  })
  it('fails closed when verified progress cannot be read', async () => {
    m.context.mockRejectedValueOnce(new Error('unavailable'))
    const home = await loadPlayHome(now)
    expect(home.mode === 'curriculum' && home.expansion?.speechPracticeCourses).toEqual([])
  })
})
