// apps/web/src/app/kids/_data/__tests__/curriculum-actions.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { LEGACY_PLAY_PATH, PLAY_APP_PATH } from '@/lib/brand'
import { KIDS_COURSES, KIDS_UNITS } from '../catalog'
import { KIDS_UNIT_QUIZZES } from '../quiz-catalog'
import type { CurriculumProgress, CurriculumQuizReceipt, KidsCurriculumState } from '../curriculum'

const mocks = vi.hoisted(() => ({ context: vi.fn(), rpc: vi.fn(), service: vi.fn(), course: vi.fn(), enabled: vi.fn(), revalidate: vi.fn(), rewardsEnabled: vi.fn(), beginCourse: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }))
vi.mock('../curriculum-server', () => ({ CURRICULUM_ERROR: 'curriculum unavailable', kidsCurriculumContext: mocks.context, kidsCurriculumEnabled: mocks.enabled }))
vi.mock('../load-course', () => ({ loadKidsCourse: mocks.course }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.service }))
vi.mock('../rewards-server', () => ({ kidsRewardsEnabled: mocks.rewardsEnabled }))
vi.mock('../rewards-actions', () => ({ beginKidsCourse: mocks.beginCourse }))
import { saveKidsProgress, submitKidsQuizSupportStep, submitKidsUnitQuiz } from '../../actions'

const child = '11111111-1111-4111-8111-111111111111'
const authored = KIDS_UNIT_QUIZZES[0]
const answers = authored.questions.map(q => ({ questionId: q.id, choiceWord: q.answer }))
let state: KidsCurriculumState
let quizzes: CurriculumQuizReceipt[]
let progress: CurriculumProgress[]
const receipt = (score = 3): CurriculumQuizReceipt => ({ id: 'receipt', unit_id: authored.unitId, revision: authored.revision, attempt_no: 1, answers, score, assisted: false, submitted_at: '2026-12-07T01:00:00Z', support_answers: [], support_completed_at: null })

