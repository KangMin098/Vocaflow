// apps/web/src/app/kids/_data/__tests__/play-switches-off.test.ts
// Play 서버 스위치 네 개(KIDS_CURRICULUM_ENABLED · PLAY_BUNDLES_ENABLED · KIDS_REWARDS_ENABLED · PLAY_MOTION_ENABLED)가
// 모두 꺼졌을 때(변수 없음)의 **실제** 동작을 기록한다. 바라는 동작이 아니라 지금 코드가 하는 일이다.
// 스위치 판정은 실제 함수(curriculum-server · bundle-server · rewards-server · motion-server)를 그대로 쓰고,
// 인증·DB·Next 런타임만 가짜로 둔다(네트워크 없음 · DB 쓰기 없음).
//
// 스위치 넷이 모두 꺼져도 열려 있는 Play 경로(코드 판독 + 아래에서 확인한 것):
//  ① /kids · /everyen/play 홈 — 닫히지 않는다. loadPlayHome 이 mode 'legacy' + 옛 단일 코스 'sun-moon-v0-01' 을 돌려준다
//     (home.ts:25). /api/play/v1/home 도 같은 함수(아래 테스트로 확인).
//  ② /kids/course — legacy-player 로 같은 옛 코스를 연다(course-view.ts:19). /api/play/v1/course 같은 함수.
//  ③ /kids/complete — 옛 코스를 다 끝냈으면 complete(rewardsEnabled:false), 아니면 none(complete-view.ts:17).
//  ④ 옛 진도 쓰기 — saveKidsProgress 가 쿠키 클라이언트로 kids_course_progress 를 upsert 한다(actions.ts:61·66).
//     특권(service role) RPC 는 부르지 않는다. 옛 코스 밖의 코스 id 는 거절한다(actions.ts:49·64).
//  ⑤ /api/play/v1/[command] — 명령표(serverActionPort)는 스위치와 무관하게 전부 노출된다. 각 명령의 거절은
//     그 함수 안의 가드에 달렸다. 스위치 가드가 **없는** 쓰기 명령: saveLearningSchedule
//     (learning-schedule-actions.ts:21 play_learning_schedule_write — 아래 테스트로 확인), createProfile · selectProfile.
//  ⑥ /api/play/v1/config — 열린다. flags 는 curriculum · rewards · bundles 세 개뿐이고 모두 false
//     (config/route.ts:18). motion 은 이 응답에 없다.
//  ⑦ /api/kids/open-videos · /api/kids/story-media — 스위치 가드 없음. 보호자 계정 + 아이 소유 확인만
//     (open-videos.ts:18 → published-stories.ts:9). 실제 열린 영상·발행 이야기 목록·미디어를 돌려준다.
//  ⑧ /api/kids/usage — 경로는 열려 있으나 beginKidsUsage/recordKidsUsage 가 rewards 꺼짐에서 던져 403 이 된다
//     (rewards-actions.ts:113·122, usage/route.ts catch → 403). 사실상 닫힘.
//  ⑨ /kids/assessment — 페이지는 열린다. kind=graduation 은 스위치 가드가 없다(assessment/page.tsx:14 →
//     graduation-actions.ts:55 resolve 는 보호자·소유 확인만). 배치/승급은 loadPlayExpansion 이 unavailable 을 돌려준 뒤
//     loadPlayAssessment 가 kidsCurriculumContext 에서 던져(expansion-actions.ts:71) 리디렉션이 아니라 오류 화면이 된다.
//     graduation 경로는 성장 기록·저장소를 읽어 큰 가짜가 필요해 여기서는 실행하지 않고 판독 결과로만 남긴다.
//  ⑩ 스위치 가드가 없는 다른 서버 액션(판독만): recordTodayBookRead(today-book-actions.ts:53) · confirmPlayOutput
//     (output-confirmation-actions.ts:17) · saveGuideMoments(guide-actions.ts:137) · saveChildGrade(scope-actions.ts:83
//     set_kids_child_grade). 웹 홈 legacy 화면은 이 버튼들을 그리지 않지만 서버 액션 자체는 보호자·소유 확인만 한다.
//  ⑪ /kids 레이아웃 — rewards 꺼짐이면 이용 시간 세션(KidsUsageSession) 없이 화면만 감싼다(layout.tsx:38).
//
// 닫히는 것(아래에서 확인): 유닛 퀴즈·보충 제출(actions.ts:115·137) · 확장 쓰기 전부(expansion-actions.ts:16·72) ·
// 다시 만나기/떠올리기(review-actions.ts:23·75) · 별·방·책 읽기·하루 한도(rewards-server.ts:52) · 이용 시간(rewards-actions.ts:113·122).
// 쓰기 RPC 이름: 묶음(bundles)이 꺼진 채 한 스위치만 켜지면 kids_curriculum_write / kids_rewards_write 로 돌아간다(play_* 아님).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES } from '../catalog'

