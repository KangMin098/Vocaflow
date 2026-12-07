// apps/web/src/app/kids/_data/content-words.ts
import type { KidsWord } from '@/components/kids/contracts'

export const CURRICULUM_MEDIA = '/kids/media/curriculum'
// Authored display definitions, not dictionary approval. Every use is gated at runtime.
const definitions = [
  ['red', '빨강', 'color', '#C8423A'], ['blue', '파랑', 'color', '#3A6BC8'],
  ['yellow', '노랑', 'color', '#E6C23A'], ['green', '초록', 'color', '#3E8E5A'],
  ['orange', '주황', 'color', '#E08A33'], ['pink', '분홍', 'color', '#E89AB4'],
  ['brown', '갈색', 'color', '#7A5233'], ['black', '검정', 'color', '#222222'], ['white', '하양', 'color', '#FFFFFF'],
  ['one', '하나', 'number', 1], ['two', '둘', 'number', 2], ['three', '셋', 'number', 3],
  ['four', '넷', 'number', 4], ['five', '다섯', 'number', 5], ['six', '여섯', 'number', 6],
  ['seven', '일곱', 'number', 7], ['eight', '여덟', 'number', 8], ['nine', '아홉', 'number', 9], ['ten', '열', 'number', 10],
  ['sun', '해', 'shape', 'sun'], ['moon', '달', 'shape', 'moon'], ['star', '별', 'shape', 'star'],
  ['rain', '비', 'shape', 'rain'], ['book', '책', 'shape', 'book'], ['cup', '컵', 'shape', 'cup'],
  ['hat', '모자', 'shape', 'hat'], ['egg', '달걀', 'shape', 'egg'],
  ['bear', '곰', 'shape', 'bear'], ['bird', '새', 'shape', 'bird'], ['cat', '고양이', 'shape', 'cat'],
  ['cow', '소', 'shape', 'cow'], ['dog', '개', 'shape', 'dog'], ['fish', '물고기', 'shape', 'fish'],
] as const

export type CurriculumWord = typeof definitions[number][0]
export const OBJECT_WORDS = ['sun', 'moon', 'star', 'rain', 'book', 'cup', 'hat', 'egg', 'bear', 'bird', 'cat', 'cow', 'dog', 'fish'] as const
export const CONTENT_WORDS: Readonly<Record<CurriculumWord, KidsWord>> = Object.fromEntries(definitions.map(([word, ko, kind, value]) => {
  const tile = (OBJECT_WORDS as readonly string[]).indexOf(word)
  return [word, { word, ko, kind, value, audio: `${CURRICULUM_MEDIA}/${word}.wav`, ...(tile >= 0 ? { picture: { src: `${CURRICULUM_MEDIA}/objects.webp`, x: tile % 4, y: Math.floor(tile / 4), columns: 4, rows: 4 } } : {}) }]
})) as Record<CurriculumWord, KidsWord>

export const UNIT_WORDS = {
  'sky-things': ['sun', 'moon', 'star', 'rain', 'book', 'cup', 'hat', 'egg', 'red', 'blue'],
  colors: ['red', 'blue', 'yellow', 'green', 'orange', 'pink', 'brown', 'black', 'white', 'star'],
  numbers: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
  animals: ['bear', 'bird', 'cat', 'cow', 'dog', 'fish', 'sun', 'moon', 'red', 'blue'],
} as const satisfies Record<string, readonly CurriculumWord[]>
export type CurriculumUnit = keyof typeof UNIT_WORDS

/** A separately recorded voice and separately illustrated objects for transfer checks. */
export function quizWord(word: CurriculumWord): KidsWord {
  const source = CONTENT_WORDS[word]
  return { ...source, ...(source.picture ? { picture: { ...source.picture, src: `${CURRICULUM_MEDIA}/quiz-objects.webp` } } : {}) }
}
