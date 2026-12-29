// apps/web/src/components/kids/papercut/motion/day/course-game.ts
import { activityWords, isKidsAsset, validWordChange, type KidsCourse, type KidsWord } from '@/components/kids/contracts'
import { reviewedPhonicsWordPicture } from '@/lib/play-content/reviewed-phonics-pictures'
import type { Print, StampLesson } from '../stamp/orders'
import type { MillLesson, Piece } from '../blend/round'
import { PAIRS, type AskKind } from '../castle/gate-logic'
import { cargoPairs, type CargoKind } from '../crane/orders'
import type { BoxLesson } from '../castle-room/round'
import { trainLesson, type TrainLesson } from '../train/round'
import { shadowLesson, type ShadowLesson } from '../shadow/round'

export type CourseGame =
  | { kind: 'Bridge'; firstKind?: AskKind }
  | { kind: 'Harbor'; firstKind: CargoKind }
  | { kind: 'Stamp'; lesson: StampLesson }
  | { kind: 'Mill'; lesson: MillLesson; activity?: string }
  | { kind: 'Room'; lesson: BoxLesson }
  | { kind: 'Train'; lesson: TrainLesson }
  | { kind: 'Theatre'; lesson: ShadowLesson }

// 보기에만 끼어 있던 낱말을 새 물음으로 승격하지 않는다.
function taught(course: KidsCourse) {
  const words = course.activities.flatMap(a => {
    if (a.kind === 'word-change') return [a.from, a.target]
    if ('target' in a && typeof a.target === 'object' && 'word' in a.target) return [a.target]
    if ('sequence' in a) return a.sequence
    if (a.kind === 'odd-one-out' || a.kind === 'say-frame') return []
    return activityWords(a)
  })
  return [...new Map(words.map(w => [w.word, w])).values()]
}

function printable(w: KidsWord) {
  const p = w.picture
  if (!p || p.columns !== 4 || p.rows !== 4 || ![p.x, p.y].every(n => Number.isInteger(n) && n >= 0 && n < 4)
    || !isKidsAsset(p.src) || !isKidsAsset(w.audio) || !/^[a-z]+$/.test(w.word)) return null
  return { word: w.word, audio: w.audio, sheet: p.src, cell: p.y * 4 + p.x }
}
type Card = NonNullable<ReturnType<typeof printable>>

// 섬 3 표시 전용. 어휘·뜻·원 시트·칸이 모두 일치한 단일 그림만 교체한다.
function phonicsCard(w: KidsWord) {
  const card = printable(w)
  if (!card) return null
  const { picture, pictureCue, comparisonPicture } = reviewedPhonicsWordPicture(w)
  if (picture === w.picture) return card
  if (!picture || pictureCue || comparisonPicture || !isKidsAsset(picture.src)
    || picture.columns !== 1 || picture.rows !== 1 || picture.x !== 0 || picture.y !== 0) return null
  return { ...card, sheet: picture.src, cell: 0, single: true }
}

// 섬 2에서 배운 글자 순서. 첫 글자가 같은 날에는 다른 단원의 그림을 끌어오지 않는다.
const alphabet = [
  ['s', 'a', 't', 'p', 'in'], ['ck', 'e', 'h', 'rm', 'd'], ['g', 'o', 'u', 'lf', 'b'], ['jz', 'wv', 'yxq'],
]
function stamps(cards: Card[], level: number, unit: number, last: boolean): StampLesson | null {
  const known = alphabet.slice(0, level - 6).flat().join('') + alphabet[level - 6].slice(0, unit).join('')
  const eligible: Print[] = []
  for (const c of cards) {
    const letter = last ? c.word.slice(-1) : c.word[0]
    if (!known.includes(letter) || !c.sheet.includes('/letter-island/')) continue
    if (last ? !/[bdfklmnpstxz]$/.test(c.word) || /(sh|ch|th|gh|ng|ck|ph|mb)$/.test(c.word)
      : /^(ch|sh|th|ph|kn|wr|qu|[aeiou]|[cg][ei])/i.test(c.word)) continue
    eligible.push({ ...c, letter: letter.toUpperCase() })
  }
  const pairs: [Print, Print][] = []
  for (const [i, a] of eligible.entries()) {
    const b = eligible.slice(i + 1).find(other =>
      other.letter !== a.letter && !['CK', 'KC'].includes(a.letter + other.letter))
    if (b) pairs.push([a, b])
    if (pairs.length === 4) break
  }
  return pairs.length ? { edge: last ? 'last' : 'first', pairs } : null
}