const SWITCHES = ['KIDS_CURRICULUM_ENABLED', 'PLAY_BUNDLES_ENABLED', 'KIDS_REWARDS_ENABLED', 'PLAY_MOTION_ENABLED'] as const
const CHILD = '11111111-1111-4111-8111-111111111111'
const GUARDIAN = 'guardian-1'
const REQUEST = '22222222-2222-4222-8222-222222222222'
const NOW = new Date('2026-12-26T03:00:00Z')
const LEGACY = KIDS_COURSES.find(course => course.id === 'sun-moon-v0-01')!

type Result = { data: unknown; error: unknown; count?: number }
const mocks = vi.hoisted(() => ({
  account: vi.fn(), guardian: vi.fn(), owned: vi.fn(), course: vi.fn(), courses: vi.fn(), unitQuiz: vi.fn(),
  admin: vi.fn(), rpc: vi.fn(), cookieClient: vi.fn(), revalidate: vi.fn(), cookieSet: vi.fn(), headers: vi.fn(),
}))
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }))
vi.mock('next/headers', () => ({ cookies: async () => ({ set: mocks.cookieSet, get: () => undefined }), headers: mocks.headers }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.admin }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.cookieClient }))
vi.mock('../profiles', () => ({
  loadKidsAccount: mocks.account, guardianClient: mocks.guardian, ownedChild: mocks.owned, KIDS_PROFILE_COOKIE: 'kids_profile',
  UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
}))
vi.mock('../load-course', () => ({ loadKidsCourse: mocks.course, loadKidsCourses: mocks.courses, loadKidsUnitQuiz: mocks.unitQuiz }))

import { kidsCurriculumEnabled } from '../curriculum-server'
import { playBundlesEnabled } from '../bundle-server'
import { kidsRewardsEnabled } from '../rewards-server'
import { playMotionEnabled } from '../motion-server'
import { loadPlayHome } from '../home'
import { loadPlayCourse } from '../course-view'
import { loadPlayComplete } from '../complete-view'
import { loadKidsProgress, saveKidsProgress, submitKidsQuizSupportStep, submitKidsUnitQuiz } from '../../actions'
import { loadPlayAssessment, loadPlayExpansion, openPlayPraise, sendPlayPraise, setPlayBookFavorite, setPlayLevel, submitPlayAssessment } from '../expansion-actions'
import { submitPlayRecall, submitPlayReview } from '../review-actions'
import { beginKidsBookRead, beginKidsCourse, beginKidsUsage, equipKidsRoomItem, purchaseKidsRoomItem, recordKidsBookPage, recordKidsUsage, reloadKidsRewards, setKidsDailyLimit } from '../rewards-actions'
import { savePlayLearningSchedule } from '../learning-schedule-actions'
import type { PlayLearningSchedule } from '../learning-schedule'
import { serverActionPort } from '../port'
import { GET as configGET } from '@/app/api/play/v1/config/route'

