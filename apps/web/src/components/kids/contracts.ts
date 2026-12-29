// apps/web/src/components/kids/contracts.ts
import { validReadAlong, type ReadAlongLine } from './activities/readAlong'
import type { KidWord } from '@/lib/play-kid/drawables'
import type { MottoSkill } from '@/lib/play-content/motto'

/** Content is published only after dictionary, illustration and recorded voice review. */
export type KidsWord = KidWord & { audio: string; picture?: { src: string; x: number; y: number; columns: 4; rows: 4 } }
type ActivityBase = { id: string; instruction: string; instructionAudio: string }
type ActivityKinds<K extends string, P> = { [Key in K]: ActivityBase & { kind: Key } & P }[K]
/** 낱말 틀의 글자 단추. 소리는 있는 글자만(없으면 글자만 보인다). */
export type KidsLetter = { letter: string; audio?: string }
/** 책 쪽 장면 하나(그림 + 그 쪽 낭독). */
export type KidsScene = { image: string; imageAlt: string; audio: string }
/** 그림 선택지 하나(장면 그림 + 대체 글). */
export type KidsPicture = { image: string; imageAlt: string }
/** 네 모습 새 틀(PLAY_MOTTO_DESIGN §5.3·§5.4) — 모범 없이 하는 「스스로」 과제. */
export type MottoActivity =
  | (ActivityBase & { kind: 'listen-story'; audio: string; withPictures: boolean; scenes: KidsPicture[]; promptAudio: string; choices: KidsPicture[]; answer: string })
  | (ActivityBase & { kind: 'read-alone'; pages: { image: string; imageAlt: string; text: string; audio: string }[]; promptAudio: string; choices: KidsPicture[]; answer: string })
  | (ActivityBase & { kind: 'say-picture'; target: KidsWord })
  | (ActivityBase & { kind: 'say-frame'; frame: string; choices: KidsWord[]; retell?: { image: string; imageAlt: string; keywords: string[] }[] })
  | (ActivityBase & { kind: 'write-picture'; target: KidsWord; tiles: KidsLetter[] })
  | (ActivityBase & { kind: 'write-frame'; frame: string; pieces: string[]; shown: number[]; allowed: string[]; picture?: KidsPicture })
export const MOTTO_KINDS = ['listen-story', 'read-alone', 'say-picture', 'say-frame', 'write-picture', 'write-frame'] as const
export type KidsActivity =
  | MottoActivity
  | (ActivityBase & { kind: 'listen'; target: KidsWord; choices: KidsWord[] })
  | (ActivityBase & { kind: 'trace'; letter: string; letterAudio: string })
  | ActivityKinds<'initial' | 'final', { target: KidsWord; choices: { letter: string; audio: string }[]; answer: string }>
  | (ActivityBase & { kind: 'case-match'; letter: string; letterAudio: string; choices: { letter: string; audio: string }[]; answer: string })
  | (ActivityBase & { kind: 'repeat'; target: KidsWord })
  | (ActivityBase & { kind: 'missing-letter'; target: KidsWord; index: number; choices: KidsLetter[]; answer: string })
  | (ActivityBase & { kind: 'letter-tiles'; target: KidsWord; tiles: KidsLetter[] })
  | (ActivityBase & { kind: 'spell-pick'; target: KidsWord; choices: string[]; answer: string })
  | (ActivityBase & { kind: 'sentence-picture'; audio: string; text?: string; choices: { image: string; imageAlt: string }[]; answer: string })
  | (ActivityBase & { kind: 'sight-pop'; audio: string; bubbles: string[]; answer: string })
  | (ActivityBase & { kind: 'word-sort'; groups: { id: string; ko: string; example: KidsWord }[]; words: KidsWord[]; answer: string[] })
  | (ActivityBase & { kind: 'word-change'; from: KidsWord; target: KidsWord; index: number; choices: KidsLetter[]; answer: string })
  | (ActivityBase & { kind: 'sentence-build'; audio: string; text: string; pieces: string[]; shown: number[] })
  | (ActivityBase & { kind: 'read-match'; words: KidsWord[]; shown: number[] })
  | (ActivityBase & { kind: 'odd-one-out'; rule: 'initial' | 'rime'; choices: KidsWord[]; answer: string })
  | (ActivityBase & { kind: 'rhyme-match'; target: KidsWord; choices: KidsWord[]; answer: string })
  | (ActivityBase & { kind: 'read-pick'; target: KidsWord; choices: KidsWord[] })
  | (ActivityBase & { kind: 'scene-order'; scenes: KidsScene[]; shown: number[] })
  | (ActivityBase & { kind: 'sentence-blank'; audio: string; text: string; blank: number; target: KidsWord; choices: KidsWord[] })
  | ActivityKinds<'listen-find' | 'listen-move' | 'word-find', { target: KidsWord; choices: KidsWord[] }>
  | ActivityKinds<'listen-order' | 'picture-match' | 'word-bingo', { sequence: KidsWord[]; choices: KidsWord[] }>
  | (ActivityBase & { kind: 'listen-color'; target: KidsWord; palette: { id: string; color: string; audio: string; ko: string }[]; answer: string })
  | (ActivityBase & { kind: 'sound-compare'; pair: [KidsWord, KidsWord]; /** 화면 전용(R16): 같은·다른 단추 좌우 — 발행본에는 없다. */ sides?: ['same', 'different'] | ['different', 'same'] })
  | ActivityKinds<'picture-card' | 'chant', { words: KidsWord[] }>
  | (ActivityBase & { kind: 'book'; ageBand?: 'kids'; credit?: { text: string; license: string }; guardian?: { talkKo: string; answerEn: string; missionKo: string }; pages: { image: string; imageAlt: string; audio: string; wordArt?: boolean; words: KidsWord[]; hotspots: { wordIndex: number; x: number; y: number }[]; line?: ReadAlongLine }[] })

