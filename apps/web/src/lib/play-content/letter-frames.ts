// apps/web/src/lib/play-content/letter-frames.ts
import { groupPool, WORD_GROUPS } from './word-groups'
import { oddKey, rime, sentenceTokens, type KidsActivity, type KidsLetter, type KidsScene, type KidsWord } from '@/components/kids/contracts'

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

/** 아이들이 자주 헷갈리는 짝(뒤집힌 글자·비슷한 모양). 철자 오답은 이 짝 바꾸기 → 이웃 글자 바꾸기 순으로 만든다. */
const LOOK_ALIKE: Record<string, string> = { b: 'd', d: 'b', p: 'q', q: 'p', m: 'n', n: 'm', u: 'n', a: 'o', o: 'a', e: 'i', i: 'e', t: 'f', f: 't', g: 'q', h: 'n', s: 'z', c: 'k', k: 'c', r: 'n', w: 'v', v: 'w', y: 'v', l: 'i', j: 'i', x: 'z', z: 's' }

/**
 * 바른 철자 고르기: 정답 + 오답 2개(같은 길이). 오답이 아는 낱말(known)과 같으면 버린다 — 다른 낱말을 틀린 철자로 가르치지 않는다.
 * 보기 순서는 낱말마다 고정.
 */
export function spellPickActivity(word: KidsWord, id: string, instructionAudio: string, known: ReadonlySet<string> = new Set()): Extract<KidsActivity, { kind: 'spell-pick' }> | null {
  if (!/^[a-z]{3,6}$/.test(word.word)) return null
  const letters = [...word.word]
  const candidates: string[] = []
  for (let index = 1; index < letters.length; index++) { const swap = LOOK_ALIKE[letters[index]]; if (swap) candidates.push([...letters.slice(0, index), swap, ...letters.slice(index + 1)].join('')) }
  for (let index = 1; index < letters.length - 1; index++) candidates.push([...letters.slice(0, index), letters[index + 1], letters[index], ...letters.slice(index + 2)].join(''))
  const wrong = [...new Set(candidates)].filter(value => value !== word.word && !known.has(value))
  if (wrong.length < 2) return null
  const start = seed(word.word) % wrong.length
  const picks = [wrong[start], wrong[(start + 1) % wrong.length]]
  const choices = [word.word, ...picks].sort((a, b) => (seed(a) * 7 % 13) - (seed(b) * 7 % 13) || a.localeCompare(b))
  return { id, kind: 'spell-pick', instruction: '그림을 보고 바르게 쓴 낱말을 골라요.', instructionAudio, target: word, choices, answer: word.word }
}

/** 그림에 맞는 문장: 책 쪽 하나의 낭독(문장이 있으면 함께)과 다른 장면 1~2장. 그림이 같은 쪽은 보기로 쓰지 않는다. */
export function sentencePictureActivity(page: { audio: string; image: string; imageAlt: string; line?: { text: string } }, others: readonly { image: string; imageAlt: string }[], id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'sentence-picture' }> | null {
  const distinct = [...new Map(others.filter(other => other.image !== page.image).map(other => [other.image, other])).values()]
  if (!distinct.length) return null
  const start = seed(page.image) % distinct.length
  const picked = [...new Map([distinct[start], distinct[(start + 1) % distinct.length]].map(item => [item.image, item])).values()]
  const choices = [{ image: page.image, imageAlt: page.imageAlt }, ...picked.map(item => ({ image: item.image, imageAlt: item.imageAlt }))].sort((a, b) => seed(a.image) % 5 - seed(b.image) % 5 || a.image.localeCompare(b.image))
  return { id, kind: 'sentence-picture', instruction: '이야기를 듣고 맞는 그림을 골라요.', instructionAudio, audio: page.audio, ...(page.line ? { text: page.line.text } : {}), choices, answer: page.image }
}

/** 보기 섞기: 낱말마다 고정. */
const fixedOrder = <T,>(items: T[], key: (item: T) => string) => [...items].sort((a, b) => seed(key(a)) % 7 - seed(key(b)) % 7 || key(a).localeCompare(key(b)))
/** 정답이 아닌 그림 보기: 목표와 다른 낱말에서 낱말마다 고정된 2개. */
function others(word: KidsWord, pool: readonly KidsWord[], keep: (candidate: KidsWord) => boolean = () => true) {
  const rest = [...new Map(pool.filter(item => item.word !== word.word && keep(item)).map(item => [item.word, item])).values()]
  if (rest.length < 1) return []
  const start = seed(word.word) % rest.length
  return [...new Map([rest[start], rest[(start + 1) % rest.length]].map(item => [item.word, item])).values()]
}

