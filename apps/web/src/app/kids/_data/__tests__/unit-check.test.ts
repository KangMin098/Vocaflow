// apps/web/src/app/kids/_data/__tests__/unit-check.test.ts
import { describe, expect, it } from 'vitest'
import type { GradedQuizQuestion, KidsCurriculumState } from '../curriculum'
import { gradeUnitCheck, islandOfLevel, islandOfUnit, knownUnitIds, perfectQuizStreak, pickUnitCheckQuestions, sameUnitCheckAnswers, unitCheckDue, unitCheckEligible, unitCheckSchemaMissing } from '../unit-check'

const islands = [
  { levels: [{ id: 'l1', unitIds: ['u1', 'u2'] }] },
  { levels: [{ id: 'l2', unitIds: ['u3', 'u4'] }, { id: 'l3', unitIds: ['u5'] }] },
  { levels: [{ id: 'l4', unitIds: ['u6'] }] },
  { levels: [{ id: 'l5', unitIds: ['u7'] }] },
]
const unitIds = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7']
const listen = (id: string, answer = 'cat'): GradedQuizQuestion => ({ id, answer, choices: [{ word: 'cat' }, { word: 'dog' }, { word: 'pig' }] })
const five = () => [1, 2, 3, 4, 5].map(n => listen(`q${n}`))
const first = (unit_id: string, score: number, extra: Partial<{ attempt_no: number; assisted: boolean }> = {}) => ({ unit_id, score, attempt_no: 1, assisted: false, ...extra })
const state = (patch: Partial<KidsCurriculumState> = {}) => ({ status: 'course' as const, unitId: 'u3', dayInUnit: 1, activityIndex: 0, ...patch })

describe('islandOfUnit · islandOfLevel', () => {
  it('섬 순서(1부터)를 카탈로그에서 정한다', () => {
    expect(islandOfUnit('u1', islands)).toBe(1)
    expect(islandOfUnit('u5', islands)).toBe(2)
    expect(islandOfUnit('u6', islands)).toBe(3)
    expect(islandOfUnit('zz', islands)).toBeUndefined()
    expect(islandOfUnit('u1', undefined)).toBeUndefined()
    expect(islandOfLevel('l3', islands)).toBe(2)
    expect(islandOfLevel('nope', islands)).toBeUndefined()
  })
})

describe('unitCheckEligible — 셋 중 하나', () => {
  const base = { schoolGrade: null, placementIslands: [], unitIds, unitId: 'u3', quizzes: [] }
  it('아무 조건도 없으면 뜨지 않는다', () => expect(unitCheckEligible(base)).toBe(false))
  it('school_grade 경계: 0 은 아니고 1 부터', () => {
    expect(unitCheckEligible({ ...base, schoolGrade: 0 })).toBe(false)
    expect(unitCheckEligible({ ...base, schoolGrade: 1 })).toBe(true)
    expect(unitCheckEligible({ ...base, schoolGrade: 12 })).toBe(true)
  })
  it('배치 섬 경계: 1 은 아니고 2 부터', () => {
    expect(unitCheckEligible({ ...base, placementIslands: [1] })).toBe(false)
    expect(unitCheckEligible({ ...base, placementIslands: [1, 2] })).toBe(true)
    expect(unitCheckEligible({ ...base, placementIslands: [3] })).toBe(true)
  })
  it('바로 앞 두 유닛 퀴즈 첫 시도 만점', () => {
    expect(unitCheckEligible({ ...base, quizzes: [first('u1', 5), first('u2', 5)] })).toBe(true)
  })
})

describe('perfectQuizStreak — 경계', () => {
  it('하나만 만점이면 아니다', () => expect(perfectQuizStreak(unitIds, 'u3', [first('u1', 4), first('u2', 5)])).toBe(false))
  it('4점(만점 아님)은 세지 않는다', () => expect(perfectQuizStreak(unitIds, 'u3', [first('u1', 5), first('u2', 4)])).toBe(false))
  it('두 번째 시도 만점·도움 받은 만점은 세지 않는다', () => {
    expect(perfectQuizStreak(unitIds, 'u3', [first('u1', 5), first('u2', 3), first('u2', 5, { attempt_no: 2, assisted: true })])).toBe(false)
    expect(perfectQuizStreak(unitIds, 'u3', [first('u1', 5), first('u2', 5, { assisted: true })])).toBe(false)
  })
  it('이어져야 한다 — 바로 앞 두 유닛만 본다', () => {
    expect(perfectQuizStreak(unitIds, 'u4', [first('u1', 5), first('u2', 5), first('u3', 4)])).toBe(false)
    expect(perfectQuizStreak(unitIds, 'u4', [first('u2', 5), first('u3', 5)])).toBe(true)
  })
  it('앞 유닛이 둘보다 적으면 아니다', () => {
    expect(perfectQuizStreak(unitIds, 'u2', [first('u1', 5)])).toBe(false)
    expect(perfectQuizStreak(unitIds, 'zz', [first('u1', 5), first('u2', 5)])).toBe(false)
  })
})