// 섬 3 코스에서 실제로 한 글자를 바꾼 짝만 쓴다. 세 톱니 위에 묶음 글자를 그대로 놓는다.
const phonics: Record<string, [string, string, string]> = {
  ship: ['sh', 'i', 'p'], shop: ['sh', 'o', 'p'], ring: ['r', 'i', 'ng'], sing: ['s', 'i', 'ng'],
  pick: ['p', 'i', 'ck'], sick: ['s', 'i', 'ck'], try: ['t', 'r', 'y'], dry: ['d', 'r', 'y'],
  // name/same, bike/hike, fine/line은 떨어진 모음 철자를 함께 표시할 수 있을 때까지 보류한다.
  tail: ['t', 'ai', 'l'], fail: ['f', 'ai', 'l'], book: ['b', 'oo', 'k'], cook: ['c', 'oo', 'k'],
  park: ['p', 'ar', 'k'], dark: ['d', 'ar', 'k'],
}
function mill(a: Card, b: Card, cvc: boolean): MillLesson {
  const split = (s: string) => cvc ? (/^[bcdfghjklmnprstvwz][aeiou][bdfgklmnpt]$/.test(s)
    ? [s[0], s[1], s[2]] as [string, string, string] : null) : phonics[s]
  const x = split(a.word), y = split(b.word)
  if (!x || !y) return []
  const diff = ([0, 1, 2] as const).filter(i => x[i] !== y[i])
  if (diff.length !== 1) return []
  const at = diff[0]
  const pair: [Piece, Piece] = [{ ...a, chunks: x, at, letter: x[at] }, { ...b, chunks: y, at, letter: y[at] }]
  return [pair]
}

const soundUnits = new Set(['sky-things', 'colors', 'numbers', 'animals', 'first-picnic', 'move-together',
  'big-small', 'everyday-review', 'feet-go', 'color-room', 'count-picnic', 'opposite-play', 'island-review', 'colors-race-01'])

// 같은 단원에서 반복하는 책이나 오답 보기는 오늘의 목표가 아니다.
function soundTargets(course: KidsCourse) {
  return course.activities.flatMap(a => {
    if ('sequence' in a) return a.sequence.map(w => w.word)
    if ('target' in a) return [a.target.word]
    return []
  })
}

// 앱에서 같은 판에 속하는 완료 수업만 전달한다. 수업 ID나 아이 정보는 브라우저로 넘기지 않는다.
export function reviewWords(completed: readonly KidsCourse[]): string[] {
  const pairs = [...Object.values(PAIRS), ...Object.values(cargoPairs)]
  const needed = new Set<string>(pairs.flat())
  return [...new Set(completed.flatMap(soundTargets).filter(w => needed.has(w)))]
}