/** 라임 짝: 목표와 라임이 같은 다른 낱말 하나 + 라임이 다른 낱말 1~2개. 짝이 없으면 null. */
export function rhymeMatchActivity(word: KidsWord, pool: readonly KidsWord[], id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'rhyme-match' }> | null {
  const target = rime(word.word)
  if (!target) return null
  const partners = pool.filter(item => item.word !== word.word && rime(item.word) === target)
  if (!partners.length) return null
  const answer = partners[seed(word.word) % partners.length]
  const wrong = others(word, pool, item => item.word !== answer.word && rime(item.word) !== target)
  if (!wrong.length) return null
  return { id, kind: 'rhyme-match', instruction: '들은 낱말과 끝소리가 같은 그림을 골라요.', instructionAudio, target: word, choices: fixedOrder([answer, ...wrong], item => item.word), answer: answer.word }
}

/** 읽고 고르기: 쓴 낱말 + 그림 보기 3개(다른 낱말 2개). */
export function readPickActivity(word: KidsWord, pool: readonly KidsWord[], id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'read-pick' }> | null {
  const wrong = others(word, pool)
  if (!wrong.length) return null
  return { id, kind: 'read-pick', instruction: '낱말을 읽고 맞는 그림을 골라요.', instructionAudio, target: word, choices: fixedOrder([word, ...wrong], item => item.word) }
}

/** 장면 순서: 한 책의 앞쪽부터 서로 다른 장면 3개(없으면 2개). 보이는 순서는 돌려서 처음부터 맞지 않게. */
export function sceneOrderActivity(scenes: readonly KidsScene[], id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'scene-order' }> | null {
  const picked = [...new Map(scenes.map(scene => [scene.image, scene])).values()].slice(0, 3)
  if (picked.length < 2) return null
  const shown = picked.length === 3 ? (seed(picked[0].image) % 2 ? [2, 0, 1] : [1, 2, 0]) : [1, 0]
  return { id, kind: 'scene-order', instruction: '이야기를 듣고 장면을 차례로 놓아요.', instructionAudio, scenes: picked.map(({ image, imageAlt, audio }) => ({ image, imageAlt, audio })), shown }
}

/** 빈칸 낱말: 쪽 문장에 나오는 그 쪽 그림 낱말 하나를 비운다. 보기는 그림 낱말 3개. */
export function sentenceBlankActivity(page: { audio: string; words: readonly KidsWord[]; line?: { text: string } }, pool: readonly KidsWord[], id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'sentence-blank' }> | null {
  if (!page.line) return null
  const tokens = sentenceTokens(page.line.text)
  const target = page.words.find(word => tokens.includes(word.word))
  if (!target) return null
  const wrong = others(target, pool, item => !tokens.includes(item.word))
  if (!wrong.length) return null
  return { id, kind: 'sentence-blank', instruction: '문장을 듣고 빈칸에 들어갈 그림을 골라요.', instructionAudio, audio: page.audio, text: page.line.text, blank: tokens.indexOf(target.word), target, choices: fixedOrder([target, ...wrong], item => item.word) }
}

/**
 * 다른 하나 찾기: 첫 글자(없으면 라임)가 같은 낱말 3개 + 다른 낱말 1개. 묶음은 key 로 돌려 고르고 보기 순서는 고정.
 * 첫 글자 c·g 는 소리가 둘이라(cat/city) 첫 글자 묶음에서 뺀다.
 */
export function oddOneOutActivity(pool: readonly KidsWord[], key: string, id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'odd-one-out' }> | null {
  const words = [...new Map(pool.filter(word => /^[a-z]{2,8}$/.test(word.word)).map(word => [word.word, word])).values()]
  for (const rule of ['initial', 'rime'] as const) {
    const groups = new Map<string, KidsWord[]>()
    for (const word of words) { const value = oddKey(rule, word.word); if (!value || (rule === 'initial' && 'cg'.includes(value))) continue; groups.set(value, [...(groups.get(value) ?? []), word]) }
    const ready = [...groups.entries()].filter(([, members]) => members.length >= 3).sort(([a], [b]) => a.localeCompare(b))
    if (!ready.length) continue
    const [value, members] = ready[seed(key) % ready.length]
    const outsiders = words.filter(word => oddKey(rule, word.word) !== value)
    if (!outsiders.length) continue
    const odd = outsiders[seed(key + value) % outsiders.length]
    const three = members.slice(0, 3)
    return { id, kind: 'odd-one-out', rule, instruction: rule === 'initial' ? '그림 이름을 말해 보고 첫소리가 다른 하나를 골라요.' : '그림 이름을 말해 보고 끝소리가 다른 하나를 골라요.', instructionAudio, choices: fixedOrder([...three, odd], item => item.word), answer: odd.word }
  }
  return null
}

