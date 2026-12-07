// apps/web/src/app/kids/_data/catalog.ts
import type { KidsActivity, KidsCourse, KidsUnit } from '@/components/kids/contracts'
import { CONTENT_WORDS, CURRICULUM_MEDIA, UNIT_WORDS, type CurriculumUnit, type CurriculumWord } from './content-words'

// Content review, voice transcripts and regeneration: scripts/kids/sun-moon/media.json.
// Dictionary membership, kid_safe approval and local asset existence remain runtime gates.
const media = '/kids/media/sun-moon'
const sun = { word: 'sun', ko: '해', kind: 'shape' as const, value: 'sun', audio: `${media}/sun.wav` }
const moon = { word: 'moon', ko: '달', kind: 'shape' as const, value: 'moon', audio: `${media}/moon.wav` }

const FIRST_COURSE: KidsCourse = {
  id: 'sun-moon-v0-01', revision: '1', title: '핍과 해와 달',
  unitId: 'sky-things', dayInUnit: 1,
  welcomeAudio: `${media}/welcome.wav`, completeAudio: `${media}/complete.wav`,
  activities: [
    { id: 'listen-sun', kind: 'listen', instruction: '소리를 듣고 맞는 그림을 골라요.', instructionAudio: `${media}/listen.wav`, target: sun, choices: [moon, sun] },
    { id: 'trace-s', kind: 'trace', instruction: '위에서 아래로 S를 따라 그려요.', instructionAudio: `${media}/trace.wav`, letter: 'S', letterAudio: `${media}/letter-s.wav` },
    { id: 'initial-s', kind: 'initial', instruction: '해의 첫소리와 맞는 글자를 골라요.', instructionAudio: `${media}/initial.wav`, target: sun, choices: [{ letter: 'M', audio: `${media}/letter-m.wav` }, { letter: 'S', audio: `${media}/letter-s.wav` }], answer: 'S' },
    { id: 'repeat-sun', kind: 'repeat', instruction: '소리를 듣고 따라 말해요.', instructionAudio: `${media}/repeat.wav`, target: sun },
    { id: 'book-sky', kind: 'book', instruction: '해와 달을 누르며 이야기를 들어요.', instructionAudio: `${media}/book.wav`, pages: [{ image: `${media}/story.png`, imageAlt: '낮의 해와 밤의 달을 가리키는 핍', audio: `${media}/story.wav`, words: [sun, moon], hotspots: [{ wordIndex: 0, x: 25, y: 25 }, { wordIndex: 1, x: 78, y: 25 }] }] },
  ],
}

type DayPlan = { target: CurriculumWord; contrast: CurriculumWord; repeat: CurriculumWord; initial: CurriculumWord; foil: string; letter: string; aim: string }
// Each row is an authored lesson decision. These are scheduled encounters, not FSRS recommendations.
const PLANS: Record<CurriculumUnit, readonly DayPlan[]> = {
  'sky-things': [
    { target: 'sun', contrast: 'moon', repeat: 'sun', initial: 'sun', foil: 'M', letter: 'S', aim: '낮과 밤의 해·달 구별' },
    { target: 'rain', contrast: 'sun', repeat: 'star', initial: 'rain', foil: 'S', letter: 'R', aim: '비와 해를 구별하고 밤의 별 다시 만나기' },
    { target: 'book', contrast: 'cup', repeat: 'cup', initial: 'book', foil: 'C', letter: 'B', aim: '책과 컵을 소리로 구별하기' },
    { target: 'hat', contrast: 'egg', repeat: 'egg', initial: 'hat', foil: 'B', letter: 'H', aim: '모자와 달걀을 구별하고 입으로 말하기' },
    { target: 'red', contrast: 'blue', repeat: 'blue', initial: 'egg', foil: 'H', letter: 'E', aim: '두 색을 구별하고 앞서 만난 달걀 첫 글자 찾기' },
  ],
  colors: [
    { target: 'red', contrast: 'blue', repeat: 'pink', initial: 'red', foil: 'B', letter: 'R', aim: '빨강과 파랑 대비, 분홍 소리 만나기' },
    { target: 'blue', contrast: 'green', repeat: 'brown', initial: 'blue', foil: 'G', letter: 'B', aim: '파랑과 초록 대비, 갈색 소리 만나기' },
    { target: 'yellow', contrast: 'orange', repeat: 'black', initial: 'yellow', foil: 'O', letter: 'Y', aim: '노랑과 주황 구별, 검정 소리 만나기' },
    { target: 'green', contrast: 'brown', repeat: 'white', initial: 'green', foil: 'B', letter: 'G', aim: '초록과 갈색 구별, 하양 소리 만나기' },
    { target: 'orange', contrast: 'pink', repeat: 'star', initial: 'orange', foil: 'P', letter: 'O', aim: '주황과 분홍 다시 구별, 색과 모양의 말 구분' },
  ],
  numbers: [
    { target: 'one', contrast: 'two', repeat: 'two', initial: 'two', foil: 'F', letter: 'T', aim: '하나와 둘의 수량·소리 연결' },
    { target: 'three', contrast: 'four', repeat: 'four', initial: 'four', foil: 'T', letter: 'F', aim: '셋과 넷의 수량·소리 연결' },
    { target: 'five', contrast: 'six', repeat: 'six', initial: 'six', foil: 'N', letter: 'S', aim: '다섯과 여섯 비교, six 첫 글자 연결' },
    { target: 'seven', contrast: 'eight', repeat: 'eight', initial: 'eight', foil: 'S', letter: 'E', aim: '일곱과 여덟 비교, eight의 첫 글자 만나기' },
    { target: 'nine', contrast: 'ten', repeat: 'ten', initial: 'nine', foil: 'T', letter: 'N', aim: '아홉과 열 비교, 앞선 숫자 낱말 다시 듣기' },
  ],
  animals: [
    { target: 'bear', contrast: 'bird', repeat: 'bird', initial: 'bear', foil: 'C', letter: 'B', aim: '곰과 새 구별, 같은 첫 글자 B 만나기' },
    { target: 'cat', contrast: 'cow', repeat: 'cow', initial: 'cat', foil: 'D', letter: 'C', aim: '고양이와 소 구별, 같은 첫 글자 C 만나기' },
    { target: 'dog', contrast: 'cat', repeat: 'sun', initial: 'dog', foil: 'C', letter: 'D', aim: '개와 고양이 대비, 첫 유닛 해 다시 말하기' },
    { target: 'fish', contrast: 'bird', repeat: 'red', initial: 'fish', foil: 'B', letter: 'F', aim: '물고기와 새 대비, 앞선 빨강 다시 말하기' },
    { target: 'bird', contrast: 'cow', repeat: 'blue', initial: 'moon', foil: 'S', letter: 'M', aim: '새와 소 다시 구별, 달·파랑 누적 복습' },
  ],
}

