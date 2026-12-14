// apps/web/src/app/kids/_data/quiz-catalog.ts
import 'server-only'
import type { KidsUnitQuiz, KidsUnitQuizQuestion } from '@/components/kids/contracts'
import { CURRICULUM_MEDIA, quizWord, type CurriculumUnit, type CurriculumWord } from './content-words'

export interface AuthoredKidsQuiz extends Omit<KidsUnitQuiz, 'questions'> { questions: (KidsUnitQuizQuestion & { answer: string })[] }
// Fixed authored choices probe the unit's contrasts with a different voice and object art.
// The caller projects away answer before sending the question to a child-facing client.
const CHECKS: Record<CurriculumUnit, readonly [CurriculumWord, readonly CurriculumWord[]][]> = {
  'sky-things': [
    ['moon', ['sun', 'moon', 'star']], ['rain', ['rain', 'sun', 'moon']],
    ['cup', ['book', 'hat', 'cup']], ['egg', ['egg', 'cup', 'hat']], ['blue', ['red', 'blue', 'star']],
  ],
  colors: [
    ['pink', ['pink', 'red', 'orange']], ['brown', ['green', 'brown', 'blue']],
    ['yellow', ['orange', 'white', 'yellow']], ['black', ['black', 'white', 'brown']], ['green', ['blue', 'green', 'yellow']],
  ],
  numbers: [
    ['two', ['one', 'two', 'three']], ['four', ['four', 'three', 'five']],
    ['six', ['five', 'seven', 'six']], ['eight', ['eight', 'seven', 'nine']], ['ten', ['nine', 'ten', 'eight']],
  ],
  animals: [
    ['bird', ['bear', 'bird', 'fish']], ['cow', ['cow', 'cat', 'dog']],
    ['dog', ['cat', 'bear', 'dog']], ['fish', ['fish', 'bird', 'cow']], ['bear', ['dog', 'bear', 'cat']],
  ],
}

export const KIDS_UNIT_QUIZZES: readonly AuthoredKidsQuiz[] = (Object.keys(CHECKS) as CurriculumUnit[]).map(unitId => ({
  id: `${unitId}-quiz-v0`, unitId, revision: '1',
  questions: CHECKS[unitId].map(([answer, choices], index) => ({
    id: `${unitId}-check-${index + 1}`, answer, promptAudio: `${CURRICULUM_MEDIA}/quiz-${unitId}-check-${index + 1}.wav`, choices: choices.map(quizWord),
  })),
}))

export function publicKidsQuiz(quiz: AuthoredKidsQuiz): KidsUnitQuiz {
  return { id: quiz.id, unitId: quiz.unitId, revision: quiz.revision, questions: quiz.questions.map(publicQuizQuestion) }
}

/** 정답을 뺀 명시 투영 — 네 기능 문항의 선택 필드는 있을 때만 싣는다(섬 1~2 듣기 문항은 예전과 같은 모양). */
export function publicQuizQuestion({ id, promptAudio, choices, skill, text, target, picture, pieces, join }: KidsUnitQuizQuestion): KidsUnitQuizQuestion {
  return { id, promptAudio, choices, ...(skill ? { skill } : {}), ...(text !== undefined ? { text } : {}), ...(target ? { target } : {}), ...(picture ? { picture } : {}), ...(pieces ? { pieces } : {}), ...(join ? { join } : {}) }
}
