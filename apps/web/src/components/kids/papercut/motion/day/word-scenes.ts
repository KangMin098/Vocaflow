// apps/web/src/components/kids/papercut/motion/day/word-scenes.ts
// 낱말 → 장면 표와 하루 계획 — 어느 활동 뒤에 어느 낱말의 장면이 나오는가. 화면을 모르는 판단이고, 같은 코스면 늘 같은 답이다(미리 받을 수 있게).
//
// 규칙(PLAY_MOTION_FACTORY_DESIGN §8 M1~M9):
//   · 방금 끝낸 활동에서 아이가 다룬 그 낱말만(M1). 보기로 스친 낱말은 쓰지 않는다.
//   · 한 코스에 둘까지, 이어진 두 활동 뒤에 잇달아 넣지 않는다(M4 · M5).
//   · 마지막 활동 뒤에는 넣지 않는다 — 거기는 「한 번 더」 · 유닛 깃발 · 마침 화면의 자리다.
//   · 앱은 첫 응답이 틀린 활동 뒤에는 띄우지 않는다(KidsApp advance). 맞고 틀림이 없는 활동 뒤에는 띄운다(게시판 14 의 답).
//   · 상이 아니라 뜻이고, 기록·보상을 만들지 않는다(M7).
import { reviewedPhonicsWordPicture } from '@/lib/play-content/reviewed-phonics-pictures'
import type { PictureRef } from '../picture'
import type { MoveWord } from '../life/parts'
import { meaningEntry, type MeaningEntry, type SlotTemplate } from '../registry'
import type { BeastWord, MealWord, RideWord, SnackWord, TuneWord, WearWord } from '../thing/parts'
import type { KidsActivity, KidsCourse, KidsWord } from '@/components/kids/contracts'

export type CountTo = 1 | 2 | 3 | 4 | 5
export type WordScene =
  | { scene: 'weather'; word: 'sun' | 'moon' | 'star' | 'hot' | 'cold' | 'rain' | 'snow' | 'wind' }
  | { scene: 'animal'; word: 'horse' | 'cow' | 'bird' | 'fish' | 'mouse' | 'cat' | 'dog' | 'bear' }
  | { scene: 'body'; word: 'head' | 'hand' | 'eye' | 'mouth' | 'ear' | 'foot' | 'arm' | 'leg' }
  | { scene: 'color'; word: 'red' | 'blue' | 'green' | 'yellow' | 'orange' | 'pink' | 'brown' | 'black' }
  | { scene: 'feel'; word: 'happy' | 'sad' }
  | { scene: 'size'; word: 'big' | 'small' }
  | { scene: 'food'; word: 'egg' | 'milk' | 'water' | 'rice' }
  | { scene: 'home'; word: 'bed' | 'tree' | 'sleep' }
  | { scene: 'ride'; word: RideWord }
  | { scene: 'snack'; word: SnackWord }
  | { scene: 'beast'; word: BeastWord }
  | { scene: 'door'; word: 'door' }
  | { scene: 'meal'; word: MealWord }
  | { scene: 'tune'; word: TuneWord }
  | { scene: 'wear'; word: WearWord }
  | { scene: 'number'; word: 'six' | 'seven' | 'eight' | 'nine' | 'ten' }
  | { scene: 'do'; word: 'run' | 'sit' | 'eat' }
  | { scene: 'move'; word: MoveWord }
  | { scene: 'family'; word: 'mom' | 'dad' | 'baby' | 'brother' | 'sister' | 'family' }
  | { scene: 'crane'; word: 'up' | 'down' }
  | { scene: 'oven'; word: 'bread' | 'cake' }
  | { scene: 'count'; word: string; count: CountTo }
  | { scene: 'more' | 'give' | 'in'; word: string }
  | { scene: 'item'; word: string }
  | { scene: 'slot'; word: string; template: SlotTemplate; picture: PictureRef; spec?: MeaningEntry['spec'] }
  | { scene: 'build'; word: string; units: string[]; /** 섬 3: 게임 그림이 없는 낱말의 앱 그림 */ picture?: PictureRef }
  | { scene: 'swap'; word: string; units: string[]; picture?: PictureRef; from: { word: string; units: string[]; picture?: PictureRef } }
