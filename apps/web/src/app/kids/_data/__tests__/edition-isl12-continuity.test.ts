// apps/web/src/app/kids/_data/__tests__/edition-isl12-continuity.test.ts
// @vitest-environment node
// 섬 1·2 새 판(isl12-e2) 이어 하기(60차): 옛 판(story-island-release@1)에서 기록이 있는 아이가 새 판(@2)으로 넘어가도
// 다음 코스 · 끝낸 코스 수 · 진행 줄 · 활동 영수증 · 확인 영수증 · 복습 낱말 · 지금 유닛/자리가 그대로인지 본다.
// 아이 기록은 고정 자료(아래 만든 아이 넷)다 — DB 에는 닿지 않는다.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import type { KidsActivity } from '@/components/kids/contracts'
import { editionIdMap, readPlayEdition } from '@/lib/play-content/play-edition'
import { catalogCourse, catalogQuiz, validatePlayBundle, type PlayBundle, type PlayCatalog } from '../bundles'
import { projectCurriculum, type CurriculumProgress, type CurriculumQuizReceipt } from '../curriculum'
import { receiptEvidence, reviewWords, wordMemory, type WordEvidence } from '../word-memory'
import { stairOfCourse } from '../receipt-response'
import { currentStage } from '../day-plan-server'

const root = resolve(process.cwd(), '../..')
const base = validatePlayBundle(JSON.parse(readFileSync(resolve(root, 'scripts/play/bundle/dev-channel/story-island-release.manifest.json'), 'utf8')))
const editionBlock = JSON.parse(readFileSync(resolve(root, 'scripts/play/edition/isl12-e2/edition.json'), 'utf8'))
const next = validatePlayBundle({ ...base, revision: '2', edition: editionBlock }) as PlayBundle
const counts = (b: PlayBundle) => new Map(b.courses.map(c => [`${c.id}:${c.revision}`, c.activities.length]))

/** 옛 판 기록 한 벌 — 활동 영수증은 (코스 id · revision · 활동 순번 · 응답). */
type ActivityReceipt = { course_id: string; revision: string; activity_index: number; correct: boolean; at: string }
type Kid = { name: string; progress: CurriculumProgress[]; quizzes: CurriculumQuizReceipt[]; activities: ActivityReceipt[]; startOrdinal?: number; now: Date }

const NOW = new Date('2027-01-20T09:00:00Z')
function kid(name: string, done: number, opts: { partial?: number; quizFail?: boolean; startOrdinal?: number; today?: boolean } = {}): Kid {
  const start = opts.startOrdinal ?? 0
  const ids = base.units.flatMap(u => u.courseIds)
  const progress: CurriculumProgress[] = []
  const activities: ActivityReceipt[] = []
  const quizzes: CurriculumQuizReceipt[] = []
  for (let i = 0; i < done; i++) {
    const ordinal = start + i
    const course = base.courses.find(c => c.id === ids[ordinal])!
    const at = opts.today && i === done - 1 ? '2027-01-20T08:30:00Z' : new Date(Date.UTC(2027, 0, 1, 9) + i * 3600000).toISOString()
    progress.push({ course_id: course.id, revision: course.revision, ordinal, activity_index: course.activities.length, completed_at: at })
    course.activities.forEach((_, index) => activities.push({ course_id: course.id, revision: course.revision, activity_index: index, correct: (ordinal + index) % 3 !== 0, at }))
    if (ordinal % 5 === 4) {
      const unit = base.units[Math.floor(ordinal / 5)]
      const quiz = catalogQuiz(base, unit.id)!
      const fail = opts.quizFail && i === done - 1
      const answers = quiz.questions.map((q, n) => ({ questionId: q.id, choiceWord: fail && n < 3 ? 'zzz' : (q as { answer: string }).answer }))
      const score = answers.filter(a => a.choiceWord !== 'zzz').length
      quizzes.push({ id: `${unit.id}-1`, unit_id: unit.id, revision: quiz.revision, attempt_no: 1, answers, score, assisted: false, submitted_at: at, support_answers: [], support_completed_at: null })
    }
  }
  if (opts.partial) {
    const course = base.courses.find(c => c.id === ids[start + done])!
    progress.push({ course_id: course.id, revision: course.revision, ordinal: start + done, activity_index: opts.partial, completed_at: null })
    for (let index = 0; index < opts.partial; index++) activities.push({ course_id: course.id, revision: course.revision, activity_index: index, correct: true, at: '2027-01-20T08:00:00Z' })
  }
  return { name, progress, quizzes, activities, startOrdinal: opts.startOrdinal, now: NOW }
}