/** 표마다 정해 둔 결과를 돌려주는 사슬형 가짜 클라이언트. 읽은 표·upsert 를 기록한다. */
function fakeDb(results: Record<string, Result>) {
  const tables: string[] = []
  const upserts: { table: string; row: unknown }[] = []
  const from = (table: string) => {
    tables.push(table)
    const result = results[table] ?? { data: null, error: { message: `unexpected table ${table}` } }
    const chain: Record<string, unknown> = {}
    for (const name of ['select', 'eq', 'order', 'limit', 'in', 'gte', 'range']) chain[name] = () => chain
    chain.maybeSingle = async () => result
    chain.upsert = async (row: unknown) => { upserts.push({ table, row }); return { error: null } }
    chain.then = (resolve: (value: Result) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve(result).then(resolve, reject)
    return chain
  }
  return { db: { from, rpc: vi.fn() }, tables, upserts }
}

let db: ReturnType<typeof fakeDb>
// vitest 1.6 의 vi.stubEnv(key, undefined) 는 문자열 'undefined' 를 넣는다 — 변수를 실제로 지우고 원래 값을 되돌린다.
const saved = new Map<string, string | undefined>()

beforeEach(() => {
  vi.clearAllMocks()
  for (const key of SWITCHES) { saved.set(key, process.env[key]); delete process.env[key] }
  db = fakeDb({ kids_course_progress: { data: { activity_index: 3 }, error: null } })
  mocks.account.mockResolvedValue({ signedIn: true, profiles: [{ id: CHILD, name: '하나', avatar: 'seed' }], selectedId: CHILD, available: true })
  mocks.guardian.mockImplementation(async () => ({ db: db.db, guardianId: GUARDIAN }))
  mocks.owned.mockResolvedValue(undefined)
  mocks.course.mockImplementation(async (id?: string) => ({ course: KIDS_COURSES.find(course => course.id === (id ?? KIDS_COURSES[0].id)) ?? null, reason: 'ready' }))
  mocks.courses.mockResolvedValue([])
  mocks.unitQuiz.mockResolvedValue({ quiz: null, reason: 'content_pending' })
  mocks.admin.mockReturnValue({ rpc: mocks.rpc })
  mocks.rpc.mockResolvedValue({ data: null, error: null })
  mocks.cookieClient.mockRejectedValue(new Error('cookie client must not be created in this test'))
  mocks.headers.mockResolvedValue(new Headers({ origin: 'https://everyen.test', host: 'everyen.test' }))
})
afterEach(() => {
  vi.unstubAllEnvs()
  for (const [key, value] of saved) { if (value === undefined) delete process.env[key]; else process.env[key] = value }
})

describe('스위치 판정 — "1" 만 켜짐', () => {
  it('네 변수가 없으면 네 함수 모두 false', () => {
    for (const key of SWITCHES) expect(process.env[key]).toBeUndefined()
    expect([kidsCurriculumEnabled(), playBundlesEnabled(), kidsRewardsEnabled(), playMotionEnabled()]).toEqual([false, false, false, false])
  })
  it.each(['true', '0', '', 'yes', ' 1', '1 ', 'on', '01'])('값 %j 는 꺼짐', value => {
    for (const key of SWITCHES) vi.stubEnv(key, value)
    expect([kidsCurriculumEnabled(), playBundlesEnabled(), kidsRewardsEnabled(), playMotionEnabled()]).toEqual([false, false, false, false])
  })
  it('값 "1" 만 켜짐(대조)', () => {
    for (const key of SWITCHES) vi.stubEnv(key, '1')
    expect([kidsCurriculumEnabled(), playBundlesEnabled(), kidsRewardsEnabled(), playMotionEnabled()]).toEqual([true, true, true, true])
  })
})

describe('홈 /kids — 닫히지 않고 legacy 로 열린다', () => {
  it('mode legacy + 옛 단일 코스 sun-moon-v0-01, 커리큘럼 전용 키 없음', async () => {
    const home = await loadPlayHome(NOW)
    expect(home.mode).toBe('legacy')
    expect(mocks.course).toHaveBeenCalledTimes(1)
    expect(mocks.course).toHaveBeenCalledWith('sun-moon-v0-01')
    expect(home.availability.course?.id).toBe('sun-moon-v0-01')
    expect(Object.keys(home).sort()).toEqual(['availability', 'initialProgress', 'mode', 'profiles', 'selectedProfileId', 'signedIn'])
    for (const key of ['expansion', 'rewards', 'rewardsEnabled', 'todayBook', 'pictureWalks', 'curriculum', 'books', 'originals', 'review', 'growth', 'recallCorrect']) expect(home).not.toHaveProperty(key)
    // 옛 진도는 보호자 쿠키 클라이언트로 kids_course_progress 한 표만 읽는다(커리큘럼·보상 표를 읽지 않는다).
    expect(home).toMatchObject({ initialProgress: 3, signedIn: true, selectedProfileId: CHILD })
    expect(db.tables).toEqual(['kids_course_progress'])
    expect(mocks.admin).not.toHaveBeenCalled()
  })
  it('아이를 고르지 않았으면 진도 없이 legacy 그대로', async () => {
    mocks.account.mockResolvedValue({ signedIn: false, profiles: [], selectedId: null, available: true })
    const home = await loadPlayHome(NOW)
    expect(home.mode).toBe('legacy')
    expect(home).toMatchObject({ initialProgress: undefined, signedIn: false })
    expect(mocks.guardian).not.toHaveBeenCalled()
  })
})

describe('코스 /kids/course · 완료 /kids/complete', () => {
  it('코스 화면은 legacy-player — motion · rewardsEnabled 키 없음', async () => {
    const view = await loadPlayCourse()
    expect(view).toEqual({ view: 'legacy-player', key: `${CHILD}:sun-moon-v0-01:1`, childId: CHILD, course: LEGACY, initialProgress: 3 })
    expect(view).not.toHaveProperty('motion')
    expect(view).not.toHaveProperty('rewardsEnabled')
    expect(db.tables).toEqual(['kids_course_progress'])
  })
  it('옛 코스를 못 열면 홈 안내(availability 만)', async () => {
    mocks.course.mockResolvedValue({ course: null, reason: 'content_pending' })
    expect(await loadPlayCourse()).toEqual({ view: 'home', availability: { course: null, reason: 'content_pending' } })
  })
  it('완료 화면: 다 끝냈으면 complete + rewardsEnabled false, 오늘의 책·처음 만난 낱말 키 없음', async () => {
    db = fakeDb({ kids_course_progress: { data: { activity_index: LEGACY.activities.length }, error: null } })
    const view = await loadPlayComplete()
    expect(view).toEqual({ view: 'complete', childId: CHILD, course: LEGACY, rewardsEnabled: false })
    for (const key of ['motion', 'todayBook', 'pictureWalks', 'metBefore']) expect(view).not.toHaveProperty(key)
  })
  it('완료 화면: 덜 끝냈으면 none', async () => {
    expect(await loadPlayComplete()).toEqual({ view: 'none' })
  })
})

describe('옛 진도 읽기·쓰기 — 열린 쓰기 경로(legacy)', () => {
  it('saveKidsProgress 는 쿠키 클라이언트 upsert 로 kids_course_progress 에 쓴다 — 특권 RPC 없음', async () => {
    await saveKidsProgress(CHILD, 'sun-moon-v0-01', '1', 2)
    expect(db.upserts).toEqual([{ table: 'kids_course_progress', row: { child_id: CHILD, guardian_id: GUARDIAN, course_id: 'sun-moon-v0-01', revision: '1', activity_index: 2 } }])
    expect(mocks.owned).toHaveBeenCalledWith(db.db, GUARDIAN, CHILD)
    expect(mocks.admin).not.toHaveBeenCalled()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('옛 코스 밖의 코스는 읽기·쓰기 모두 거절', async () => {
    const other = KIDS_COURSES.find(course => course.id !== 'sun-moon-v0-01')!
    await expect(loadKidsProgress(CHILD, other.id, other.revision)).rejects.toThrow()
    await expect(saveKidsProgress(CHILD, other.id, other.revision, 1)).rejects.toThrow()
    expect(db.upserts).toEqual([])
  })
})

describe('닫히는 서버 액션 — 던지고 특권 클라이언트를 만들지 않는다', () => {
  afterEach(() => {
    expect(mocks.admin).not.toHaveBeenCalled()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('커리큘럼: 유닛 퀴즈 · 보충 제출(인증보다 먼저 거절)', async () => {
    await expect(submitKidsUnitQuiz(CHILD, 'sky-things', '1', 1, [])).rejects.toThrow()
    await expect(submitKidsQuizSupportStep(CHILD, 'sky-things', REQUEST, 'q1', 'sun')).rejects.toThrow()
    expect(mocks.guardian).not.toHaveBeenCalled()
  })
  it('확장(묶음): 즐겨찾기 · 칭찬 · 칭찬 열기 · 단계 · 평가 열기 · 평가 제출', async () => {
    await expect(setPlayBookFavorite(CHILD, 'sun-moon', true)).rejects.toThrow()
    await expect(sendPlayPraise(CHILD, 'sun', REQUEST)).rejects.toThrow()
    await expect(openPlayPraise(CHILD, REQUEST)).rejects.toThrow()
    await expect(setPlayLevel(CHILD, 'level-1', REQUEST)).rejects.toThrow()
    await expect(loadPlayAssessment(CHILD, 'placement')).rejects.toThrow()
    await expect(submitPlayAssessment(CHILD, 'placement:level-1:1:1', [])).rejects.toThrow()
    expect(mocks.guardian).not.toHaveBeenCalled()
  })
  it('확장 읽기는 던지지 않고 unavailable(배치 기록 없음)', async () => {
    expect(await loadPlayExpansion(CHILD)).toEqual({ available: false, favorites: [], praise: [], assessments: [], adjustments: [] })
  })
  it('다시 만나기 · 다시 떠올리기', async () => {
    await expect(submitPlayReview(CHILD, 'sun', 'sun')).rejects.toThrow('다시 만나기를 쓸 수 없습니다.')
    await expect(submitPlayRecall(CHILD, 'sun', 'sun', ['sun', 'moon'])).rejects.toThrow('다시 떠올리기를 쓸 수 없습니다.')
    expect(mocks.guardian).not.toHaveBeenCalled()
  })
  it('보상: 코스 시작 · 방 꾸미기 · 하루 한도 · 책 읽기 · 이용 시간', async () => {
    await expect(beginKidsCourse(CHILD, 'sun-moon-v0-01', '1')).rejects.toThrow()
    await expect(purchaseKidsRoomItem(CHILD, 'any-item')).rejects.toThrow()
    await expect(equipKidsRoomItem(CHILD, null, 'seat')).rejects.toThrow()
    await expect(setKidsDailyLimit(CHILD, 30)).rejects.toThrow()
    await expect(beginKidsBookRead(CHILD, 'sun-moon-v0-01', '1', REQUEST)).rejects.toThrow()
    await expect(recordKidsBookPage(CHILD, 'sun-moon-v0-01', '1', REQUEST, 0)).rejects.toThrow()
    await expect(beginKidsUsage(CHILD, REQUEST)).rejects.toThrow()
    await expect(recordKidsUsage(CHILD, REQUEST, 1, true)).rejects.toThrow()
    expect(mocks.guardian).not.toHaveBeenCalled()
  })
  it('보상 다시 읽기는 던지지 않고 unavailable', async () => {
    expect((await reloadKidsRewards(CHILD)).available).toBe(false)
  })
})

describe('쓰기 RPC 이름 — 묶음이 꺼진 채 한 스위치만 켜면 kids_* 로 돌아간다', () => {
  it('보상만 켬: 이용 시간 시작은 kids_rewards_write(play_rewards_write 아님)', async () => {
    vi.stubEnv('KIDS_REWARDS_ENABLED', '1')
    mocks.rpc.mockResolvedValue({ data: { sessionId: REQUEST, nextSequence: 1 }, error: null })
    expect(await beginKidsUsage(CHILD, REQUEST)).toEqual({ sessionId: REQUEST, nextSequence: 1 })
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.rpc).toHaveBeenCalledWith('kids_rewards_write', { p_guardian: GUARDIAN, p_child: CHILD, p_operation: 'usage_begin', p_reference: REQUEST })
  })
  it('커리큘럼만 켬: 첫 코스 진도 저장은 kids_curriculum_write(play_curriculum_write 아님)', async () => {
    vi.stubEnv('KIDS_CURRICULUM_ENABLED', '1')
    db = fakeDb({
      kids_curriculum_progress: { data: [], error: null, count: 0 },
      kids_curriculum_quiz_receipts: { data: [], error: null, count: 0 },
    })
    const first = KIDS_COURSES[0]
    await saveKidsProgress(CHILD, first.id, first.revision, 1)
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.rpc.mock.calls[0][0]).toBe('kids_curriculum_write')
    expect(mocks.rpc.mock.calls[0][1]).toMatchObject({ p_guardian: GUARDIAN, p_child: CHILD, p_operation: 'course', p_ordinal: 0, p_revision: first.revision, p_activity_index: 1 })
    expect(mocks.rpc.mock.calls[0][1]).not.toHaveProperty('p_answers')
    // 묶음 꺼짐: 수준 배정·코스 시작 표를 읽지 않는다.
    expect(db.tables).not.toContain('play_level_assignments')
    expect(db.tables).not.toContain('kids_course_starts')
  })
})

describe('스위치 꺼짐에도 열린 쓰기 명령 — 학습 일정', () => {
  it('/api/play/v1/[command] saveLearningSchedule 은 스위치 가드 없이 play_learning_schedule_write 를 부른다', async () => {
    expect(serverActionPort.saveLearningSchedule).toBe(savePlayLearningSchedule)
    const schedule: PlayLearningSchedule = { days: [1, 3, 5], startMinute: 900, endMinute: 960 }
    let saved = false
    const settings = () => ({ data: saved ? { child_id: CHILD, guardian_id: GUARDIAN, learning_days: schedule.days, learning_start_minute: 900, learning_end_minute: 960 } : null, error: null })
    db = fakeDb({})
    db.db.from = ((table: string) => fakeDb({ [table]: settings() }).db.from(table)) as typeof db.db.from
    mocks.rpc.mockImplementation(async () => { saved = true; return { data: null, error: null } })
    expect(await savePlayLearningSchedule(CHILD, schedule)).toEqual({ available: true, schedule, reason: 'ready' })
    expect(mocks.rpc).toHaveBeenCalledWith('play_learning_schedule_write', { p_guardian: GUARDIAN, p_child: CHILD, p_days: [1, 3, 5], p_start_minute: 900, p_end_minute: 960 })
  })
})

describe('/api/play/v1/config', () => {
  it('flags 셋 모두 false — motion 은 응답에 없다', async () => {
    const response = configGET(new Request('https://everyen.test/api/play/v1/config'))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.flags).toEqual({ curriculum: false, rewards: false, bundles: false })
    expect(body.flags).not.toHaveProperty('motion')
    expect(body).toMatchObject({ api: 'v1', update: 'none' })
  })
})