const TITLES: Record<CurriculumUnit, string> = { 'sky-things': '하늘과 내 물건', colors: '색깔 정원', numbers: '하나부터 열까지', animals: '동물 친구들' }
const BOOKS: Record<CurriculumUnit, string> = { 'sky-things': 'things', colors: 'colors', numbers: 'numbers', animals: 'animals' }
const ORDER: readonly CurriculumUnit[] = ['sky-things', 'colors', 'numbers', 'animals']
const letterAudio = (letter: string) => `${CURRICULUM_MEDIA}/letter-${letter.toLowerCase()}.wav`

function makeCourse(unit: CurriculumUnit, day: number, plan: DayPlan): KidsCourse {
  const id = `${unit}-v0-0${day}`
  const instruction = (kind: KidsActivity['kind'], text: string) => ({ id: `${id}-${kind}`, instruction: text, instructionAudio: `${CURRICULUM_MEDIA}/${kind === 'book' ? 'guide-book' : kind}.wav` })
  const words = UNIT_WORDS[unit].map(word => CONTENT_WORDS[word])
  const pages = Array.from({ length: 5 }, (_, index) => ({
    image: `${CURRICULUM_MEDIA}/${BOOKS[unit]}.webp`, imageAlt: `${TITLES[unit]}에서 핍과 함께 그림 두 장을 보는 장면`,
    audio: `${CURRICULUM_MEDIA}/${BOOKS[unit]}-page-${index + 1}.wav`, wordArt: true,
    words: words.slice(index * 2, index * 2 + 2), hotspots: [{ wordIndex: 0, x: 25, y: 50 }, { wordIndex: 1, x: 75, y: 50 }],
  }))
  const answer = plan.initial[0].toUpperCase()
  // Position varies by authored day; the correct picture is never always in one slot.
  const pair = [CONTENT_WORDS[plan.target], CONTENT_WORDS[plan.contrast]]
  const letterPair = [{ letter: answer, audio: letterAudio(answer) }, { letter: plan.foil, audio: letterAudio(plan.foil) }]
  return {
    id, revision: '1', title: `${TITLES[unit]} · ${plan.aim}`, unitId: unit, dayInUnit: day,
    welcomeAudio: `${CURRICULUM_MEDIA}/welcome.wav`, completeAudio: `${CURRICULUM_MEDIA}/complete.wav`,
    activities: [
      { ...instruction('listen', '소리를 듣고 맞는 그림을 골라요.'), kind: 'listen', target: CONTENT_WORDS[plan.target], choices: day % 2 ? pair : [...pair].reverse() },
      { ...instruction('trace', '소리를 듣고 글자를 따라 그려요.'), kind: 'trace', letter: plan.letter, letterAudio: letterAudio(plan.letter) },
      { ...instruction('initial', '낱말 소리를 듣고 첫 글자를 골라요.'), kind: 'initial', target: CONTENT_WORDS[plan.initial], answer, choices: day % 2 ? [...letterPair].reverse() : letterPair },
      { ...instruction('repeat', '소리를 듣고 따라 말해요.'), kind: 'repeat', target: CONTENT_WORDS[plan.repeat] },
      { ...instruction('book', '그림을 누르며 소리를 들어요.'), kind: 'book', pages },
    ],
  }
}

export const KIDS_COURSES: readonly KidsCourse[] = ORDER.flatMap(unit => PLANS[unit].map((plan, index) => unit === 'sky-things' && index === 0 ? FIRST_COURSE : makeCourse(unit, index + 1, plan)))
export const KIDS_UNITS: readonly KidsUnit[] = ORDER.map(id => ({ id, title: TITLES[id], courseIds: KIDS_COURSES.filter(course => course.unitId === id).map(course => course.id), wordIds: UNIT_WORDS[id], quizId: `${id}-quiz-v0` }))
