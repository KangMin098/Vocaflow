// apps/web/src/app/kids/_data/__tests__/worksheet-page.test.tsx
import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ account: vi.fn(), expansion: vi.fn(), worksheets: vi.fn(), reload: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('@/components/kids/KidsApp', () => ({ KidsHome: () => null }))
vi.mock('../profiles', () => ({ loadKidsAccount: mocks.account }))
vi.mock('../load-course', () => ({ loadKidsCourse: vi.fn(async () => ({ course: null, reason: 'source_unavailable' })), loadKidsCourses: vi.fn(async () => []) }))
vi.mock('../library', () => ({ loadKidsLibrary: vi.fn(async () => []) }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumEnabled: () => true, loadKidsCurriculum: vi.fn(async () => ({ status: 'unavailable' })), kidsCurriculumContext: vi.fn(async () => ({ catalog: null, history: [] })) }))
vi.mock('../rewards-server', () => ({ kidsRewardsEnabled: () => false }))
vi.mock('../../actions', () => ({ createKidsProfile: vi.fn(), loadKidsProgress: vi.fn(), selectKidsProfile: vi.fn(), saveKidsProgress: vi.fn(), submitKidsUnitQuiz: vi.fn(), submitKidsQuizSupportStep: vi.fn() }))
vi.mock('../rewards-actions', () => ({ beginKidsBookRead: vi.fn(), recordKidsBookPage: vi.fn(), reloadKidsRewards: vi.fn(), equipKidsRoomItem: vi.fn(), purchaseKidsRoomItem: vi.fn(), setKidsDailyLimit: vi.fn(), beginKidsCourse: vi.fn() }))
vi.mock('../bundle-server', () => ({ playBundlesEnabled: () => true, loadPlayCatalog: vi.fn(async () => ({ islands: [], units: [], courses: [] })) }))
vi.mock('../expansion-actions', () => ({ loadPlayExpansion: mocks.expansion, loadPlayAssessment: vi.fn(), submitPlayAssessment: vi.fn(), setPlayBookFavorite: vi.fn(), sendPlayPraise: vi.fn(), openPlayPraise: vi.fn(), setPlayLevel: vi.fn() }))
vi.mock('../learning-schedule-server', () => ({ loadPlayLearningSchedule: vi.fn(async () => ({ available: false })) }))
vi.mock('../learning-schedule-actions', () => ({ savePlayLearningSchedule: vi.fn() }))
vi.mock('../worksheets-server', () => ({ loadPlayWorksheets: mocks.worksheets }))
vi.mock('../worksheets-actions', () => ({ reloadPlayWorksheets: mocks.reload }))
import KidsPage from '../../page'
import { bindHome } from '@/lib/play-port/home'

/** 페이지는 스냅샷 + 서버 액션 포트를 넘긴다. 화면이 받는 props 는 같은 묶기로 만든다. */
async function homeProps() { const page = await KidsPage(); return bindHome(page.props.data, page.props.port) }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.account.mockResolvedValue({ selectedId: 'child-a', profiles: [], signedIn: true })
  mocks.expansion.mockResolvedValue({ available: true })
  mocks.worksheets.mockResolvedValue({ available: true, units: [] })
  mocks.reload.mockResolvedValue({ available: true, units: [] })
})
describe('guardian worksheet page bindings', () => {
  it('binds list and refresh to the server-selected child', async () => {
    const view = { props: await homeProps() }
    expect(mocks.worksheets).toHaveBeenCalledOnce()
    expect(mocks.worksheets).toHaveBeenCalledWith('child-a')
    expect(view.props.expansion?.worksheets).toEqual({ available: true, units: [] })
    await view.props.expansion?.onReloadWorksheets?.()
    expect(mocks.reload).toHaveBeenCalledOnce()
    expect(mocks.reload).toHaveBeenCalledWith('child-a')
  })
  it('does not load a private worksheet list without a selected child', async () => {
    mocks.account.mockResolvedValue({ selectedId: null, profiles: [], signedIn: true })
    const view = { props: await homeProps() }
    expect(view.props.expansion).toBeUndefined()
    expect(mocks.worksheets).not.toHaveBeenCalled()
  })
  it('does not expose worksheet bindings when the expansion context is unavailable', async () => {
    mocks.expansion.mockResolvedValue({ available: false })
    const view = { props: await homeProps() }
    expect(view.props.expansion).toBeUndefined()
    expect(mocks.worksheets).not.toHaveBeenCalled()
  })
})