describe('pickUnitCheckQuestions — 기존 퀴즈의 고르는 문항만', () => {
  it('듣기·읽기 다섯이면 그대로', () => {
    expect(pickUnitCheckQuestions(five())?.map(q => q.id)).toEqual(['q1', 'q2', 'q3', 'q4', 'q5'])
    expect(pickUnitCheckQuestions([...five().slice(0, 4), { ...listen('q5'), skill: 'read', text: 'cat' }])).toHaveLength(5)
  })
  it('말하기·쓰기가 섞이면 그 유닛은 끈다', () => {
    expect(pickUnitCheckQuestions([...five().slice(0, 4), { id: 'q5', skill: 'speak', answer: 'cat', choices: [], target: { word: 'cat' } } as GradedQuizQuestion])).toBeNull()
    expect(pickUnitCheckQuestions([...five().slice(0, 4), { id: 'q5', skill: 'write', answer: 'cat', choices: [], pieces: ['c', 'a', 't'] } as GradedQuizQuestion])).toBeNull()
  })
  it('다섯이 아니거나 없으면 끈다', () => {
    expect(pickUnitCheckQuestions(five().slice(0, 4))).toBeNull()
    expect(pickUnitCheckQuestions(undefined)).toBeNull()
  })
})

describe('unitCheckDue — 유닛 첫날 시작 전, 섬 2~3, 한 번', () => {
  const ok = { state: state(), island: 2, eligible: true, checkedUnitIds: new Set<string>(), hasQuestions: true }
  it('모든 조건이면 뜬다', () => expect(unitCheckDue(ok)).toBe(true))
  it('섬 경계: 1·4 는 아니고 2·3', () => {
    expect(unitCheckDue({ ...ok, island: 1 })).toBe(false)
    expect(unitCheckDue({ ...ok, island: 3 })).toBe(true)
    expect(unitCheckDue({ ...ok, island: 4 })).toBe(false)
    expect(unitCheckDue({ ...ok, island: undefined })).toBe(false)
  })
  it('이미 한 유닛·자격 없음·문항 없음이면 뜨지 않는다', () => {
    expect(unitCheckDue({ ...ok, checkedUnitIds: new Set(['u3']) })).toBe(false)
    expect(unitCheckDue({ ...ok, eligible: false })).toBe(false)
    expect(unitCheckDue({ ...ok, hasQuestions: false })).toBe(false)
  })
  it('유닛을 이미 시작했거나 코스 때가 아니면 뜨지 않는다', () => {
    expect(unitCheckDue({ ...ok, state: state({ dayInUnit: 2 }) })).toBe(false)
    expect(unitCheckDue({ ...ok, state: state({ activityIndex: 1 }) })).toBe(false)
    expect(unitCheckDue({ ...ok, state: state({ status: 'done_today' }) })).toBe(false)
    expect(unitCheckDue({ ...ok, state: state({ status: 'quiz' }) })).toBe(false)
    expect(unitCheckDue({ ...ok, state: state({ promotionLevelId: 'l2' }) })).toBe(false)
    expect(unitCheckDue({ ...ok, state: state({ unitId: null }) })).toBe(false)
  })
})

describe('gradeUnitCheck — 서버 채점', () => {
  const answers = (words: string[]) => words.map((choiceWord, index) => ({ questionId: `q${index + 1}`, choiceWord }))
  it('다섯 모두 맞으면 아는 유닛(first_correct 5)', () => {
    expect(gradeUnitCheck(five(), answers(['cat', 'cat', 'cat', 'cat', 'cat']))).toMatchObject({ firstCorrect: 5, known: true })
  })
  it('넷이면 아는 유닛이 아니다 · 0 도 저장 가능한 값', () => {
    expect(gradeUnitCheck(five(), answers(['cat', 'cat', 'cat', 'cat', 'dog']))).toMatchObject({ firstCorrect: 4, known: false })
    expect(gradeUnitCheck(five(), answers(['dog', 'dog', 'pig', 'pig', 'dog']))).toMatchObject({ firstCorrect: 0, known: false })
  })
  it('보기에 없는 답·문항 순서 위조·길이 오류는 던진다', () => {
    expect(() => gradeUnitCheck(five(), answers(['cow', 'cat', 'cat', 'cat', 'cat']))).toThrow()
    expect(() => gradeUnitCheck(five(), [...answers(['cat', 'cat', 'cat', 'cat', 'cat'])].reverse())).toThrow()
    expect(() => gradeUnitCheck(five(), answers(['cat', 'cat', 'cat', 'cat']))).toThrow()
    expect(() => gradeUnitCheck(five(), [...answers(['cat', 'cat', 'cat', 'cat', 'cat']).slice(0, 4), { questionId: 'q5', choiceWord: 'cat', correct: true }])).toThrow()
  })
})

describe('기록 읽기 도우미', () => {
  it('knownUnitIds 는 다섯 모두 맞은 유닛만', () => {
    expect(knownUnitIds([{ unit_id: 'u3', answers: [], first_correct: 5 }, { unit_id: 'u4', answers: [], first_correct: 4 }])).toEqual(['u3'])
  })
  it('sameUnitCheckAnswers 는 순서·값이 같을 때만', () => {
    const a = [{ questionId: 'q1', choiceWord: 'cat' }]
    expect(sameUnitCheckAnswers([{ questionId: 'q1', choiceWord: 'cat' }], a)).toBe(true)
    expect(sameUnitCheckAnswers([{ questionId: 'q1', choiceWord: 'dog' }], a)).toBe(false)
    expect(sameUnitCheckAnswers(null, a)).toBe(false)
    expect(sameUnitCheckAnswers([], a)).toBe(false)
  })
  it('표 없음(42P01·PGRST205)이면 기능을 끈다', () => {
    expect(unitCheckSchemaMissing({ code: '42P01' })).toBe(true)
    expect(unitCheckSchemaMissing({ code: 'PGRST205' })).toBe(true)
    expect(unitCheckSchemaMissing({ code: '23505' })).toBe(false)
    expect(unitCheckSchemaMissing(null)).toBe(false)
  })
})