// 첫 물음의 대조만 정한다. 목표 낱말과 자리는 놀이에서 따로 뽑는다.
function soundGame(course: KidsCourse): Extract<CourseGame, { kind: 'Bridge' | 'Harbor' }> | null {
  const targets = soundTargets(course)
  const topics = [
    { kind: 'Bridge', firstKind: 'size', pair: PAIRS.size },
    { kind: 'Bridge', firstKind: 'height', pair: PAIRS.height },
    { kind: 'Bridge', firstKind: 'action', pair: PAIRS.action },
    { kind: 'Harbor', firstKind: 'colour', pair: cargoPairs.colour },
    { kind: 'Harbor', firstKind: 'count', pair: cargoPairs.count },
  ] as const
  let best: typeof topics[number] | undefined
  let score = 0
  for (const topic of topics) {
    const hits = targets.filter(word => topic.pair.some(w => w === word))
    // 두 낱말을 함께 다룬 대조가 우선이고, 다음은 목표로 다룬 횟수다.
    const value = new Set(hits).size * (targets.length + 1) + hits.length
    if (value > score) { score = value; best = topic }
  }
  if (!best) {
    // 이미 11유닛을 마친 뒤 첫 단원을 다시 여는 기존 혼합 복습.
    return course.unitId === 'sky-things' && targets.length ? { kind: 'Bridge' } : null
  }
  return best.kind === 'Bridge' ? { kind: 'Bridge', firstKind: best.firstKind }
    : { kind: 'Harbor', firstKind: best.firstKind }
}

export function courseGame(course: KidsCourse, gate: boolean, knownBefore?: readonly string[]): CourseGame | null {
  const id = course.unitId ?? ''
  const words = taught(course)
  const letter = /^i2-l(0[6-9]|10)-u([1-6])$/.exec(id)
  const cards = words.map(printable).filter((c): c is Card => !!c)
  if (letter) {
    const level = Number(letter[1])
    if (level === 10) {
      const lesson = cards.flatMap((a, i) => cards.slice(i + 1).flatMap(b => mill(a, b, true))).slice(0, 4)
      return lesson.length ? { kind: 'Mill', lesson } : null
    }
    const last = course.activities.some(a => a.kind === 'final')
    if (!last && level === 8 && (letter[2] === '2' || letter[2] === '3')) return null
    const lesson = stamps(cards, level, Number(letter[2]), last)
    return lesson ? { kind: 'Stamp', lesson } : null
  }
  if (/^i3-l1[1-5]-u[1-6]$/.test(id)) {
    const changes = course.activities.filter(a => a.kind === 'word-change')
    const a = changes[0]
    if (changes.length !== 1 || a.kind !== 'word-change' || !validWordChange(a)) return null
    const from = phonicsCard(a.from), to = phonicsCard(a.target)
    const lesson = from && to ? mill(from, to, false) : []
    return lesson.length ? { kind: 'Mill', lesson, activity: a.id } : null
  }
  if (id === 'i4-l16-u3' || id === 'i4-l19-u2') {
    const lesson: BoxLesson = id === 'i4-l16-u3' ? ['in', 'on'] : ['in', 'on', 'under']
    const place = lesson[lesson.length - 1]
    if (course.activities.some(a => a.kind === 'sentence-picture' && a.text === 'The ball is ' + place + ' the box.'
      && a.audio === boxClip(place) && a.answer.endsWith('/ball-' + place + '-box.webp')))
      return { kind: 'Room', lesson }
    return null
  }
  // 섬 5: 그 수업이 다룬 문장을 칸으로 잇는다 · 섬 6: 그 수업의 장면 셋을 막에 건다(채점 없음)
  if (/^i5-/.test(id)) { const lesson = trainLesson(course); return lesson.length ? { kind: 'Train', lesson } : null }
  if (/^i6-/.test(id)) { const lesson = shadowLesson(course); return lesson ? { kind: 'Theatre', lesson } : null }
  if (!gate || !soundUnits.has(id)) return null
  const game = soundGame(course)
  // 이전 앱은 gate만 보낸다. 이력을 제공하면 빈 목록도 구분하고, 빠진 복습을 추측하지 않는다.
  if (knownBefore !== undefined && game) {
    const known = new Set([...knownBefore, ...soundTargets(course)])
    const pairs = game.kind === 'Bridge' ? PAIRS : cargoPairs
    if (Object.values(pairs).flat().some(w => !known.has(w))) return null
  }
  return game
}

export function boxClip(place: string) { return '/kids/media/word-island/csent-' + place + '.wav' }