export interface KidsCourse {
  id: string
  revision: string
  title: string
  welcomeAudio: string
  completeAudio: string
  activities: KidsActivity[]
  unitId?: string
  dayInUnit?: number
}

export interface KidsUnit { id: string; title: string; courseIds: readonly string[]; wordIds: readonly string[]; quizId: string }
/** Correct answers stay in the server-only catalog, never in this client contract. */
/**
 * 유닛 퀴즈 문항(PLAY_MOTTO_DESIGN §5.1 「유닛 퀴즈는 네 기능을 한 문항 이상씩」).
 * skill 이 없으면 듣기(섬 1~2 발행 퀴즈 그대로). 새 형식은 섬 3부터 새 개정에만 쓴다.
 * - listen: promptAudio 를 듣고 choices 그림을 고른다.
 * - read: text 문장을 읽고(소리 없음) choices 그림을 고른다. promptAudio 는 안내 소리다.
 * - speak: target 그림을 보고 말한다. 기기 인식기가 확인하면 target.word, 아니면 QUIZ_SPEAK_PRACTICE — 둘 다 틀림이 아니다.
 * - write: picture 를 보고 pieces(글자 타일·낱말 카드)를 놓는다. 정답은 서버에만 있다(그림에 낱말이 없다).
 */
export interface KidsUnitQuizQuestion { id: string; promptAudio: string; choices: KidsWord[]; skill?: MottoSkill; text?: string; target?: KidsWord; picture?: KidsPicture; pieces?: string[]; join?: 'letters' | 'words' }
export interface KidsUnitQuiz { id: string; unitId: string; revision: string; questions: KidsUnitQuizQuestion[] }

export interface KidsProfile { id: string; name: string; avatar: 'seed' | 'shell' | 'leaf' }
export interface KidsBookPosition { readId: string; pageIndex: number }
export type KidsAvailability = { course: KidsCourse | null; reason: 'ready' | 'content_pending' | 'source_unavailable' }
export type KidsAttempt = { activityId: string; kind: KidsActivity['kind']; firstCorrect: boolean | null; assisted: boolean; firstResponse?: string[]; independent?: boolean }
/** 모범을 먼저 주는 틀 — 서버가 independent 를 거짓으로 강제한다(PLAY_MOTTO §1.1). */
export const MODEL_FIRST_KINDS: ReadonlySet<KidsActivity['kind']> = new Set(['repeat', 'trace', 'chant', 'picture-card', 'picture-match', 'word-bingo', 'book'])

/**
 * 58차: 책 맞춤(오늘의 책 고르기)에서 「배운 낱말」로 세는 낱말(소문자) — activityWords 의 낱말 + 사이트 낱말 터뜨리기(sight-pop)의 정답 낱말.
 * sight-pop 은 섬 4~6 에서 for · not · too · now 같은 기능어를 가르치지만 activityWords 에 없어(사전 관문·복습·소리 자산이 쓰는 목록)
 * 가르친 낱말이 모르는 낱말로 세어졌다. 거품(오답) 낱말은 세지 않는다. 복습·근거·보상·읽은 양에는 쓰지 않는다 — 책 맞춤 셈 전용.
 */
