// apps/web/src/components/kids/papercut/motion/day/word-scenes.ts
// 낱말 → 장면 표와 하루 계획 — 어느 활동 뒤에 어느 낱말의 장면이 나오는가. 화면을 모르는 판단이고, 같은 코스면 늘 같은 답이다(미리 받을 수 있게).
//
// 규칙(PLAY_MOTION_FACTORY_DESIGN §8 M1~M9):
//   · 방금 끝낸 활동에서 아이가 다룬 그 낱말만(M1). 보기로 스친 낱말은 쓰지 않는다.
//   · 한 코스에 둘까지, 이어진 두 활동 뒤에 잇달아 넣지 않는다(M4 · M5).
//   · 마지막 활동 뒤에는 넣지 않는다 — 거기는 「한 번 더」 · 유닛 깃발 · 마침 화면의 자리다.
//   · 앱은 첫 응답이 틀린 활동 뒤에는 띄우지 않는다(KidsApp advance). 맞고 틀림이 없는 활동 뒤에는 띄운다(게시판 14 의 답).
//   · 상이 아니라 뜻이고, 기록·보상을 만들지 않는다(M7).
import { isMeal, type MealWord, isBeast, isRide, isSnack, isTune, isWear, type BeastWord, type RideWord, type SnackWord, type TuneWord, type WearWord } from '../thing/parts'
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
  | { scene: 'family'; word: 'mom' | 'dad' | 'baby' | 'brother' | 'sister' | 'family' }
  | { scene: 'crane'; word: 'up' | 'down' }
  | { scene: 'oven'; word: 'bread' | 'cake' }
  | { scene: 'count'; word: string; count: CountTo }
  | { scene: 'more' | 'give' | 'in'; word: string }
  | { scene: 'item'; word: string }
  | { scene: 'build'; word: string; units: string[] }
  | { scene: 'swap'; word: string; units: string[]; from: { word: string; units: string[] } }
/** audio = 그 코스가 이미 쓰는 녹음. 없는 소리를 만들지 않는다 */
export type PlannedScene = WordScene & { audio: string }
export type ScenePlan = ReadonlyMap<number, PlannedScene>

/** 낱말 그림이 있어야 하는 것은 art 표로 거른다 */
type Art = Readonly<Record<string, string>>
const WEATHER = new Set(['sun', 'moon', 'star', 'hot', 'cold', 'rain', 'snow', 'wind'])
const ANIMALS = new Set(['horse', 'cow', 'bird', 'fish', 'mouse', 'cat', 'dog', 'bear'])
/** 핍의 몸으로 보여 주므로 낱말 그림이 없어도 된다. ear 만 쥐 그림이 있어야 한다 */
const BODY = new Set(['head', 'hand', 'eye', 'mouth', 'ear', 'foot', 'arm', 'leg'])
/** 흰 물건을 그 색으로 칠한다. white 는 칠해도 달라지지 않아 없다 */
const COLORS = new Set(['red', 'blue', 'green', 'yellow', 'orange', 'pink', 'brown', 'black'])
/** 앱의 가족 그림(핍과 같은 아홀로틀 가족)이 다 있어야 선다. 사람은 나오지 않는다 */
const KIN = new Set(['mom', 'dad', 'baby', 'brother', 'sister', 'family'])
const NO_PICTURE = new Set(['rain', 'snow', 'wind'])
/** 저울에 다 올라가지 않는 수는 다섯 칸 두 줄 달걀판이 센다 */
const BIG_COUNTS = new Set(['six', 'seven', 'eight', 'nine', 'ten'])
const COUNTS: Readonly<Record<string, CountTo>> = { one: 1, two: 2, three: 3, four: 4, five: 5 }
/** 기계에서 나와도 어색하지 않은 물건. 살아 있는 것 · 사람 · 몸 · 색은 넣지 않는다 */
const ITEMS = new Set(['book', 'cup', 'hat', 'bag', 'box', 'shoe', 'car'])

