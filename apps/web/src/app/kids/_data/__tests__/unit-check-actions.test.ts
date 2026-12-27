// apps/web/src/app/kids/_data/__tests__/unit-check-actions.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { KidsCurriculumState } from '../curriculum'

const mocks = vi.hoisted(() => ({ context: vi.fn() }))
vi.mock('server-only', () => ({}))
vi.mock('../curriculum-server', () => ({ CURRICULUM_ERROR: 'curriculum', kidsCurriculumContext: mocks.context }))
// 승인 ③: 기본은 「함수 없음」(SQL 적용 전 — 지금처럼 직접 쓴다).
const unitByServer = vi.hoisted(() => vi.fn<[unknown, unknown], Promise<'saved' | 'missing'>>(async () => 'missing'))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ admin: true }) }))
vi.mock('../server-record-rpc', () => ({ recordUnitCheckByServer: unitByServer }))
import { submitPlayUnitCheck } from '../unit-check-actions'
import { loadUnitCheck, loadUnitCheckFor } from '../unit-check-server'

const CHILD = '11111111-1111-4111-8111-111111111111'
const words = ['cat', 'dog', 'pig']
const quiz = (unitId: string) => ({ id: `${unitId}-quiz`, unitId, revision: '1', questions: [1, 2, 3, 4, 5].map(n => ({ id: `${unitId}-q${n}`, answer: 'cat', promptAudio: `/a${n}.wav`, choices: words.map(word => ({ word, ko: word, image: '' })) })) })
const catalog = {
  islands: [{ id: 'i1', title: '', vLevel: 0, levels: [{ id: 'l1', title: '', order: 1, vLevel: 0, unitIds: ['u1', 'u2'] }] }, { id: 'i2', title: '', vLevel: 1, levels: [{ id: 'l2', title: '', order: 2, vLevel: 1, unitIds: ['u3'] }] }],
  units: ['u1', 'u2', 'u3'].map(id => ({ id, courseIds: [] })),
  courses: [], quizzes: ['u1', 'u2', 'u3'].map(quiz), unitChecks: ['u1', 'u2', 'u3'].map(quiz),
}

type Table = { rows: Record<string, unknown>[]; error?: { code: string } | null }
let tables: Record<string, Table>
let inserted: Record<string, unknown>[]
let insertError: { code: string } | null
function db() {
  return {
    from(name: string) {
      const filters: [string, unknown][] = []
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => { filters.push([column, value]); return query },
        maybeSingle: async () => { const t = tables[name]; return { data: t.error ? null : t.rows.find(row => filters.every(([c, v]) => c === 'id' || c === 'guardian_id' || row[c] === v)) ?? null, error: t.error ?? null } },
        insert: async (row: Record<string, unknown>) => { if (insertError) return { error: insertError }; inserted.push(row); tables.play_unit_checks.rows.push(row); return { error: null } },
        then: (resolve: (value: unknown) => void) => { const t = tables[name]; resolve({ data: t.error ? null : t.rows.filter(row => filters.every(([c, v]) => c === 'guardian_id' || row[c] === v)), error: t.error ?? null }) },
      }
      return query
    },
  }
}
const courseState = (patch: Partial<KidsCurriculumState> = {}): KidsCurriculumState => ({ status: 'course', unitId: 'u3', dayInUnit: 1, courseId: 'c3-1', activityIndex: 0, completedCourseIds: [], quizAttemptNo: 1, ...patch })
let state: KidsCurriculumState
const context = () => ({ db: db(), guardianId: 'g', state, quizzes: [], catalog })
const answers = (word = 'cat') => [1, 2, 3, 4, 5].map(n => ({ questionId: `u3-q${n}`, choiceWord: word }))

beforeEach(() => {
  state = courseState()
  inserted = []
  insertError = null
  tables = { play_unit_checks: { rows: [] }, kids_child_profiles: { rows: [{ school_grade: 1 }] }, play_level_assignments: { rows: [] } }
  mocks.context.mockImplementation(async () => context())
})