/** audio = 그 코스가 이미 쓰는 녹음. 없는 소리를 만들지 않는다 */
export type PlannedScene = WordScene & { audio: string }
export type ScenePlan = ReadonlyMap<number, PlannedScene>

/** 낱말 그림이 있어야 하는 것은 art 표로 거른다 */
type Art = Readonly<Record<string, string>>

/** 끼우는 틀에 넣을 그림. 'word' 는 그 수업이 그 낱말에 쓰는 그림이고, 섬 3 의 묶음에는 빈 칸이 있어 검토를 통과한 한 장짜리만 쓴다 */
function slotPicture(entry: MeaningEntry, used?: KidsWord): PictureRef | null {
  if (entry.picture !== 'word') return entry.picture ? { src: entry.picture } : null
  if (!used?.picture) return null
  if (!used.picture.src.includes('/phonics-island/')) return used.picture
  const { picture, pictureCue, comparisonPicture } = reviewedPhonicsWordPicture(used)
  return picture && picture !== used.picture && !pictureCue && !comparisonPicture && picture.columns === 1 && picture.rows === 1 ? { src: picture.src } : null
}
/** 낱말의 뜻을 보여 주는 장면. 어느 낱말에 무엇이 있는지는 등록표(motion/registry.json)만 안다. 없으면 null */
export function meaningScene(raw: string, art: Art, used?: KidsWord): WordScene | null {
  const word = raw.toLowerCase(), entry = meaningEntry(word)
  if (!entry || entry.needs?.some(w => !art[w])) return null
  if (entry.scene !== 'slot') return { scene: entry.scene, word, ...(entry.count ? { count: entry.count } : {}) } as WordScene
  const picture = slotPicture(entry, used)
  return picture && entry.template ? { scene: 'slot', word, template: entry.template, picture, ...(entry.spec ? { spec: entry.spec } : {}) } : null
}

const PAIRS = ['sh', 'ch', 'th', 'ck', 'ng', 'ss', 'll', 'ff', 'zz']
/** 한 조각이 한 소리인 짧은 낱말만 조각으로 나눈다(자음 하나둘 · 모음 하나 · 자음 하나둘). 아니면 null — 규칙대로 읽히지 않는 낱말은 만들지 않는다 */
export function spellUnits(raw: string): string[] | null {
  const word = raw.toLowerCase(), units: string[] = []
  for (let i = 0; i < word.length;) { const two = word.slice(i, i + 2), u = PAIRS.includes(two) ? two : word[i]; units.push(u); i += u.length }
  const vowels = units.filter(u => /^[aeiou]$/.test(u)).length, at = units.findIndex(u => /^[aeiou]$/.test(u))
  if (!/^[a-z]+$/.test(word) || vowels !== 1 || at < 1 || at > 2 || units.length - at - 1 < 1 || units.length - at - 1 > 2) return null
  if (/^[rwy]/.test(units[at + 1]) || /y/.test(word.slice(1))) return null // car · cow · day: 모음이 제 소리를 내지 않는다
  return IRREGULAR.has(word) ? null : units
}
/** 글자는 짧지만 규칙대로 읽히지 않는 낱말 */
const IRREGULAR = new Set(['son', 'two', 'who', 'put', 'pull', 'push', 'full', 'was', 'cold', 'gold', 'milk', 'child', 'kind', 'find', 'walk', 'talk', 'ball', 'wall', 'tall', 'call', 'fall', 'small', 'bath', 'wash', 'want', 'both', 'most', 'post'])

