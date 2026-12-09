// apps/web/src/lib/play-content/letter-frames.ts
import type { KidsActivity, KidsLetter, KidsWord } from '@/components/kids/contracts'

/** 지금 발행된 글자 소리(커리큘럼 letter-*.wav). 없는 글자는 소리 없이 글자만 보인다. */
export const LETTER_SOUNDS = new Set('bcdefghmnoprsty')
const VOWELS = 'aeiou', CONSONANTS = 'bcdfghmnprst'
export const letter = (value: string): KidsLetter => LETTER_SOUNDS.has(value) ? { letter: value, audio: `/kids/media/curriculum/letter-${value}.wav` } : { letter: value }
const seed = (word: string) => [...word].reduce((sum, char) => sum + char.charCodeAt(0), 0)

/** 빠진 글자: 첫 글자가 아닌 첫 모음을 비운다(없으면 두 번째 글자). 보기 3개는 같은 종류(모음/자음)에서 낱말마다 고정. */
export function missingLetterActivity(word: KidsWord, id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'missing-letter' }> | null {
  if (!/^[a-z]{3,6}$/.test(word.word)) return null
  const letters = [...word.word]
  const vowel = letters.findIndex((char, position) => position > 0 && VOWELS.includes(char))
  const index = vowel > 0 ? vowel : 1
  const answer = letters[index]
  const pool = [...(VOWELS.includes(answer) ? VOWELS : CONSONANTS)].filter(char => char !== answer)
  const start = seed(word.word) % pool.length
  const distractors = [pool[start], pool[(start + 2) % pool.length]]
  const choices = [answer, ...distractors].sort().map(letter)
  return { id, kind: 'missing-letter', instruction: '그림을 보고 빈칸에 들어갈 글자를 골라요.', instructionAudio, target: word, index, answer, choices }
}

/** 글자 타일: 낱말 글자를 낱말마다 고정된 순서로 섞는다(원래 순서와 같으면 한 칸 돌린다). */
export function letterTilesActivity(word: KidsWord, id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'letter-tiles' }> | null {
  if (!/^[a-z]{3,5}$/.test(word.word) || new Set(word.word).size === 1) return null
  const letters = [...word.word]
  let order = letters.map((char, position) => ({ char, key: (position * 7 + seed(word.word)) % 11 })).sort((a, b) => a.key - b.key).map(item => item.char)
  if (order.join('') === word.word) order = [...order.slice(1), order[0]]
  return { id, kind: 'letter-tiles', instruction: '그림을 보고 글자를 차례로 놓아 낱말을 만들어요.', instructionAudio, target: word, tiles: order.map(letter) }
}
