// apps/web/src/app/kids/_data/__tests__/library-page.test.tsx
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES } from '../catalog'

const mocks = vi.hoisted(() => ({ account: vi.fn(), course: vi.fn(), library: vi.fn(), curriculum: vi.fn(), begin: vi.fn(), page: vi.fn(), rewards: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/components/kids/KidsApp', () => ({ KidsHome: () => null }))
vi.mock('../profiles', () => ({ loadKidsAccount: mocks.account }))
vi.mock('../load-course', () => ({ loadKidsCourse: mocks.course }))
vi.mock('../library', () => ({ loadKidsLibrary: mocks.library }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumEnabled: () => true, loadKidsCurriculum: mocks.curriculum }))
vi.mock('../rewards-server', () => ({ kidsRewardsEnabled: () => true, loadKidsRewards: mocks.rewards }))
vi.mock('../../actions', () => ({ createKidsProfile: vi.fn(), loadKidsProgress: vi.fn(), selectKidsProfile: vi.fn(), saveKidsProgress: vi.fn(), submitKidsUnitQuiz: vi.fn(), submitKidsQuizSupportStep: vi.fn() }))
vi.mock('../rewards-actions', () => ({ beginKidsBookRead: mocks.begin, recordKidsBookPage: mocks.page, reloadKidsRewards: vi.fn(), equipKidsRoomItem: vi.fn(), purchaseKidsRoomItem: vi.fn(), setKidsDailyLimit: vi.fn(), beginKidsCourse: vi.fn() }))
import KidsPage from '../../page'
import { bindHome } from '@/lib/play-port/home'

/** 페이지는 스냅샷 + 서버 액션 포트를 넘긴다. 화면이 받는 props 는 같은 묶기로 만든다. */
async function homeProps() { const page = await KidsPage(); return bindHome(page.props.data, page.props.port) }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.account.mockResolvedValue({ selectedId: 'child-a', profiles: [], signedIn: true })
  mocks.course.mockResolvedValue({ course: KIDS_COURSES[2], reason: 'ready' })
  mocks.curriculum.mockResolvedValue({ status: 'course', courseId: KIDS_COURSES[2].id })
  mocks.library.mockResolvedValue(KIDS_COURSES.slice(0, 3).map(course => ({ courseId: course.id, revision: course.revision, activity: course.activities.find(activity => activity.kind === 'book')! })))
  mocks.rewards.mockResolvedValue({ available: false })
})

describe('Play library server action bindings', () => {
  it('binds each prior book to its selected child and its own course/revision', async () => {
    const view = { props: await homeProps() }
    for (const [index, book] of view.props.library!.entries()) {
      await book.onBegin!('read-id')
      expect(mocks.begin).toHaveBeenLastCalledWith('child-a', KIDS_COURSES[index].id, KIDS_COURSES[index].revision, 'read-id')
      await book.onPage!('read-id', 1)
      expect(mocks.page).toHaveBeenLastCalledWith('child-a', KIDS_COURSES[index].id, KIDS_COURSES[index].revision, 'read-id', 1)
    }
  })
  it('loads no private library or reward records without a selected child', async () => {
    mocks.account.mockResolvedValue({ selectedId: null, profiles: [], signedIn: true })
    const view = { props: await homeProps() }
    expect(view.props.library).toEqual([])
    expect(mocks.library).not.toHaveBeenCalled()
    expect(mocks.curriculum).not.toHaveBeenCalled()
    expect(mocks.rewards).not.toHaveBeenCalled()
  })
})