/** 이 활동에서 아이가 다룬 낱말(보기로 스친 것은 뺀다) */
export function handledWords(a: KidsActivity): KidsWord[] {
  switch (a.kind) {
    case 'listen': case 'listen-find': case 'listen-move': case 'word-find': case 'listen-color': case 'initial': case 'final': case 'repeat': case 'missing-letter': case 'letter-tiles': case 'spell-pick':
    case 'word-change': case 'rhyme-match': case 'read-pick': case 'sentence-blank': case 'say-picture': case 'write-picture': return [a.target]
    case 'listen-order': case 'picture-match': case 'word-bingo': return a.sequence
    case 'picture-card': case 'chant': case 'read-match': return a.words
    default: return []
  }
}
/** 장면이 하나도 없는 날에만 쓰는 낱말: 「다른 하나 찾기」에서 찾아낸 것과, 「다시 말하기」에서 말한 장면의 낱말(섬 6 의 유닛 다섯째 날에는 이 둘뿐이다) */
function spareWords(a: KidsActivity): KidsWord[] {
  if (a.kind === 'odd-one-out') return a.choices.filter(c => c.word === a.answer)
  return a.kind === 'say-frame' && a.retell ? a.choices : []
}
const SPELLING: ReadonlySet<KidsActivity['kind']> = new Set(['letter-tiles', 'missing-letter', 'spell-pick', 'write-picture', 'read-pick'])
/**
 * 뜻 장면을 잡지 않는 활동. 28차 조율(00:10) 게시판 14 결정: 맞고 틀림이 없는 활동(카드 보기 · 챈트 · 그림 짝 · 빙고 · 따라 말하기,
 * firstCorrect 가 늘 null) 뒤에도 띄운다(앱은 firstCorrect !== false 면 띄운다). 따라 쓰기 · 책 읽기만 남는다(다룬 낱말도 없다).
 */
export const UNGRADED: ReadonlySet<KidsActivity['kind']> = new Set(['trace', 'book'])
type Option = { index: number; plan: PlannedScene; rank: number }

/** 한 활동 뒤에 놓을 수 있는 장면들. */
export function sceneOptions(a: KidsActivity, art: Art): PlannedScene[] {
  if (UNGRADED.has(a.kind)) return []
  if (a.kind === 'word-change') {
    const from = spellUnits(a.from.word), units = spellUnits(a.target.word)
    if (from && units && from.length === units.length && from.filter((u, i) => u !== units[i]).length === 1 && art[a.from.word.toLowerCase()] && art[a.target.word.toLowerCase()]) return [{ scene: 'swap', word: a.target.word.toLowerCase(), units, from: { word: a.from.word.toLowerCase(), units: from }, audio: a.target.audio }]
  }
  return handledWords(a).flatMap(w => {
    const word = w.word.toLowerCase(), units = SPELLING.has(a.kind) ? spellUnits(word) : null
    if (!w.audio) return []
    if (units && art[word]) return [{ scene: 'build' as const, word, units, audio: w.audio }]
    const m = meaningScene(word, art, w)
    return m ? [{ ...m, audio: w.audio }] : []
  })
}

/** 섬 3 에서 소리를 다룬 활동(글자 바꾸기 · 글자 놓기 · 빠진 글자) 뒤에는 뜻만이 아니라 글자가 소리가 되고 이어져 낱말이 되는 틀로 보인다.
 *  새 장면을 더하지 않는다: 이미 잡힌 뜻 장면 하나를 바꿀 뿐이고 길이는 오히려 짧다. 규칙대로 읽히지 않거나 그림이 없는 낱말은 그대로 둔다 */
const SOUNDED: ReadonlySet<KidsActivity['kind']> = new Set(['word-change', 'letter-tiles', 'missing-letter'])
const WORD_PICTURE: MeaningEntry = { picture: 'word' } as MeaningEntry
export function soundScene(a: KidsActivity, was: PlannedScene): PlannedScene {
  if (!SOUNDED.has(a.kind) || (was.scene !== 'slot' && was.scene !== 'move')) return was
  if (a.kind !== 'word-change' && a.kind !== 'letter-tiles' && a.kind !== 'missing-letter') return was
  const word = a.target.word.toLowerCase(), units = spellUnits(word), picture = slotPicture(WORD_PICTURE, a.target); if (word !== was.word || !units || !picture) return was
  if (a.kind === 'word-change') { const from = spellUnits(a.from.word), old = slotPicture(WORD_PICTURE, a.from); if (from && old && from.length === units.length && from.filter((u, i) => u !== units[i]).length === 1) return { scene: 'swap', word, units, picture, from: { word: a.from.word.toLowerCase(), units: from, picture: old }, audio: was.audio } }
  return { scene: 'build', word, units, picture, audio: was.audio }
}