export function activityReadWords(activity: KidsActivity): string[] {
  const words = activityWords(activity).map(word => word.word.toLowerCase())
  if (activity.kind === 'sight-pop' && typeof activity.answer === 'string' && /^[a-z]+(?:'[a-z]+)?$/i.test(activity.answer.trim())) words.push(activity.answer.trim().toLowerCase())
  return words
}

export function activityWords(activity: KidsActivity): KidsWord[] {
  if (activity.kind === 'listen' || activity.kind === 'listen-find' || activity.kind === 'listen-move' || activity.kind === 'word-find') return [activity.target, ...activity.choices]
  if (activity.kind === 'listen-order' || activity.kind === 'picture-match' || activity.kind === 'word-bingo') return [...activity.sequence, ...activity.choices]
  if (activity.kind === 'listen-color') return [activity.target]
  if (activity.kind === 'sound-compare') return activity.pair
  if (activity.kind === 'picture-card' || activity.kind === 'chant') return activity.words
  if (activity.kind === 'initial' || activity.kind === 'final' || activity.kind === 'repeat' || activity.kind === 'missing-letter' || activity.kind === 'letter-tiles' || activity.kind === 'spell-pick') return [activity.target]
  if (activity.kind === 'odd-one-out' || activity.kind === 'read-match') return activity.kind === 'odd-one-out' ? activity.choices : activity.words
  if (activity.kind === 'word-change') return [activity.from, activity.target]
  if (activity.kind === 'word-sort') return [...activity.groups.map(group => group.example), ...activity.words]
  if (activity.kind === 'sentence-build' || activity.kind === 'sight-pop') return []
  if (activity.kind === 'rhyme-match' || activity.kind === 'read-pick' || activity.kind === 'sentence-blank') return [activity.target, ...activity.choices]
  if (activity.kind === 'sentence-picture' || activity.kind === 'scene-order') return []
  if (activity.kind === 'case-match') return []
  if (activity.kind === 'book') return activity.pages.flatMap(page => page.words)
  if (activity.kind === 'say-picture' || activity.kind === 'write-picture') return [activity.target]
  if (activity.kind === 'say-frame') return activity.choices
  return []
}

/** Asset URLs are same-origin reviewed files, never arbitrary child-facing remote embeds. */
export function isKidsAsset(value: string): boolean {
  return /^\/kids\/media\/[a-zA-Z0-9/_-]+\.(mp3|m4a|mp4|wav|webp|png|svg)$/.test(value)
}

function letterAudio(letters: readonly KidsLetter[]): string[] { return letters.flatMap(item => item.audio ? [item.audio] : []) }
const WORD_LETTERS = /^[a-z]{3,6}$/
/** 빠진 글자·글자 타일: 낱말은 소문자 3~6자, 글자는 소문자 한 자, 소리가 있으면 검토된 파일. */
export function validLetterFrame(activity: Extract<KidsActivity, { kind: 'missing-letter' | 'letter-tiles' }>): boolean {
  const word = activity.target.word
  if (!WORD_LETTERS.test(word)) return false
  const letters = activity.kind === 'missing-letter' ? activity.choices : activity.tiles
  if (!letters.every(item => /^[a-z]$/.test(item.letter) && (item.audio === undefined || isKidsAsset(item.audio)))) return false
  if (activity.kind === 'missing-letter') return Number.isInteger(activity.index) && activity.index >= 0 && activity.index < word.length && activity.answer === word[activity.index] && letters.length >= 2 && letters.length <= 4 && new Set(letters.map(item => item.letter)).size === letters.length && letters.some(item => item.letter === activity.answer)
  return word.length <= 5 && letters.length === word.length && [...letters.map(item => item.letter)].sort().join('') === [...word].sort().join('') && letters.map(item => item.letter).join('') !== word
}

/** 바른 철자 고르기: 같은 길이 소문자 2~3개, 정답은 그 낱말, 나머지는 한 글자만 다르거나 이웃 두 글자를 바꾼 것. */
export function validSpellPick(activity: Extract<KidsActivity, { kind: 'spell-pick' }>): boolean {
  const word = activity.target.word
  const close = (value: string) => value !== word && value.length === word.length && ([...value].filter((char, index) => char !== word[index]).length === 1 || [...value].sort().join('') === [...word].sort().join(''))
  return WORD_LETTERS.test(word) && activity.answer === word && activity.choices.length >= 2 && activity.choices.length <= 3 && new Set(activity.choices).size === activity.choices.length && activity.choices.includes(word) && activity.choices.every(value => value === word || (WORD_LETTERS.test(value) && close(value)))
}
/** 그림에 맞는 문장: 책 쪽 낭독 하나와 서로 다른 장면 그림 2~3장. */
export function validSentencePicture(activity: Extract<KidsActivity, { kind: 'sentence-picture' }>): boolean {
  return isKidsAsset(activity.audio) && (activity.text === undefined || (activity.text.trim().length > 0 && activity.text.length <= 600)) && activity.choices.length >= 2 && activity.choices.length <= 3 && new Set(activity.choices.map(choice => choice.image)).size === activity.choices.length && activity.choices.every(choice => isKidsAsset(choice.image) && choice.imageAlt.trim().length > 0) && activity.choices.some(choice => choice.image === activity.answer)
}

/** 라임: 마지막 모음 덩어리부터 끝까지(cat→at, moon→oon). 모음이 없으면 null. */
export function rime(word: string): string | null {
  // 자음 뒤 끝 e(bake·home·change)는 소리 나지 않아 앞 모음부터가 끝소리다 — 「e」만 잡으면 bake·same·change·chance 가 라임이 된다.
  const match = /[aeiou]+[^aeiou]+e$/.exec(word) ?? /[aeiou]+[^aeiou]*$/.exec(word)
  return match ? match[0] : null
}
const uniqueWords = (words: readonly KidsWord[]) => new Set(words.map(word => word.word)).size === words.length
/** 라임 짝: 보기 2~3개 중 정답 하나만 목표와 라임이 같고 목표 낱말 자신은 보기에 없다. */
export function validRhymeMatch(activity: Extract<KidsActivity, { kind: 'rhyme-match' }>): boolean {
  const target = rime(activity.target.word)
  return !!target && activity.choices.length >= 2 && activity.choices.length <= 3 && uniqueWords(activity.choices) && !activity.choices.some(word => word.word === activity.target.word) && activity.answer !== activity.target.word && activity.choices.filter(word => rime(word.word) === target).map(word => word.word).join() === activity.answer
}
/** 다른 하나 찾기의 묶음 열쇠: 첫 글자 또는 라임. */
/** 첫소리 열쇠: 두 글자 소리(th·sh·ch·wh·ph)와 묵음 시작(kn·wr)은 첫 글자와 따로 묶는다(three ≠ ten). */
export const oddKey = (rule: 'initial' | 'rime', word: string) => rule === 'initial' ? (/^(th|sh|ch|wh|ph|kn|wr)/.exec(word)?.[0] ?? word[0] ?? null) : rime(word)
/** 다른 하나 찾기: 보기 3~4개 중 정답 하나만 열쇠가 다르고 나머지는 모두 같다(규칙은 말해 주지 않는다). */
export function validOddOneOut(activity: Extract<KidsActivity, { kind: 'odd-one-out' }>): boolean {
  const rest = activity.choices.filter(word => word.word !== activity.answer).map(word => oddKey(activity.rule, word.word))
  const odd = activity.choices.find(word => word.word === activity.answer)
  return activity.choices.length >= 3 && activity.choices.length <= 4 && uniqueWords(activity.choices) && !!odd && rest.length === activity.choices.length - 1 && !!rest[0] && rest.every(key => key === rest[0]) && oddKey(activity.rule, odd.word) !== rest[0]
}
const isPermutation = (shown: readonly number[], count: number) => shown.length === count && [...shown].sort((a, b) => a - b).join() === Array.from({ length: count }, (_, index) => index).join() && shown.some((value, index) => value !== index)
/** 글자 바꿔 새 낱말: 두 낱말은 길이가 같고 index 한 자리만 다르다. 보기 2~3개에 바꿀 글자 포함, 원래 글자는 보기에 없다. */
export function validWordChange(activity: Extract<KidsActivity, { kind: 'word-change' }>): boolean {
  const from = activity.from.word, to = activity.target.word
  const diff = [...to].filter((char, index) => char !== from[index]).length
  const letters = activity.choices.map(item => item.letter)
  return WORD_LETTERS.test(from) && WORD_LETTERS.test(to) && from.length === to.length && diff === 1 && from[activity.index] !== to[activity.index] && activity.answer === to[activity.index] && letters.length >= 2 && letters.length <= 3 && new Set(letters).size === letters.length && letters.includes(activity.answer) && !letters.includes(from[activity.index]) && activity.choices.every(item => /^[a-z]$/.test(item.letter) && (item.audio === undefined || isKidsAsset(item.audio)))
}
/** 문장 조각: 조각 3~6개를 이으면 문장과 같고, 보이는 순서는 처음부터 맞지 않다. */
export function validSentenceBuild(activity: Extract<KidsActivity, { kind: 'sentence-build' }>): boolean {
  return isKidsAsset(activity.audio) && activity.pieces.length >= 3 && activity.pieces.length <= 6 && activity.pieces.every(piece => piece.trim().length > 0 && !/\s/.test(piece)) && activity.pieces.join(' ') === activity.text.trim().split(/\s+/).join(' ') && new Set(activity.pieces).size === activity.pieces.length && isPermutation(activity.shown, activity.pieces.length)
}
/** 읽고 그림 잇기: 서로 다른 낱말 2~3개, 그림 순서는 처음부터 맞지 않다. */
export function validReadMatch(activity: Extract<KidsActivity, { kind: 'read-match' }>): boolean {
  return activity.words.length >= 2 && activity.words.length <= 3 && uniqueWords(activity.words) && isPermutation(activity.shown, activity.words.length)
}
/** 낱말 분류: 묶음 2개(서로 다른 예시 낱말), 나눌 낱말 3~4개는 예시와 겹치지 않고, 정답은 낱말마다 묶음 id 이며 두 묶음 모두 쓰인다. */
export function validWordSort(activity: Extract<KidsActivity, { kind: 'word-sort' }>): boolean {
  const ids = activity.groups.map(group => group.id)
  const examples = new Set(activity.groups.map(group => group.example.word))
  return activity.groups.length === 2 && new Set(ids).size === 2 && examples.size === 2 && activity.groups.every(group => /^[a-z]+$/.test(group.id) && group.ko.trim().length > 0) && activity.words.length >= 3 && activity.words.length <= 4 && uniqueWords(activity.words) && activity.words.every(word => !examples.has(word.word)) && activity.answer.length === activity.words.length && activity.answer.every(id => ids.includes(id)) && ids.every(id => activity.answer.includes(id))
}
/** 자주 쓰는 낱말 터뜨리기: 풍선 3~4개(서로 다른 낱말), 정답 포함, 소리는 검토된 파일. */
export function validSightPop(activity: Extract<KidsActivity, { kind: 'sight-pop' }>): boolean {
  return isKidsAsset(activity.audio) && activity.bubbles.length >= 3 && activity.bubbles.length <= 4 && new Set(activity.bubbles).size === activity.bubbles.length && activity.bubbles.every(word => /^[A-Za-z]{1,8}$/.test(word)) && activity.bubbles.includes(activity.answer)
}
/** 장면 순서: 서로 다른 장면 2~3개, 보이는 순서는 처음부터 맞춰져 있지 않다. */
export function validSceneOrder(activity: Extract<KidsActivity, { kind: 'scene-order' }>): boolean {
  const count = activity.scenes.length
  return count >= 2 && count <= 3 && new Set(activity.scenes.map(scene => scene.image)).size === count && activity.scenes.every(scene => isKidsAsset(scene.image) && isKidsAsset(scene.audio) && scene.imageAlt.trim().length > 0) && activity.shown.length === count && [...activity.shown].sort().join() === activity.scenes.map((_, index) => index).join() && activity.shown.some((value, index) => value !== index)
}
/** 문장 낱말 자리: 공백으로 나눈 낱말에서 앞뒤 문장부호를 떼고 소문자로. */
export const sentenceTokens = (text: string) => text.split(/\s+/).filter(Boolean).map(token => token.replace(/^[^a-zA-Z']+|[^a-zA-Z']+$/g, '').toLowerCase())
/** 빈칸 낱말: 문장의 blank 자리가 목표 낱말, 보기 2~3개에 목표 포함. */
export function validSentenceBlank(activity: Extract<KidsActivity, { kind: 'sentence-blank' }>): boolean {
  const tokens = sentenceTokens(activity.text)
  return isKidsAsset(activity.audio) && activity.text.length <= 600 && Number.isInteger(activity.blank) && tokens[activity.blank] === activity.target.word && activity.choices.length >= 2 && activity.choices.length <= 3 && uniqueWords(activity.choices) && activity.choices.some(word => word.word === activity.target.word)
}

const pictures = (items: readonly KidsPicture[]) => items.map(item => item.image)
const validPictures = (items: readonly KidsPicture[], min: number, max: number) => items.length >= min && items.length <= max && new Set(items.map(item => item.image)).size === items.length && items.every(item => isKidsAsset(item.image) && item.imageAlt.trim().length > 0)
/** 처음 듣는 이야기: 낭독 하나, 그림 없는 모드면 장면 0장, 질문 하나에 그림 보기 2~4장. */
export function validListenStory(activity: Extract<KidsActivity, { kind: 'listen-story' }>): boolean {
  return isKidsAsset(activity.audio) && isKidsAsset(activity.promptAudio) && (activity.withPictures ? validPictures(activity.scenes, 1, 6) : activity.scenes.length === 0) && validPictures(activity.choices, 2, 4) && activity.choices.some(item => item.image === activity.answer)
}
/** 혼자 읽기: 쪽 1~12, 쪽마다 글·그림·(읽어 주기로 바꿀 때만 쓰는) 소리, 질문 그림 2~4장. */
export function validReadAlone(activity: Extract<KidsActivity, { kind: 'read-alone' }>): boolean {
  return activity.pages.length >= 1 && activity.pages.length <= 12 && activity.pages.every(page => isKidsAsset(page.image) && isKidsAsset(page.audio) && page.text.trim().length > 0 && page.text.length <= 600) && isKidsAsset(activity.promptAudio) && validPictures(activity.choices, 2, 4) && activity.choices.some(item => item.image === activity.answer)
}
/** 문장 틀 말하기: 틀에 빈칸 ___ 하나, 고를 낱말 2~4개. 다시 말하기 모드면 그림 3장·장면별 핵심 낱말. */
export function validSayFrame(activity: Extract<KidsActivity, { kind: 'say-frame' }>): boolean {
  const frame = activity.frame.split('___').length === 2 && activity.frame.length <= 80
  if (activity.retell) return activity.retell.length === 3 && activity.retell.every(scene => isKidsAsset(scene.image) && scene.imageAlt.trim().length > 0 && scene.keywords.length > 0 && scene.keywords.every(word => /^[a-z']+$/.test(word)))
  return frame && activity.choices.length >= 2 && activity.choices.length <= 4 && uniqueWords(activity.choices)
}
/** 그림 보고 쓰기: 글자 타일과 같은 규칙(글자는 화면에 미리 보이지 않는다). */
export function validWritePicture(activity: Extract<KidsActivity, { kind: 'write-picture' }>): boolean {
  return validLetterFrame({ ...activity, kind: 'letter-tiles' })
}
/** 문장 틀 쓰기: 조각 3~8개, 보이는 순서는 처음부터 맞지 않고, 허용 문장 1~12개 모두 조각으로 만들 수 있다. */
export function validWriteFrame(activity: Extract<KidsActivity, { kind: 'write-frame' }>): boolean {
  const bag = [...activity.pieces].sort().join(' ')
  return activity.pieces.length >= 3 && activity.pieces.length <= 8 && activity.pieces.every(piece => piece.trim().length > 0 && !/\s/.test(piece)) && isPermutation(activity.shown, activity.pieces.length) && activity.allowed.length >= 1 && activity.allowed.length <= 12 && new Set(activity.allowed).size === activity.allowed.length && activity.allowed.every(sentence => sentence.split(' ').sort().join(' ') === bag) && (!activity.picture || validPictures([activity.picture], 1, 1))
}

export function courseAssets(course: KidsCourse): string[] {
  return [...new Set([course.welcomeAudio, course.completeAudio, ...course.activities.flatMap(activity => [activity.instructionAudio, ...activityWords(activity).flatMap(word => [word.audio, ...(word.picture ? [word.picture.src] : [])]), ...(activity.kind === 'trace' ? [activity.letterAudio] : activity.kind === 'initial' || activity.kind === 'final' ? activity.choices.map(choice => choice.audio) : activity.kind === 'case-match' ? [activity.letterAudio, ...activity.choices.map(choice => choice.audio)] : activity.kind === 'listen-color' ? activity.palette.map(color => color.audio) : activity.kind === 'book' ? activity.pages.flatMap(page => [page.image, page.audio]) : activity.kind === 'missing-letter' ? letterAudio(activity.choices) : activity.kind === 'letter-tiles' ? letterAudio(activity.tiles) : activity.kind === 'sentence-picture' ? [activity.audio, ...activity.choices.map(choice => choice.image)] : activity.kind === 'scene-order' ? activity.scenes.flatMap(scene => [scene.image, scene.audio]) : activity.kind === 'sentence-blank' || activity.kind === 'sentence-build' ? [activity.audio] : activity.kind === 'word-change' ? letterAudio(activity.choices) : activity.kind === 'sight-pop' ? [activity.audio] : activity.kind === 'listen-story' ? [activity.audio, activity.promptAudio, ...pictures([...activity.scenes, ...activity.choices])] : activity.kind === 'read-alone' ? [activity.promptAudio, ...activity.pages.flatMap(page => [page.image, page.audio]), ...pictures(activity.choices)] : activity.kind === 'write-picture' ? letterAudio(activity.tiles) : activity.kind === 'say-frame' ? (activity.retell ?? []).map(scene => scene.image) : activity.kind === 'write-frame' && activity.picture ? [activity.picture.image] : [])])])]
}

export function isKidsWordReady(word: KidsWord, safeWords: ReadonlySet<string>): boolean {
  const picture = word.picture
  // Figure only knows these four shapes. An object must never fall through to its box fallback.
  if (word.kind === 'shape' && !['sun', 'moon', 'star', 'box'].includes(String(word.value)) && !picture) return false
  return safeWords.has(word.word) && isKidsAsset(word.audio) && (!picture || (isKidsAsset(picture.src) && picture.columns === 4 && picture.rows === 4 && Number.isInteger(picture.x) && Number.isInteger(picture.y) && picture.x >= 0 && picture.x < 4 && picture.y >= 0 && picture.y < 4))
}

export function quizAssets(quiz: KidsUnitQuiz): string[] {
  const words = (question: KidsUnitQuizQuestion) => [...question.choices, ...(question.target ? [question.target] : [])]
  return [...new Set(quiz.questions.flatMap(question => [question.promptAudio, ...words(question).flatMap(word => [word.audio, ...(word.picture ? [word.picture.src] : [])]), ...(question.picture ? [question.picture.image] : [])]))]
}

/** 말하기 문항에서 인식기가 확인하지 못했을 때 보내는 응답 — 연습으로만 남고 틀림이 아니다. */
export const QUIZ_SPEAK_PRACTICE = 'practice'
export const quizSkill = (question: Pick<KidsUnitQuizQuestion, 'skill'>): MottoSkill => question.skill ?? 'listen'
/** 쓰기 문항 응답 = 놓은 조각을 join 규칙으로 이은 글. 조각을 모두 한 번씩 쓴 글만 응답이다. */
export const joinQuizPieces = (pieces: readonly string[], join: 'letters' | 'words' | undefined) => pieces.join(join === 'words' ? ' ' : '')
export function isQuizPieceResponse(question: Pick<KidsUnitQuizQuestion, 'pieces' | 'join'>, response: string): boolean {
  const pieces = question.pieces ?? []
  const parts = question.join === 'words' ? response.split(' ') : [...response]
  return pieces.length > 0 && parts.length === pieces.length && [...parts].sort().join('|') === [...pieces].sort().join('|')
}
const choiceRule = (choices: KidsWord[], safeWords: ReadonlySet<string>) => choices.length >= 2 && choices.length <= 4 && new Set(choices.map(word => word.word)).size === choices.length && choices.every(word => isKidsWordReady(word, safeWords))
function isQuizQuestionReady(question: KidsUnitQuizQuestion, safeWords: ReadonlySet<string>): boolean {
  if (!question.id || !isKidsAsset(question.promptAudio)) return false
  switch (quizSkill(question)) {
    case 'listen': return choiceRule(question.choices, safeWords)
    case 'read': return typeof question.text === 'string' && question.text.trim().length > 0 && question.text.length <= 120 && choiceRule(question.choices, safeWords)
    case 'speak': return question.choices.length === 0 && !!question.target && isKidsWordReady(question.target, safeWords)
    case 'write': {
      const pieces = question.pieces ?? []
      return question.choices.length === 0 && !!question.picture && isKidsAsset(question.picture.image) && question.picture.imageAlt.trim().length > 0 && (question.join === 'letters' || question.join === 'words') && pieces.length >= 2 && pieces.length <= 8 && pieces.every(piece => /^[a-zA-Z']+$/.test(piece) && (question.join === 'words' || piece.length === 1))
    }
  }
}

export function isQuizReady(quiz: KidsUnitQuiz, safeWords: ReadonlySet<string>): boolean {
  if (!quiz.id || !quiz.unitId || !quiz.revision || quiz.questions.length !== 5 || new Set(quiz.questions.map(question => question.id)).size !== 5) return false
  // 듣기 아닌 문항이 하나라도 있으면 네 기능 퀴즈 — 네 기능을 한 문항 이상씩 담아야 한다(§5.1).
  const skills = new Set(quiz.questions.map(quizSkill))
  if (quiz.questions.some(question => quizSkill(question) !== 'listen') && skills.size !== 4) return false
  return quiz.questions.every(question => isQuizQuestionReady(question, safeWords))
}

export function isCourseReady(course: KidsCourse, safeWords: ReadonlySet<string>): boolean {
  if (!course.id || !course.revision || course.activities.length < 5 || course.activities.length > 7 || new Set(course.activities.map(activity => activity.id)).size !== course.activities.length) return false
  if (!isKidsAsset(course.welcomeAudio) || !isKidsAsset(course.completeAudio)) return false
  return course.activities.every(activity => {
    if (!activity.id || !isKidsAsset(activity.instructionAudio)) return false
    if (!activityWords(activity).every(word => isKidsWordReady(word, safeWords))) return false
    switch (activity.kind) {
      case 'listen': case 'listen-find': case 'listen-move': case 'word-find': return activity.choices.length >= 2 && activity.choices.length <= 4 && new Set(activity.choices.map(word => word.word)).size === activity.choices.length && activity.choices.some(word => word.word === activity.target.word)
      case 'listen-order': case 'picture-match': case 'word-bingo': return activity.sequence.length >= 2 && activity.sequence.length <= 4 && new Set(activity.sequence.map(word => word.word)).size === activity.sequence.length && activity.choices.length >= activity.sequence.length && activity.choices.length <= 4 && new Set(activity.choices.map(word => word.word)).size === activity.choices.length && activity.sequence.every(word => activity.choices.some(choice => choice.word === word.word))
      case 'listen-color': return activity.palette.length >= 2 && activity.palette.length <= 4 && new Set(activity.palette.map(color => color.id)).size === activity.palette.length && activity.palette.some(color => color.id === activity.answer) && activity.palette.every(color => !!color.id && /^#[a-fA-F0-9]{6}$/.test(color.color) && isKidsAsset(color.audio))
      case 'sound-compare': return activity.pair.length === 2
      case 'picture-card': case 'chant': return activity.words.length >= 2 && activity.words.length <= 4 && new Set(activity.words.map(word => word.word)).size === activity.words.length
      case 'trace': return /^[A-Z]$/.test(activity.letter) && isKidsAsset(activity.letterAudio)
      case 'initial': return activity.choices.length >= 2 && activity.choices.length <= 4 && activity.answer === activity.target.word[0]?.toUpperCase() && new Set(activity.choices.map(choice => choice.letter)).size === activity.choices.length && activity.choices.some(choice => choice.letter === activity.answer) && activity.choices.every(choice => /^[A-Z]$/.test(choice.letter) && isKidsAsset(choice.audio))
      case 'final': return activity.choices.length >= 2 && activity.choices.length <= 4 && activity.answer === activity.target.word.at(-1)?.toUpperCase() && new Set(activity.choices.map(choice => choice.letter)).size === activity.choices.length && activity.choices.some(choice => choice.letter === activity.answer) && activity.choices.every(choice => /^[A-Z]$/.test(choice.letter) && isKidsAsset(choice.audio))
      case 'case-match': return /^[A-Z]$/.test(activity.letter) && isKidsAsset(activity.letterAudio) && activity.answer === activity.letter.toLowerCase() && activity.choices.length >= 2 && activity.choices.length <= 4 && new Set(activity.choices.map(choice => choice.letter)).size === activity.choices.length && activity.choices.some(choice => choice.letter === activity.answer) && activity.choices.every(choice => /^[a-z]$/.test(choice.letter) && isKidsAsset(choice.audio))
      case 'repeat': return true
      case 'missing-letter': case 'letter-tiles': return validLetterFrame(activity)
      case 'spell-pick': return validSpellPick(activity)
      case 'sentence-picture': return validSentencePicture(activity)
      case 'rhyme-match': return validRhymeMatch(activity)
      case 'odd-one-out': return validOddOneOut(activity)
      case 'word-change': return validWordChange(activity)
      case 'word-sort': return validWordSort(activity)
      case 'sight-pop': return validSightPop(activity)
      case 'sentence-build': return validSentenceBuild(activity)
      case 'read-match': return validReadMatch(activity)
      case 'read-pick': return activity.choices.length >= 2 && activity.choices.length <= 3 && uniqueWords(activity.choices) && activity.choices.some(word => word.word === activity.target.word)
      case 'scene-order': return validSceneOrder(activity)
      case 'sentence-blank': return validSentenceBlank(activity)
      case 'listen-story': return validListenStory(activity)
      case 'read-alone': return validReadAlone(activity)
      case 'say-picture': return true
      case 'say-frame': return validSayFrame(activity)
      case 'write-picture': return validWritePicture(activity)
      case 'write-frame': return validWriteFrame(activity)
      case 'book': return activity.pages.length > 0 && activity.pages.every(page => page.words.length > 0 && isKidsAsset(page.image) && isKidsAsset(page.audio) && page.hotspots.length > 0 && page.hotspots.every(spot => Number.isInteger(spot.wordIndex) && spot.wordIndex >= 0 && spot.wordIndex < page.words.length && Number.isFinite(spot.x) && Number.isFinite(spot.y) && spot.x >= 10 && spot.x <= 90 && spot.y >= 10 && spot.y <= 90) && (page.line === undefined || validReadAlong(page.line)))
    }
  })
}

/** Server grades this against the immutable first response; client feedback is practice only. */
export function expectedActivityResponse(activity: KidsActivity): string[] | null {
  switch (activity.kind) {
    case 'listen': case 'listen-find': case 'listen-move': case 'word-find': return [activity.target.word]
    case 'initial': case 'final': case 'case-match': case 'missing-letter': case 'spell-pick': case 'sentence-picture': case 'rhyme-match': case 'odd-one-out': case 'word-change': case 'sight-pop': return [activity.answer]
    case 'sentence-build': return activity.pieces
    case 'word-sort': return activity.answer
    case 'read-match': return activity.words.map(word => word.word)
    case 'read-pick': case 'sentence-blank': return [activity.target.word]
    case 'scene-order': return activity.scenes.map(scene => scene.image)
    case 'letter-tiles': case 'write-picture': return [...activity.target.word]
    case 'listen-story': case 'read-alone': return [activity.answer]
    case 'listen-order': case 'picture-match': case 'word-bingo': return activity.sequence.map(word => word.word)
    case 'listen-color': return [activity.answer]
    case 'sound-compare': return [activity.pair[0].word === activity.pair[1].word ? 'same' : 'different']
    default: return null
  }
}

/** 정답이 여러 개인 틀(문장 틀 쓰기) — 서버는 첫 응답이 이 중 하나와 같으면 정답. 하나뿐인 틀은 expectedActivityResponse. */
export function allowedActivityResponses(activity: KidsActivity): string[][] | null {
  if (activity.kind === 'write-frame') return activity.allowed.map(sentence => sentence.split(' '))
  const one = expectedActivityResponse(activity)
  return one ? [one] : null
}