/** 글자 바꿔 새 낱말: pool 에서 길이가 같고 한 글자만 다른 짝(from → word)을 찾는다. 보기는 바꿀 글자 + 같은 종류 글자 하나(원래 글자 제외). */
export function wordChangeActivity(word: KidsWord, pool: readonly KidsWord[], id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'word-change' }> | null {
  if (!/^[a-z]{3,6}$/.test(word.word)) return null
  const partners = pool.filter(item => item.word !== word.word && item.word.length === word.word.length && /^[a-z]+$/.test(item.word) && [...item.word].filter((char, index) => char !== word.word[index]).length === 1)
  if (!partners.length) return null
  const from = partners[seed(word.word) % partners.length]
  const index = [...word.word].findIndex((char, position) => char !== from.word[position])
  const answer = word.word[index], original = from.word[index]
  const pool2 = [...(VOWELS.includes(answer) ? VOWELS : CONSONANTS + 'klvwz')].filter(char => char !== answer && char !== original)
  const other = pool2[seed(word.word + from.word) % pool2.length]
  return { id, kind: 'word-change', instruction: '한 글자를 바꿔 그림 낱말을 만들어요.', instructionAudio, from, target: word, index, answer, choices: [answer, other].sort().map(letter) }
}

/** 문장 조각: 낱말 3~6개짜리 책 문장(쪽 문장 중 첫 적합 문장). 같은 낱말 조각이 겹치면 쓰지 않는다. 보이는 순서는 고정으로 돌린다. */
export function sentenceBuildActivity(page: { audio: string; line?: { text: string } }, id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'sentence-build' }> | null {
  // 쪽 문장이 길면 그 안의 한 문장(3~6낱말, 조각 중복 없음)을 쓴다. 낭독은 쪽 전체라 그 문장이 들어 있다.
  const sentences = (page.line?.text.trim() ?? '').split(/(?<=[.!?])\s+/)
  const pieces = sentences.map(sentence => sentence.split(/\s+/).filter(Boolean)).find(words => words.length >= 3 && words.length <= 6 && new Set(words).size === words.length && words.some(word => /[a-z]/i.test(word))) ?? []
  if (!pieces.length) return null
  const count = pieces.length
  const turn = 1 + seed(page.audio) % (count - 1)
  const shown = Array.from({ length: count }, (_, index) => (index + turn) % count)
  return { id, kind: 'sentence-build', instruction: '문장을 듣고 낱말 조각을 차례로 놓아요.', instructionAudio, audio: page.audio, text: pieces.join(' '), pieces, shown }
}

/** 읽고 그림 잇기: 서로 다른 낱말 3개(없으면 2개), 그림 순서는 돌려서 처음부터 맞지 않게. */
export function readMatchActivity(words: readonly KidsWord[], id: string, instructionAudio: string, turn = 0): Extract<KidsActivity, { kind: 'read-match' }> | null {
  const picked = [...new Map(words.filter(word => /^[a-z]{2,8}$/.test(word.word)).map(word => [word.word, word])).values()].slice(0, 3)
  if (picked.length < 2) return null
  // 그림 순서는 낱말 자리와 하나도 겹치지 않는 두 순열을 turn 으로 번갈아 쓴다(늘 같은 순서면 자리로 맞힌다 — Codex 검수 2026-12-13)
  const shown = picked.length === 3 ? (turn % 2 === 0 ? [2, 0, 1] : [1, 2, 0]) : [1, 0]
  return { id, kind: 'read-match', instruction: '빛나는 낱말을 읽고 그림을 골라 이어요.', instructionAudio, words: picked, shown }
}

/**
 * 낱말 분류: 아이가 만난 낱말 중 3개 이상인 묶음 둘(key 로 돌려 고름). 묶음마다 예시 1개 + 나눌 낱말 2개.
 * 나눌 낱말 4개는 낱말마다 고정 순서. 묶음이 둘 미만이면 null.
 */
export function wordSortActivity(pool: readonly KidsWord[], key: string, id: string, instructionAudio: string): Extract<KidsActivity, { kind: 'word-sort' }> | null {
  const ready = [...groupPool(pool).entries()].filter(([, words]) => words.length >= 3)
  if (ready.length < 2) return null
  const start = seed(key) % ready.length
  const [a, b] = [ready[start], ready[(start + 1) % ready.length]]
  const ko = (group: string) => WORD_GROUPS.find(item => item.id === group)!.ko
  const groups = [a, b].map(([group, words]) => ({ id: group, ko: ko(group), example: words[0] }))
  const items = fixedOrder([...a[1].slice(1, 3).map(word => ({ word, group: a[0] as string })), ...b[1].slice(1, 3).map(word => ({ word, group: b[0] as string }))], item => item.word.word + key)
  return { id, kind: 'word-sort', instruction: '낱말을 듣고 같은 무리 바구니에 넣어요.', instructionAudio, groups, words: items.map(item => item.word), answer: items.map(item => item.group) }
}
