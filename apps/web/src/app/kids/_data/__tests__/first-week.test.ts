// apps/web/src/app/kids/_data/__tests__/first-week.test.ts
// F3 「영어가 처음인 아이의 첫 주」 — 실력 확인을 건너뛴 아이(레벨 배정 0)가 7일 동안 매일 다음 코스를 만나고,
// 하루에 하나만 열리며(끝내면 그날은 done_today), 날마다 처음 보는 낱말이 생기는지 시계를 주입해 걷는다.
// 첫날은 2026-12-14 실제 저장 걷기로 확인했다 — 둘째 날부터는 앱 전역에 시계 주입이 없어 이 모의로 대신한다.
import { describe, expect, it, vi } from 'vitest'
import { KIDS_COURSES, KIDS_UNITS } from '../catalog'
import { projectCurriculum, type CurriculumProgress, type CurriculumQuizReceipt } from '../curriculum'

vi.mock('server-only', () => ({}))

const DAY = 24 * 60 * 60 * 1000
const firstMorning = Date.parse('2026-12-14T00:30:00Z') // 서울 09:30
const reload = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
const wordsOf = (courseId: string): Set<string> => {
  const course = KIDS_COURSES.find(item => item.id === courseId)!
  return new Set(course.activities.flatMap(activity => 'target' in activity && activity.target && typeof activity.target === 'object' && 'word' in activity.target ? [String(activity.target.word)] : []))
}

describe('first week for a child new to English (start from the beginning)', () => {
  it('opens one new course per day for seven days with new words each day', () => {
    const progress: CurriculumProgress[] = []
    const quizzes: CurriculumQuizReceipt[] = []
    const seenWords = new Set<string>()
    const met: string[] = []
    const read = (now: Date) => projectCurriculum(KIDS_UNITS, reload(progress), reload(quizzes), now, new Map(), 0)

    for (let day = 0; day < 7; day++) {
      const morning = new Date(firstMorning + day * DAY)
      const state = read(morning)
      const ordinal = progress.length
      if (ordinal > 0 && ordinal % 5 === 0) {
        // 다섯 코스 뒤에는 단원 확인이 먼저 온다 — 통과시키고 같은 날 다음 코스로
        expect(state.status).toBe('quiz')
        quizzes.push({ id: `q-${ordinal}`, unit_id: KIDS_UNITS[ordinal / 5 - 1].id, attempt_no: 1, score: 5, assisted: false, support_answers: [], support_completed_at: null } as unknown as CurriculumQuizReceipt)
      }
      const open = read(morning)
      const course = KIDS_COURSES[ordinal]
      expect(open).toMatchObject({ status: 'course', courseId: course.id, activityIndex: 0, dayInUnit: ordinal % 5 + 1 })

      const fresh = [...wordsOf(course.id)].filter(word => !seenWords.has(word))
      expect(fresh.length, `day ${day + 1} should bring a word not met before`).toBeGreaterThan(0)
      for (const word of wordsOf(course.id)) seenWords.add(word)
      met.push(...fresh)

      const finished = new Date(morning.getTime() + 20 * 60 * 1000)
      progress.push({ course_id: course.id, revision: course.revision, ordinal, activity_index: course.activities.length, completed_at: finished.toISOString() })
      const evening = read(new Date(firstMorning + day * DAY + 12 * 60 * 60 * 1000))
      // 그날은 하나만 — 단원 다섯째 코스를 끝낸 날만 단원 확인이 바로 열린다
      expect(evening).toMatchObject(ordinal % 5 === 4 ? { status: 'quiz', unitId: KIDS_UNITS[Math.floor(ordinal / 5)].id } : { status: 'done_today', courseId: course.id })
    }
    expect(new Set(progress.map(row => row.course_id)).size).toBe(7)
    expect(new Set(met).size).toBe(met.length)
  })

  it('does not skip a course or pile up days after a long absence in the first week', () => {
    const course = KIDS_COURSES[0]
    const progress: CurriculumProgress[] = [{ course_id: course.id, revision: course.revision, ordinal: 0, activity_index: course.activities.length, completed_at: new Date(firstMorning).toISOString() }]
    const later = projectCurriculum(KIDS_UNITS, progress, [], new Date(firstMorning + 10 * DAY), new Map(), 0)
    expect(later).toMatchObject({ status: 'course', courseId: KIDS_COURSES[1].id, activityIndex: 0, dayInUnit: 2 })
  })
})