describe('Kids curriculum bounded server mutations', () => {
  afterEach(()=>{vi.unstubAllEnvs()})
  beforeEach(() => {
    vi.stubEnv('PLAY_BUNDLES_ENABLED', '')
    vi.clearAllMocks()
    mocks.enabled.mockReturnValue(true)
    mocks.rewardsEnabled.mockReturnValue(false)
    mocks.beginCourse.mockResolvedValue(undefined)
    state = { status: 'quiz', unitId: authored.unitId, dayInUnit: 5, courseId: KIDS_UNITS[0].courseIds[4], activityIndex: 5, completedCourseIds: [...KIDS_UNITS[0].courseIds], quizAttemptNo: 1 }
    quizzes = []; progress = []
    mocks.context.mockImplementation(async () => ({ guardianId: 'guardian', state, quizzes, progress }))
    mocks.service.mockReturnValue({ rpc: mocks.rpc })
    mocks.rpc.mockImplementation(async (_name: string, args: Record<string, unknown>) => {
      if (args.p_operation === 'quiz') quizzes.push({ ...receipt(Number(args.p_score)), attempt_no: Number(args.p_attempt_no), assisted: Number(args.p_attempt_no) > 1 })
      if (args.p_operation === 'support') quizzes[0].support_answers.push(args.p_answers as { questionId: string; choiceWord: string })
      return { error: null }
    })
    mocks.course.mockImplementation(async (id: string) => ({ course: KIDS_COURSES.find(course => course.id === id) }))
  })
  it('does not create a privileged writer when authentication/ownership fails', async () => {
    mocks.context.mockRejectedValue(new Error('ownership'))
    await expect(submitKidsUnitQuiz(child, authored.unitId, '1', 1, answers)).rejects.toThrow('ownership')
    expect(mocks.service).not.toHaveBeenCalled()
  })
  it('requires canonical raw activity response and server-grades it before atomic expansion progress',async()=>{
    vi.stubEnv('PLAY_BUNDLES_ENABLED','1')
    state={...state,status:'course',courseId:KIDS_COURSES[0].id,activityIndex:0}
    const activity=KIDS_COURSES[0].activities[0]
    await expect(saveKidsProgress(child,state.courseId!,'1',1)).rejects.toThrow()
    expect(mocks.service).not.toHaveBeenCalled()
    mocks.rpc.mockImplementation(async(_name:string,args:Record<string,unknown>)=>{progress=[{course_id:state.courseId!,revision:'1',ordinal:0,activity_index:Number(args.p_activity_index),completed_at:null}];return {error:null}})
    await saveKidsProgress(child,state.courseId!,'1',1,{activityId:activity.id,kind:'listen',firstCorrect:true,assisted:true,firstResponse:['moon']})
    expect(mocks.rpc).toHaveBeenCalledWith('play_curriculum_write',expect.objectContaining({p_answers:{activityId:activity.id,kind:'listen',firstResponse:['moon'],assisted:true,correct:false,independent:false,unseen:false}}))
  })
  it('does not accept arbitrary child text or a bare cursor acknowledgement as an activity receipt',async()=>{
    vi.stubEnv('PLAY_BUNDLES_ENABLED','1')
    state={...state,status:'course',courseId:KIDS_COURSES[0].id,activityIndex:0}
    const activity=KIDS_COURSES[0].activities[0]
    await expect(saveKidsProgress(child,state.courseId!,'1',1,{activityId:activity.id,kind:'listen',firstCorrect:true,assisted:false,firstResponse:['private-free-text']})).rejects.toThrow()
    expect(mocks.service).not.toHaveBeenCalled()
    mocks.rpc.mockResolvedValue({error:null})
    await expect(saveKidsProgress(child,state.courseId!,'1',1,{activityId:activity.id,kind:'listen',firstCorrect:true,assisted:false,firstResponse:['sun']})).rejects.toThrow('다시 확인')
  })
  it('checks the raw start/time gate even when a caller invokes progress directly', async () => {
    state = { ...state, status: 'course', courseId: KIDS_COURSES[0].id, activityIndex: 0 }
    mocks.rewardsEnabled.mockReturnValue(true)
    mocks.beginCourse.mockRejectedValueOnce(new Error('time limit'))
    await expect(saveKidsProgress(child, state.courseId!, '1', 1)).rejects.toThrow('time limit')
    expect(mocks.service).not.toHaveBeenCalled()
    await saveKidsProgress(child, state.courseId!, '1', 1)
    expect(mocks.beginCourse).toHaveBeenLastCalledWith(child, state.courseId, '1')
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
  })
  it('does not reconcile the active completion screen when B5 saves the final cursor', async () => {
    state = { ...state, status: 'course', courseId: KIDS_COURSES[0].id, activityIndex: 4 }
    mocks.rewardsEnabled.mockReturnValue(true)
    await saveKidsProgress(child, state.courseId!, '1', 5)
    expect(mocks.rpc).toHaveBeenCalledTimes(1)
    expect(mocks.revalidate).not.toHaveBeenCalled()
  })
  it('keeps new quiz/support writes closed before explicit rollout', async () => {
    mocks.enabled.mockReturnValue(false)
    await expect(submitKidsUnitQuiz(child, authored.unitId, '1', 1, answers)).rejects.toThrow()
    await expect(submitKidsQuizSupportStep(child, authored.unitId, 'receipt', answers[0].questionId, answers[0].choiceWord)).rejects.toThrow()
    expect(mocks.context).not.toHaveBeenCalled(); expect(mocks.service).not.toHaveBeenCalled()
  })
  it('server-grades canonical responses, never accepting a caller score', async () => {
    await submitKidsUnitQuiz(child, authored.unitId, '1', 1, answers)
    expect(mocks.rpc).toHaveBeenCalledWith('kids_curriculum_write', expect.objectContaining({ p_guardian: 'guardian', p_child: child, p_operation: 'quiz', p_ordinal: 4, p_attempt_no: 1, p_answers: answers, p_score: 5 }))
    expect(mocks.context).toHaveBeenCalledTimes(2)
  })
  it('rejects skipped/revision-changed/early quiz attempts', async () => {
    await expect(submitKidsUnitQuiz(child, authored.unitId, 'changed', 1, answers)).rejects.toThrow()
    await expect(submitKidsUnitQuiz(child, authored.unitId, '1', 2, answers)).rejects.toThrow()
    state.status = 'course'
    await expect(submitKidsUnitQuiz(child, authored.unitId, '1', 1, answers)).rejects.toThrow()
    expect(mocks.service).not.toHaveBeenCalled()
  })
  it('replays the same first response without rewriting and rejects changed answers', async () => {
    quizzes = [receipt(5)]; state.status = 'done_today'
    await submitKidsUnitQuiz(child, authored.unitId, '1', 1, answers)
    const changed = answers.map((answer, index) => index ? answer : { ...answer, choiceWord: authored.questions[0].choices.find(c => c.word !== answer.choiceWord)!.word })
    await expect(submitKidsUnitQuiz(child, authored.unitId, '1', 1, changed)).rejects.toThrow('첫 응답')
    expect(mocks.service).not.toHaveBeenCalled()
  })
  it('requires support before retry and rejects a bare completion acknowledgement', async () => {
    quizzes = [receipt()]; state.status = 'support'; state.lastQuiz = { attemptId: 'receipt', score: 3, passed: false, assisted: false }; state.quizAttemptNo = 2
    await expect(submitKidsUnitQuiz(child, authored.unitId, '1', 2, answers)).rejects.toThrow()
    await expect(submitKidsQuizSupportStep(child, authored.unitId, 'receipt', '', '')).rejects.toThrow()
    await expect(submitKidsQuizSupportStep(child, authored.unitId, 'receipt', answers[4].questionId, answers[4].choiceWord)).rejects.toThrow()
    expect(mocks.service).not.toHaveBeenCalled()
  })
  it('grades each ordered support choice and preserves retry exposure separately', async () => {
    quizzes = [receipt()]; state.status = 'support'; state.lastQuiz = { attemptId: 'receipt', score: 3, passed: false, assisted: false }
    const wrong = authored.questions[0].choices.find(c => c.word !== authored.questions[0].answer)!.word
    expect(await submitKidsQuizSupportStep(child, authored.unitId, 'receipt', answers[0].questionId, wrong)).toMatchObject({ correct: false })
    expect(mocks.service).not.toHaveBeenCalled()
    expect(await submitKidsQuizSupportStep(child, authored.unitId, 'receipt', answers[0].questionId, answers[0].choiceWord)).toMatchObject({ correct: true })
    expect(mocks.rpc).toHaveBeenCalledWith('kids_curriculum_write', expect.objectContaining({ p_operation: 'support', p_attempt_no: 1, p_activity_index: 1, p_answers: answers[0] }))
    expect(quizzes[0]).toMatchObject({ score: 3, assisted: false })
  })
  it('replays a confirmed support step without another write', async () => {
    quizzes = [receipt()]; quizzes[0].support_answers = [answers[0]]
    state.status = 'support'; state.lastQuiz = { attemptId: 'receipt', score: 3, passed: false, assisted: false }
    expect(await submitKidsQuizSupportStep(child, authored.unitId, 'receipt', answers[0].questionId, answers[0].choiceWord)).toMatchObject({ correct: true })
    expect(mocks.service).not.toHaveBeenCalled()
  })
  it('only advances the current course cursor once and never falls back to legacy writes', async () => {
    state = { ...state, status: 'course', courseId: KIDS_COURSES[0].id, activityIndex: 2 }
    await expect(saveKidsProgress(child, state.courseId!, '1', 4)).rejects.toThrow()
    await saveKidsProgress(child, state.courseId!, '1', 3)
    expect(mocks.rpc).toHaveBeenCalledWith('kids_curriculum_write', expect.objectContaining({ p_operation: 'course', p_ordinal: 0, p_activity_index: 3 }))
    expect(mocks.revalidate).not.toHaveBeenCalled()
    state.status = 'done_today'
    await expect(saveKidsProgress(child, KIDS_COURSES[1].id, '1', 1)).rejects.toThrow()
  })
  it('refreshes only the home page after the final activity, preserving active play before then', async () => {
    state = { ...state, status: 'course', courseId: KIDS_COURSES[0].id, activityIndex: 4 }
    await saveKidsProgress(child, state.courseId!, '1', 5)
    expect(mocks.revalidate.mock.calls).toEqual([
      [LEGACY_PLAY_PATH, 'page'],
      [PLAY_APP_PATH, 'page'],
    ])
  })
  it('fails closed on RPC errors and changed owner during receipt reload', async () => {
    mocks.rpc.mockResolvedValueOnce({ error: { message: 'blocked' } })
    await expect(submitKidsUnitQuiz(child, authored.unitId, '1', 1, answers)).rejects.toThrow('저장')
    mocks.context.mockResolvedValueOnce({ guardianId: 'guardian', state, quizzes, progress }).mockRejectedValueOnce(new Error('ownership changed'))
    await expect(submitKidsUnitQuiz(child, authored.unitId, '1', 1, answers)).rejects.toThrow('ownership')
  })
  it('does not treat an RPC acknowledgement without an actual receipt as saved', async () => {
    mocks.rpc.mockResolvedValue({ error: null })
    await expect(submitKidsUnitQuiz(child, authored.unitId, '1', 1, answers)).rejects.toThrow('다시 확인')
  })
})