/** 낱말의 뜻을 보여 주는 장면. 없으면 null */
export function meaningScene(raw: string, art: Art): WordScene | null {
  const word = raw.toLowerCase()
  if (WEATHER.has(word)) return NO_PICTURE.has(word) || art[word] ? { scene: 'weather', word: word as 'sun' } : null
  if (ANIMALS.has(word)) return art[word] ? { scene: 'animal', word: word as 'cat' } : null
  if (BODY.has(word)) return word !== 'ear' || art.mouse ? { scene: 'body', word: word as 'head' } : null
  if (COLORS.has(word)) return { scene: 'color', word: word as 'red' }
  if (word === 'happy' || word === 'sad') return { scene: 'feel', word }
  if (word === 'big' || word === 'small') return { scene: 'size', word }
  if (word === 'egg' || word === 'milk' || word === 'water' || word === 'rice') return { scene: 'food', word }
  if (word === 'bed' || word === 'tree' || word === 'sleep') return { scene: 'home', word }
  if (word === 'run' || word === 'sit' || word === 'eat') return { scene: 'do', word }
  if (KIN.has(word)) return ['mom', 'dad', 'baby', 'brother', ...(word === 'sister' ? ['sister'] : [])].every(k => art[k]) ? { scene: 'family', word: word as 'mom' } : null
  if (word === 'up' || word === 'down') return { scene: 'crane', word }
  if (word === 'bread' || word === 'cake') return art[word] ? { scene: 'oven', word } : null
  if (COUNTS[word]) return art.cup ? { scene: 'count', word, count: COUNTS[word] } : null
  if (word === 'door') return { scene: 'door', word }
  if (isRide(word)) return { scene: 'ride', word }
  if (isSnack(word)) return { scene: 'snack', word }
  if (isBeast(word)) return { scene: 'beast', word }
  if (isMeal(word)) return { scene: 'meal', word }
  if (isTune(word)) return { scene: 'tune', word }
  if (isWear(word)) return { scene: 'wear', word }
  if (BIG_COUNTS.has(word)) return { scene: 'number', word: word as 'six' }
  if (word === 'more' || word === 'in') return art.bread ? { scene: word, word } : null
  if (word === 'give') return art.bread && art.cat ? { scene: 'give', word } : null
  return ITEMS.has(word) && art[word] ? { scene: 'item', word } : null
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
    const m = meaningScene(word, art)
    return m ? [{ ...m, audio: w.audio }] : []
  })
}

export const SCENES_PER_COURSE = 2
/** 유닛의 첫째 날 끝에만 나와, 앞선 낱말에 밀리면 한 번도 장면이 없는 낱말. 첫째 날에는 이것부터 잡고 둘째 날에는 앞선 낱말에 자리를 준다
 *  (이런 유닛은 두 날에 같은 두 낱말 자리를 다룬다. 시험이 섬 1 의 뜻 장면이 모두 한 번은 나오는지 지킨다) */
const LATE = new Set(['sit', 'sad', 'leg', 'mouse', 'rice'])
/** 코스 하나의 계획: 활동 번호(0부터) → 그 활동을 마친 뒤의 장면 */
export function planScenes(course: Pick<KidsCourse, 'activities' | 'dayInUnit'>, art: Art, limit = SCENES_PER_COURSE): ScenePlan {
  // 새 후보를 기존 순환에 섞으면 이미 유일한 날에 서던 말(sun 등)이 밀린다.
  // 먼저 기존 계획을 그대로 잡고 그 뒤 남는 자리를 채운다.
  const options: Option[] = course.activities.slice(0, -1).flatMap((a, index) => sceneOptions(a, art).map(plan => ({
    index, plan, rank: plan.scene === 'meal' ? 3 : course.dayInUnit === 1 && LATE.has(plan.word) ? 0 : plan.scene === 'item' ? 2 : 1,
  })))
  const out = new Map<number, PlannedScene>()
  for (const rank of [0, 1, 2, 3]) {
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
  return out
}