describe('loadUnitCheck', () => {
  it('7세 이상 대용(school_grade 1)·섬 2 유닛 첫날 시작 전이면 정답 없는 문항을 낸다', async () => {
    const snapshot = await loadUnitCheck(CHILD, context() as never)
    expect(snapshot.due?.unitId).toBe('u3')
    expect(snapshot.due?.quiz.questions).toHaveLength(5)
    expect(JSON.stringify(snapshot.due?.quiz)).not.toContain('"answer"')
  })
  it('들머리 전용 문항이 없으면 유닛 퀴즈 문항으로 대신하지 않고 뜨지 않는다(첫 시도 오염 방지)', async () => {
    const snapshot = await loadUnitCheck(CHILD, { ...context(), catalog: { ...catalog, unitChecks: undefined } } as never)
    expect(snapshot.due).toBeNull()
  })
  it('school_grade 0 · 배치 없음 · 연속 만점 없음이면 뜨지 않는다', async () => {
    tables.kids_child_profiles.rows = [{ school_grade: 0 }]
    expect((await loadUnitCheck(CHILD, context() as never)).due).toBeNull()
  })
  it('배치 섬 2 이면 뜬다', async () => {
    tables.kids_child_profiles.rows = [{ school_grade: null }]
    tables.play_level_assignments.rows = [{ level_id: 'l2', source: 'placement', child_id: CHILD }]
    expect((await loadUnitCheck(CHILD, context() as never)).due?.unitId).toBe('u3')
  })
  it('섬 1 유닛에서는 뜨지 않는다', async () => {
    state = courseState({ unitId: 'u2' })
    expect((await loadUnitCheck(CHILD, context() as never)).due).toBeNull()
  })
  it('표가 없으면(42P01) 기능을 끈다', async () => {
    tables.play_unit_checks.error = { code: '42P01' }
    expect(await loadUnitCheck(CHILD, context() as never)).toMatchObject({ enabled: false, due: null })
  })
  it('이미 한 유닛은 다시 뜨지 않고, 다섯 모두면 아는 유닛', async () => {
    tables.play_unit_checks.rows = [{ unit_id: 'u3', answers: answers(), first_correct: 5, child_id: CHILD }]
    expect(await loadUnitCheck(CHILD, context() as never)).toMatchObject({ due: null, knownUnitIds: ['u3'] })
  })
  it('loadUnitCheckFor 는 유닛을 시작한 뒤에는 DB 를 읽지 않는다', async () => {
    expect((await loadUnitCheckFor(CHILD, courseState({ activityIndex: 1 }))).due).toBeNull()
    expect(mocks.context).not.toHaveBeenCalled()
    expect((await loadUnitCheckFor(CHILD, courseState())).due?.unitId).toBe('u3')
  })
})

describe('submitPlayUnitCheck', () => {
  it('서버가 채점해 한 번 저장한다(answers 5, first_correct)', async () => {
    await expect(submitPlayUnitCheck(CHILD, 'u3', answers('dog'))).resolves.toEqual({ saved: true })
    expect(inserted).toEqual([{ child_id: CHILD, guardian_id: 'g', unit_id: 'u3', answers: answers('dog'), first_correct: 0 }])
  })
  it('다섯 모두 맞으면 first_correct 5', async () => {
    await submitPlayUnitCheck(CHILD, 'u3', answers())
    expect(inserted[0].first_correct).toBe(5)
  })
  it('같은 응답 재전송은 통과, 다른 응답은 거절(저장은 한 번)', async () => {
    await submitPlayUnitCheck(CHILD, 'u3', answers())
    await expect(submitPlayUnitCheck(CHILD, 'u3', answers())).resolves.toEqual({ saved: true })
    await expect(submitPlayUnitCheck(CHILD, 'u3', answers('dog'))).rejects.toThrow()
    expect(inserted).toHaveLength(1)
  })
  it('뜨지 않을 유닛·위조 응답·표 없음은 거절한다', async () => {
    await expect(submitPlayUnitCheck(CHILD, 'u2', answers())).rejects.toThrow()
    await expect(submitPlayUnitCheck(CHILD, 'u3', answers('cow'))).rejects.toThrow()
    tables.play_unit_checks.error = { code: 'PGRST205' }
    await expect(submitPlayUnitCheck(CHILD, 'u3', answers())).rejects.toThrow()
    expect(inserted).toHaveLength(0)
  })
  it('동시 저장(23505)은 저장된 응답과 같을 때만 통과', async () => {
    insertError = { code: '23505' }
    tables.play_unit_checks.rows = []
    await expect(submitPlayUnitCheck(CHILD, 'u3', answers())).rejects.toThrow()
  })
  it('승인 ③: 서버 함수가 있으면 그것으로만 쓴다(서버 채점 값을 넘기고 직접 INSERT 없음)', async () => {
    unitByServer.mockResolvedValueOnce('saved')
    await expect(submitPlayUnitCheck(CHILD, 'u3', answers())).resolves.toEqual({ saved: true })
    expect(inserted).toHaveLength(0)
    expect(unitByServer).toHaveBeenLastCalledWith({ admin: true }, { guardianId: 'g', childId: CHILD, unitId: 'u3', answers: answers(), firstCorrect: 5 })
  })
  it('승인 ③: 서버 함수가 거절하면 직접 쓰기로 우회하지 않는다', async () => {
    unitByServer.mockRejectedValueOnce(new Error('Unit check not saved'))
    await expect(submitPlayUnitCheck(CHILD, 'u3', answers())).rejects.toThrow()
    expect(inserted).toHaveLength(0)
  })
})
