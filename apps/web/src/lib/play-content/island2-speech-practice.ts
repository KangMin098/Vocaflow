// apps/web/src/lib/play-content/island2-speech-practice.ts
// 섬 2의 완료한 정확한 코스 판에서만 그림 말하기 연습을 만든다. 평가·성장 영수증은 만들지 않는다.
import { activityWords, isKidsAsset, type KidsActivity, type KidsCourse } from '@/components/kids/contracts'

type Island = { id: string; levels: readonly { unitIds: readonly string[] }[] }
type Progress = { course_id: string; revision: string; completed_at: string | null }
export type CompletedCourseKey = { id: string; revision: string }

/** 서버에서 소유권 확인한 진도와 안전하게 읽은 현재 코스의 정확한 판만 교차한다. */
export function island2CompletedCourses(islands: readonly Island[], courses: readonly KidsCourse[], progress: readonly Progress[]): CompletedCourseKey[] {
  const units = new Set(islands.find(island => island.id === 'letter-island')?.levels.flatMap(level => [...level.unitIds]) ?? [])
  const completed = new Set(progress.filter(row => !!row.completed_at).map(row => `${row.course_id}\0${row.revision}`))
  return courses.filter(course => !!course.unitId && units.has(course.unitId) && completed.has(`${course.id}\0${course.revision}`))
    .map(course => ({ id: course.id, revision: course.revision }))
}

/** 아이가 완료한 코스에서 실제 보여 준 그림만 연습으로 사용한다. */
export function speechPracticeActivities(course: KidsCourse, eligible: readonly CompletedCourseKey[]): KidsActivity[] {
  if (!eligible.some(item => item.id === course.id && item.revision === course.revision)) return []
  const seen = new Set<string>()
  return course.activities.flatMap(activity => activityWords(activity).flatMap(word => {
    const key = word.word.toLowerCase()
    const id = `speak-practice:${course.id}:${key}`
    if (seen.has(key) || !/^[a-z]+$/.test(key) || !/^[a-zA-Z0-9:_-]{1,120}$/.test(id) || !word.ko.trim() || !word.picture || !isKidsAsset(word.picture.src) || !isKidsAsset(word.audio)) return []
    seen.add(key)
    return [{ id, kind: 'say-picture', target: word, instruction: 'Look and say.', instructionAudio: '' } satisfies KidsActivity]
  }))
}