const KIDS: Kid[] = [
  kid('섬 1 가운데 · 코스 하다 멈춤', 37, { partial: 2 }),
  kid('섬 1 유닛 확인 못 넘음(도움 자리)', 40, { quizFail: true }),
  kid('섬 2 시작 배정 · 오늘 끝냄', 23, { startOrdinal: base.units.findIndex(u => u.id === base.islands[1].levels[0].unitIds[0]) * 5, today: true }),
  kid('섬 2 끝 무렵', 300, { partial: 1 }),
]

function view(bundle: PlayBundle, child: Kid) {
  const catalog: PlayCatalog = bundle
  const state = projectCurriculum(bundle.units, child.progress, child.quizzes, child.now, counts(bundle), child.startOrdinal)
  const evidence: WordEvidence[] = child.activities.flatMap(r => {
    const course = catalogCourse(catalog, r.course_id, r.revision)
    const activity = course?.activities[r.activity_index] as KidsActivity | undefined
    return activity ? receiptEvidence(activity, { correct: r.correct, assisted: false }, new Date(r.at)) : []
  })
  return {
    state,
    found: {
      progress: child.progress.filter(r => catalogCourse(catalog, r.course_id, r.revision)).length,
      activities: child.activities.filter(r => catalogCourse(catalog, r.course_id, r.revision)?.activities[r.activity_index]).length,
      quizzes: child.quizzes.filter(r => catalogQuiz(catalog, r.unit_id, r.revision)).length,
    },
    activityBodies: child.activities.map(r => catalogCourse(catalog, r.course_id, r.revision)?.activities[r.activity_index]),
    quizBodies: child.quizzes.map(r => catalogQuiz(catalog, r.unit_id, r.revision)),
    evidence: evidence.length,
    review: reviewWords(evidence, child.now).map(m => m.word),
    memory: [...wordMemory(evidence, child.now).values()].map(m => `${m.word}:${m.reviews}:${m.lapses}`).sort(),
    island: state.unitId ? stairOfCourse({ unitId: state.unitId }, bundle.islands) ?? null : null,
    stage: currentStage(state.unitId, bundle.islands),
  }
}

describe('섬 1·2 새 판 이어 하기 — @1 기록이 @2 에서 그대로', () => {
  it('the new edition is a real new revision with the edition block and the same addresses', () => {
    expect(next.revision).toBe('2')
    expect(readPlayEdition({ edition: editionBlock })?.id).toBe('isl12-e2')
    expect(editionIdMap(base, next).changed).toEqual([])
  })

  for (const child of KIDS) {
    it(`${child.name}: same next course, same counts, nothing lost or reset`, () => {
      const before = view(base, child)
      const after = view(next, child)
      // 기록이 실제로 있어야 시험이 뜻이 있다.
      expect(child.progress.length).toBeGreaterThan(0)
      expect(before.evidence).toBeGreaterThan(0)
      expect(before.found).toEqual({ progress: child.progress.length, activities: child.activities.length, quizzes: child.quizzes.length })
      // 새 판에서 모든 기록이 찾힌다(빠짐 0).
      expect(after.found).toEqual(before.found)
      expect(after.activityBodies).toEqual(before.activityBodies)
      expect(after.quizBodies).toEqual(before.quizBodies)
      // 다음 코스 · 상태 · 유닛 · 자리(하루 · 활동 순번) · 끝낸 코스 · 확인 시도 번호가 같다.
      expect(after.state).toEqual(before.state)
      expect(after.state.completedCourseIds).toHaveLength(child.progress.filter(r => r.completed_at).length)
      // 복습 낱말 · 낱말 기억이 같다(되돌려지지 않음).
      expect(after.evidence).toBe(before.evidence)
      expect(after.review).toEqual(before.review)
      expect(after.memory).toEqual(before.memory)
      expect(after.island).toBe(before.island)
      expect(after.stage).toBe(before.stage)
    })
  }

  it('the fixture children sit where they should (mid course · quiz support · assigned start done today · island 2)', () => {
    const states = KIDS.map(child => view(next, child))
    expect(states[0].state).toMatchObject({ status: 'course', activityIndex: 2 })
    expect(['quiz', 'support']).toContain(states[1].state.status)
    expect(states[2].state.status).toBe('done_today')
    expect(states[2].island).toBe(2)
    expect(states[3].island).toBe(2)
  })
})