export const SCENES_PER_COURSE = 2
/** 유닛의 첫째 날 끝에만 나와, 앞선 낱말에 밀리면 한 번도 장면이 없는 낱말. 첫째 날에는 이것부터 잡고 둘째 날에는 앞선 낱말에 자리를 준다
 *  (이런 유닛은 두 날에 같은 두 낱말 자리를 다룬다. 시험이 섬 1 의 뜻 장면이 모두 한 번은 나오는지 지킨다) */
const LATE = new Set(['sit', 'sad', 'leg', 'mouse', 'rice'])
/** 코스 하나의 계획: 활동 번호(0부터) → 그 활동을 마친 뒤의 장면 */
export function planScenes(course: Pick<KidsCourse, 'activities' | 'dayInUnit'> & { unitId?: string }, art: Art, limit = SCENES_PER_COURSE): ScenePlan {
  const plan = pickScenes(course, art, limit)
  return course.unitId?.startsWith('i3-') ? new Map([...plan].map(([i, s]) => [i, soundScene(course.activities[i], s)])) : plan
}
function pickScenes(course: Pick<KidsCourse, 'activities' | 'dayInUnit'>, art: Art, limit: number): ScenePlan {
  // 새 후보를 기존 순환에 섞으면 이미 유일한 날에 서던 말(sun 등)이 밀린다.
  // 먼저 기존 계획을 그대로 잡고 그 뒤 남는 자리를 채운다.
  const options: Option[] = course.activities.slice(0, -1).flatMap((a, index) => sceneOptions(a, art).map(plan => ({
    index, plan, rank: course.dayInUnit === 1 && LATE.has(plan.word) ? 0 : plan.scene === 'build' || plan.scene === 'swap' ? 1 : meaningEntry(plan.word)?.rank ?? 1,
  })))
  const out = new Map<number, PlannedScene>()
  for (const rank of [0, 1, 2, 3, 4]) {
    const seen = [...new Set(options.filter(o => o.rank === rank).map(o => o.plan.word))]
    // 같은 유닛의 다섯 날에 같은 낱말만 되풀이되지 않게 날마다 두 칸씩 밀어 고른다.
    // 둘째 날부터는 낱말을 가나다(알파벳) 차례로 세워 민다 — 날마다 활동 차례가 달라 나온 차례로 밀면 어제와 똑같은 짝이 다시 나왔다(29차 150일 걷기: 23일).
    // 첫날은 나온 차례 그대로(첫 활동 뒤에 해가 뜬다).
    const words = (course.dayInUnit ?? 1) > 1 ? [...seen].sort() : seen
    const shift = words.length ? (((course.dayInUnit ?? 1) - 1) * SCENES_PER_COURSE) % words.length : 0
    for (const word of [...words.slice(shift), ...words.slice(0, shift)]) {
      if (out.size >= limit) return out
      const free = options.filter(o => o.rank === rank && o.plan.word === word && ![o.index - 1, o.index, o.index + 1].some(i => out.has(i)))
      if (free.length) out.set(free[0].index, free[0].plan)
    }
  }
  if (!out.size) course.activities.slice(0, -1).forEach((a, index) => {
    const words = spareWords(a), from = ((course.dayInUnit ?? 1) - 1) % Math.max(1, words.length)
    for (const w of [...words.slice(from), ...words.slice(0, from)]) {
      const plan = w.audio && out.size < limit && !out.has(index) && !out.has(index - 1) && ![...out.values()].some(o => o.word === w.word.toLowerCase()) ? meaningScene(w.word, art, w) : null
      if (plan) out.set(index, { ...plan, audio: w.audio })
    }
  })
  return out
}
