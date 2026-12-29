// apps/web/src/app/kids/_data/__tests__/promotion-support.test.ts — M7 1: 승급을 두 번 못 넘으면 도움 한 번, 그 뒤 「도움 받음」 시도
import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ guardian: vi.fn(), owned: vi.fn(), admin: vi.fn(), rpc: vi.fn(), from: vi.fn(), catalog: vi.fn(), curriculum: vi.fn(), quiz: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ guardianClient: mocks.guardian, ownedChild: mocks.owned, UUID: /^[0-9a-f-]{36}$/ }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: mocks.admin }))
vi.mock('../bundle-server', () => ({ playBundlesEnabled: () => true, loadPlayCatalog: mocks.catalog }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumContext: mocks.curriculum }))
vi.mock('../load-course', () => ({ loadKidsUnitQuiz: mocks.quiz }))
import { loadPlayAssessment, submitPlayAssessmentSupport } from '../expansion-actions'
import { promotionSupportDue, PROMOTION_SUPPORT_AFTER } from '../expansion'
import { KIDS_COURSES, KIDS_UNITS } from '../catalog'
import { KIDS_UNIT_QUIZZES, publicKidsQuiz } from '../quiz-catalog'

const child = '11111111-1111-4111-8111-111111111111', guardian = 'guardian'
const level = { id: 'sound-1', title: '처음', order: 1, vLevel: 0, unitIds: KIDS_UNITS.map(unit => unit.id) }
const authored = KIDS_UNIT_QUIZZES.at(-1)!
const attemptId = (n: number) => `promotion:${level.id}:${authored.revision}:${n}`
let receipts: Record<string, unknown>[]

describe('promotionSupportDue', () => {
  const failed = (n: number, extra: Record<string, unknown> = {}) => ({ id: attemptId(n), score: 2, supportAnswers: [], supportCompletedAt: null, ...extra })
  it('asks for help only after two failed attempts, once', () => {
    expect(PROMOTION_SUPPORT_AFTER).toBe(2)
    expect(promotionSupportDue([])).toBeNull()
    expect(promotionSupportDue([failed(1)])).toBeNull()
    expect(promotionSupportDue([failed(1), failed(2)])).toEqual({ attemptId: attemptId(2), index: 0 })
    expect(promotionSupportDue([failed(1), failed(2, { supportAnswers: [{ questionId: 'q', choiceWord: 'w' }, { questionId: 'r', choiceWord: 'w' }] })])).toEqual({ attemptId: attemptId(2), index: 2 })
    expect(promotionSupportDue([failed(1), failed(2, { supportCompletedAt: '2026-12-28T00:00:00Z' }), failed(3)])).toBeNull()
    expect(promotionSupportDue([failed(1), { ...failed(2), score: 4 }])).toBeNull()
  })
})

describe('submitPlayAssessmentSupport', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const base = { child_id: child, guardian_id: guardian, kind: 'promotion', level_id: level.id, quiz_revision: authored.revision, answers: [], score: 1, assisted: false, support_answers: [], support_completed_at: null }
    receipts = [{ ...base, id: attemptId(1), created_at: '2026-12-27T00:00:00Z' }, { ...base, id: attemptId(2), created_at: '2026-12-27T01:00:00Z' }]
    const tables: Record<string, () => Record<string, unknown>[]> = { play_book_favorites: () => [], play_praise: () => [], play_assessment_receipts: () => receipts, play_level_assignments: () => [] }
    mocks.guardian.mockResolvedValue({ db: { from: mocks.from }, guardianId: guardian }); mocks.owned.mockResolvedValue(undefined); mocks.admin.mockReturnValue({ rpc: mocks.rpc })
    mocks.catalog.mockResolvedValue({ units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES, islands: [{ id: 'sound', levels: [level] }] })
    mocks.curriculum.mockResolvedValue({ quizzes: KIDS_UNITS.map(unit => ({ unit_id: unit.id, score: 4, attempt_no: 1, assisted: false })) })
    mocks.quiz.mockResolvedValue({ quiz: publicKidsQuiz(authored) })
    mocks.from.mockImplementation((table: string) => { const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn() }; query.select.mockReturnValue(query); query.eq.mockReturnValue(query); let orders = 0; query.order.mockImplementation(() => ++orders === 2 ? Promise.resolve({ data: tables[table](), count: tables[table]().length, error: null }) : query); return query })
    mocks.rpc.mockImplementation(async (_name: string, args: Record<string, unknown>) => {
      if (args.p_operation === 'assessment_support') { const row = receipts.find(r => r.id === args.p_key)!; row.support_answers = [...(row.support_answers as unknown[]), ...(args.p_answers as unknown[])] }
      return { data: { saved: true }, error: null }
    })
  })
  it('offers the help screen on the second failed promotion attempt', async () => {
    const assessment = await loadPlayAssessment(child, 'promotion', level.id)
    expect(assessment?.support).toEqual({ attemptId: attemptId(2), index: 0 })
    expect(assessment?.id).toBe(attemptId(3))
  })
  it('records only a correct help response, in order', async () => {
    const first = authored.questions[0]
    const wrong = first.choices.find(choice => choice.word !== first.answer)!.word
    expect((await submitPlayAssessmentSupport(child, attemptId(2), first.id, wrong)).correct).toBe(false)
    expect(mocks.rpc).not.toHaveBeenCalled()
    const right = await submitPlayAssessmentSupport(child, attemptId(2), first.id, first.answer)
    expect(right.correct).toBe(true)
    expect(mocks.rpc).toHaveBeenCalledWith('play_expansion_write', expect.objectContaining({ p_operation: 'assessment_support', p_key: attemptId(2), p_answers: [{ questionId: first.id, choiceWord: first.answer }] }))
    expect((await loadPlayAssessment(child, 'promotion', level.id))?.support?.index).toBe(1)
  })
  it('refuses another attempt, a skipped question or a non-help attempt', async () => {
    await expect(submitPlayAssessmentSupport(child, attemptId(1), authored.questions[0].id, authored.questions[0].answer)).rejects.toThrow()
    await expect(submitPlayAssessmentSupport(child, attemptId(2), authored.questions[1].id, authored.questions[1].answer)).rejects.toThrow()
    receipts = receipts.slice(0, 1)
    await expect(submitPlayAssessmentSupport(child, attemptId(2), authored.questions[0].id, authored.questions[0].answer)).rejects.toThrow()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
})