describe('Kids curriculum SQL boundary', () => {
  const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261207200000_kids_curriculum.sql'), 'utf8')
  it('keeps writes service-only and serializes each child', () => {
    expect(sql).toContain("auth.role() IS DISTINCT FROM 'service_role'")
    expect(sql).toContain('guardian_id = p_guardian FOR UPDATE')
    expect(sql).toContain('FROM PUBLIC,anon,authenticated')
    expect(sql).not.toMatch(/GRANT (?:INSERT|UPDATE|DELETE)/)
    expect(sql.match(/ENABLE ROW LEVEL SECURITY/g)).toHaveLength(2)
  })
  it('protects KST daily completion and immutable first responses', () => {
    expect(sql).toContain('kids_curriculum_one_completion_per_kst_day')
    expect(sql).toContain('One course per KST day')
    expect(sql).toContain('Immutable quiz response conflict')
    expect(sql).toContain('p_attempt_no>1')
    expect(sql).toContain('Support sequence required')
    expect(sql).toContain('CASE WHEN p_activity_index=5 THEN stamp ELSE NULL END')
  })
  it('copies the legacy first course once without changing or deleting legacy rows', () => {
    const routine = sql.slice(sql.indexOf('CREATE FUNCTION'))
    expect(routine).not.toContain('kids_course_progress')
    expect(sql).toContain("course_id='sun-moon-v0-01' AND revision='1' AND activity_index>0")
    expect(sql).not.toMatch(/(?:UPDATE|DELETE FROM) public\.kids_course_progress/)
    expect(sql).not.toMatch(/\b(?:DROP TABLE|TRUNCATE)\b/)
  })
})
