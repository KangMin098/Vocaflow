// apps/web/src/lib/play-content/museum.ts
// 낱말 박물관: 전시실마다 진열 칸이 있고, 아이가 실제로 기억하는 낱말(growth.knownWords)로만 채워진다.
// 낱말 목록(knownWords)이 주어지면 그 낱말만 칸에 놓고, 없으면 기억한 낱말 수를 전시실 순서대로 누적 문턱으로 나눈다.
// - 주제 전시실 10개: 앱이 실제로 가르치는 낱말(PLAY_WORDS) 전부를 뜻 묶음으로 나눈다. 앞 7개 전시실의 기존 낱말 순서는
//   그대로 두고 뒤에만 붙인다 — 기기에 남은 본 칸 기록(`animal:3` 같은 id)이 같은 낱말을 가리킨다.
// - 새 낱말관: 주제 전시실 밖에서 기억한 낱말(다른 꾸러미 코스 낱말)을 가나다순으로 48칸씩 담는다.
//   전체 칸 수는 초등 누계 권장 어휘(WORD_MILESTONES 끝, 600) 이상이 되도록 정한다.
// - 전시실은 단계별로 열린다: 기증 수가 문턱에 닿거나 그 전시실 낱말을 하나라도 기억하면 열린다.
// - 완성한 전시실: 관장 부엉이 영어 해설(CURATOR_LINES)과 그 전시실 낱말로 듣고 고르는 관람 투어(museumTour, 3문항).
// 채운 칸 수는 실제 기억 기록을 넘지 않는다(숙달을 지어내지 않는다). 성장에 산입하지 않는다. 시계·난수를 쓰지 않는다.
import { WORD_GROUPS } from './word-groups'
import { WORD_MILESTONES, type PlayGrowth } from './growth'

const GROUP = Object.fromEntries(WORD_GROUPS.map(group => [group.id, group.words])) as Record<string, readonly string[]>

type ThemedHallDef = { id: string; name: string; words: readonly string[]; unlockAt: number }

/** 주제 전시실. unlockAt: 이 수만큼 기증하면 열린다(첫 전시실은 처음부터). */
export const MUSEUM_HALLS = [
  { id: 'animal', name: '동물관', words: GROUP.animal, unlockAt: 0 },
  { id: 'food', name: '음식관', words: [...GROUP.food, 'egg'], unlockAt: 3 },
  { id: 'color', name: '색깔관', words: GROUP.color, unlockAt: 6 },
  { id: 'action', name: '움직임관', words: [...GROUP.action, 'up', 'down'], unlockAt: 10 },
  // 마음관: 낱말 자료(words.ts EXPANSION_DEFINITIONS)에 뜻이 있는 마음·느낌 낱말만 쓴다.
  { id: 'feeling', name: '마음관', words: ['happy', 'sad', 'hot', 'cold', 'big', 'small'], unlockAt: 14 },
  { id: 'family', name: '가족관', words: [...GROUP.family, 'family'], unlockAt: 18 },
  { id: 'body', name: '몸관', words: GROUP.body, unlockAt: 22 },
  { id: 'number', name: '숫자관', words: GROUP.number, unlockAt: 28 },
  { id: 'sky', name: '하늘·자연관', words: [...GROUP.sky, 'tree'], unlockAt: 34 },
  { id: 'thing', name: '물건관', words: GROUP.thing, unlockAt: 40 },
] as const satisfies readonly ThemedHallDef[]

export type ThemedHallId = (typeof MUSEUM_HALLS)[number]['id']
export type WingHallId = `wing-${number}`
export type MuseumHallId = ThemedHallId | WingHallId

/** 기존(7개 전시실 46칸) 크기 — 크기가 그대로인 전시실은 완성 기록 id 도 그대로 쓴다. */
const LEGACY_SIZE: Readonly<Record<string, number>> = { animal: 8, food: 5, color: 9, action: 4, feeling: 6, family: 5, body: 9 }

export const THEMED_TOTAL = MUSEUM_HALLS.reduce((sum, hall) => sum + hall.words.length, 0)
/** 박물관 목표: 초등 누계 권장 어휘(낱말 사다리 마지막 이정표) */
export const MUSEUM_GOAL = WORD_MILESTONES[WORD_MILESTONES.length - 1]
/** 새 낱말관 한 곳의 칸 수(3·4·6·8열로 나누어떨어진다) */
export const WING_SIZE = 48
export const WING_COUNT = Math.max(1, Math.ceil((MUSEUM_GOAL - THEMED_TOTAL) / WING_SIZE))
export const MUSEUM_TOTAL = THEMED_TOTAL + WING_COUNT * WING_SIZE
/** 새 낱말관 k 는 앞 칸이 거의 찰 때 미리 열린다(문턱 방식에서 다음 방이 보이도록 한 줄 앞에서). */
const wingUnlockAt = (k: number) => THEMED_TOTAL - 12 + WING_SIZE * (k - 1)

const THEMED_WORDS = new Set<string>(MUSEUM_HALLS.flatMap(hall => [...hall.words]))
const WORD_SHAPE = /^[a-z][a-z' -]*$/

/** word: 이 칸이 전시하는 낱말. 주제 전시실 빈 칸은 그 낱말의 실루엣, 새 낱말관 빈 칸은 word 가 '' 다. */
export interface MuseumSlot { id: string; filled: boolean; word: string }
export interface MuseumHall { id: MuseumHallId; name: string; kind: 'theme' | 'wing'; unlockAt: number; slots: MuseumSlot[]; filled: number; complete: boolean; plaque: string | null }
export interface Museum { halls: MuseumHall[]; donated: number; total: number; mode: 'words' | 'count' }

function finishHall(id: MuseumHallId, name: string, kind: MuseumHall['kind'], unlockAt: number, slots: MuseumSlot[]): MuseumHall {
  const filled = slots.filter(slot => slot.filled).length
  const complete = filled === slots.length
  return { id, name, kind, unlockAt, slots, filled, complete, plaque: complete ? `${name} 완성 — 낱말 ${slots.length}개를 모두 기증했어요` : null }
}

/** 박물관 상태. knownWords 는 실제 기억 기록(낱말)일 때만 넘긴다. */
export function buildMuseum(growth: Pick<PlayGrowth, 'words'>, knownWords?: readonly string[] | null): Museum {
  const known = Math.max(0, Math.floor(growth.words.known || 0))
  const set = knownWords ? new Set(knownWords.map(word => word.trim().toLowerCase()).filter(word => WORD_SHAPE.test(word))) : null
  let offset = 0
  const themed = MUSEUM_HALLS.map(hall => {
    const slots = hall.words.map((word, index): MuseumSlot => ({ id: `${hall.id}:${index}`, filled: set ? set.has(word) : offset + index < known, word }))
    offset += hall.words.length
    return finishHall(hall.id, hall.name, 'theme', hall.unlockAt, slots)
  })
  // 새 낱말관: 낱말 방식은 주제 밖 기억 낱말(가나다순)을, 문턱 방식은 주제 칸을 넘는 기억 수를 차례로 놓는다.
  const extras = set ? [...set].filter(word => !THEMED_WORDS.has(word)).sort() : []
  const overflow = Math.max(0, known - THEMED_TOTAL)
  const wings = Array.from({ length: WING_COUNT }, (_, w) => {
    const k = w + 1
    const id: WingHallId = `wing-${k}`
    const slots = Array.from({ length: WING_SIZE }, (_, index): MuseumSlot => {
      const at = w * WING_SIZE + index
      if (set) {
        const word = extras[at]
        // 낱말 id 로 둬서 새 낱말이 앞에 끼어들어도 본 기록이 다른 칸으로 밀리지 않는다
        return word ? { id: `new:${word}`, filled: true, word } : { id: `${id}:${index}`, filled: false, word: '' }
      }
      return { id: `${id}:${index}`, filled: at < overflow, word: '' }
    })
    return finishHall(id, `새 낱말 ${k}관`, 'wing', wingUnlockAt(k), slots)
  })
  const halls = [...themed, ...wings]
  const donated = halls.reduce((sum, hall) => sum + hall.filled, 0)
  return { halls, donated, total: MUSEUM_TOTAL, mode: set ? 'words' : 'count' }
}

/** 채워졌지만 아직 보지 않은 칸 */
export function newlyFilled(museum: Museum, seen: readonly string[]): string[] {
  const had = new Set(seen)
  return museum.halls.flatMap(hall => hall.slots.filter(slot => slot.filled && !had.has(slot.id)).map(slot => slot.id))
}

/** 본 칸 기록(채워진 칸만, 중복 없이) */
export function markSeen(seen: readonly string[], ids: readonly string[]): string[] {
  return [...new Set([...seen, ...ids])]
}

export const museumSeenKey = (childId: string) => `everyen-play-museum-seen:${childId}`

export function parseSeen(raw: string | null): string[] {
  try {
    const value: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  } catch { return [] }
}

/**
 * 전시실 완성을 처음 본 기록 id(본 칸 기록과 같은 저장소에 함께 둔다).
 * 기존 크기 그대로인 전시실(또는 크기를 모를 때)은 예전 id `hall:<id>`, 칸이 늘어난 전시실은 `hall:<id>:<칸 수>` —
 * 커진 전시실을 다시 완성하면 새로 축하하고, 그대로인 전시실은 다시 터뜨리지 않는다.
 */
export const hallSeenId = (hallId: string, size?: number) =>
  size === undefined || LEGACY_SIZE[hallId] === size ? `hall:${hallId}` : `hall:${hallId}:${size}`

/** 완성됐지만 아직 완성 의식을 보지 않은 전시실 */
export function newlyCompleted(museum: Museum, seen: readonly string[]): MuseumHallId[] {
  const had = new Set(seen)
  return museum.halls.filter(hall => hall.complete && !had.has(hallSeenId(hall.id, hall.slots.length))).map(hall => hall.id)
}

/** 완성한 전시실 수 / 전체 */
export function completedHalls(museum: Museum): { done: number; total: number } {
  return { done: museum.halls.filter(hall => hall.complete).length, total: museum.halls.length }
}

/** 열린 전시실: 첫 전시실, 한 칸이라도 채운 전시실, 또는 기증 수가 문턱에 닿은 전시실 */
export function openHalls(museum: Museum): MuseumHall[] {
  return museum.halls.filter((hall, index) => index === 0 || hall.filled > 0 || museum.donated >= hall.unlockAt)
}

/**
 * 다음 전시실 미리보기. 아직 열리지 않은 첫 전시실이 있으면 잠긴 미리보기(need: 문턱까지 더 기억할 낱말 수),
 * 모두 열렸으면 완성에 가장 가까운 미완성 전시실까지 남은 칸 수. 모두 완성이면 null(없는 전시실을 지어내지 않는다).
 * 문턱 방식은 앞 전시실 빈 칸을 모두 채우면 그 전시실에 칸이 켜져서도 열리므로 둘 중 작은 수다.
 */
export function museumPreview(museum: Museum): { kind: 'locked'; hall: MuseumHall; need: number } | { kind: 'progress'; hall: MuseumHall; left: number } | null {
  const open = new Set(openHalls(museum).map(hall => hall.id))
  const lockedIndex = museum.halls.findIndex(hall => !open.has(hall.id))
  if (lockedIndex >= 0) {
    const hall = museum.halls[lockedIndex]
    const byThreshold = hall.unlockAt - museum.donated
    const byFill = museum.halls.slice(0, lockedIndex).reduce((sum, item) => sum + item.slots.length - item.filled, 0) + 1
    const need = Math.max(1, museum.mode === 'count' ? Math.min(byThreshold, byFill) : byThreshold)
    return { kind: 'locked', hall, need }
  }
  const pending = museum.halls.filter(hall => !hall.complete).sort((a, b) => (a.slots.length - a.filled) - (b.slots.length - b.filled))
  return pending[0] ? { kind: 'progress', hall: pending[0], left: pending[0].slots.length - pending[0].filled } : null
}

/**
 * 진열 열 수: 칸 수를 [min, max] 열로 나눌 때 마지막 줄 빈 자리가 적은 수. 빈 자리 1개 = 열 1개 줄임 2번 값.
 * 같으면 열이 많은 쪽. 결정적(같은 입력 → 같은 열 수).
 */
export function balancedColumns(count: number, max: number, min = 3): number {
  const top = Math.max(1, Math.min(max, count))
  const low = Math.max(1, Math.min(min, top))
  let best = top, bestScore = Infinity
  for (let cols = top; cols >= low; cols -= 1) {
    const rest = count % cols
    const score = (rest === 0 ? 0 : cols - rest) * 2 + (top - cols)
    if (score < bestScore) { best = cols; bestScore = score }
  }
  return best
}

/** 새 낱말관은 48칸을 한꺼번에 늘어놓지 않는다: 채운 칸 + 다음 빈 칸이 든 줄까지(열 수의 배수)만 보인다. */
export function visibleSlotCount(hall: Pick<MuseumHall, 'kind' | 'filled' | 'slots'>, cols: number): number {
  if (hall.kind === 'theme') return hall.slots.length
  const step = Math.max(1, cols)
  return Math.min(hall.slots.length, Math.ceil((hall.filled + 1) / step) * step)
}

/**
 * 관장 부엉이 해설: 전시실을 완성하면 영어 한 문장(en-US 음성)으로 소개한다. ko 는 화면 도움말(소리로 내지 않는다).
 * 새 낱말관은 모두 같은 해설을 쓴다.
 */
export const CURATOR_LINES: Readonly<Record<ThemedHallId | 'wing', { en: string; ko: string }>> = {
  animal: { en: 'These are animals you know!', ko: '네가 아는 동물들이에요!' },
  food: { en: 'Look at all this yummy food!', ko: '맛있는 음식이 가득해요!' },
  color: { en: 'What a colorful room you made!', ko: '알록달록한 방을 만들었어요!' },
  action: { en: 'You know so many ways to move!', ko: '움직이는 말을 이렇게 많이 알아요!' },
  feeling: { en: 'You can say how you feel!', ko: '내 마음을 영어로 말할 수 있어요!' },
  family: { en: 'Say hello to the whole family!', ko: '가족 모두에게 인사해요!' },
  body: { en: 'You know your body from head to foot!', ko: '머리부터 발끝까지 알아요!' },
  number: { en: 'You can count from one to ten!', ko: '하나부터 열까지 셀 수 있어요!' },
  sky: { en: 'Look up! You know the sky and the trees!', ko: '하늘과 나무 낱말을 알아요!' },
  thing: { en: 'You know the things all around you!', ko: '내 주변 물건 이름을 알아요!' },
  wing: { en: 'Wow, look at all the new words you know!', ko: '새 낱말을 이렇게 많이 알아요!' },
}

export const curatorLine = (hallId: MuseumHallId) => CURATOR_LINES[(hallId.startsWith('wing-') ? 'wing' : hallId) as ThemedHallId | 'wing']

export interface TourQuestion { word: string; choices: string[] }

/**
 * 관람 투어: 완성한 전시실 낱말로 「듣고 고르기」 count 문제(기본 3). 연습이다 — 성장·숙달에 넣지 않는다.
 * 정답 낱말은 전시실에 고르게 퍼진 자리에서, 오답 2개는 같은 전시실의 다른 낱말에서 고른다. 정답 자리는 문제마다 바뀐다.
 * 결정적(시계·난수 없음). 진열된 낱말이 3개가 안 되면 빈 목록(없는 문제를 만들지 않는다).
 */
export function museumTour(hall: Pick<MuseumHall, 'slots'>, count = 3): TourQuestion[] {
  const words = [...new Set(hall.slots.filter(slot => slot.filled && slot.word).map(slot => slot.word))]
  const n = words.length
  if (n < 3) return []
  const step = Math.max(1, Math.floor(n / 3))
  const total = Math.min(count, n)
  return Array.from({ length: total }, (_, q) => {
    const at = Math.floor(((q + 0.5) * n) / total) % n
    const word = words[at]
    // 전시실을 step 간격으로 건너뛰며 고르고, 모자라면(간격이 n 과 맞물릴 때) 차례대로 채운다
    const candidates = [...Array.from({ length: n }, (_, k) => words[(at + (k + 1) * step) % n]), ...words]
    const choices = [...new Set(candidates.filter(other => other !== word))].slice(0, 2)
    choices.splice((q + at) % 3, 0, word)
    return { word, choices }
  })
}

/** 가로로 넘치는 띠의 양 끝 표시: 앞쪽·뒤쪽에 더 볼 칩이 있는지(1px 오차는 끝으로 본다). */
export function stripEdges(scrollLeft: number, clientWidth: number, scrollWidth: number): { start: boolean; end: boolean } {
  if (!(scrollWidth > clientWidth + 1)) return { start: false, end: false }
  return { start: scrollLeft > 1, end: scrollLeft + clientWidth < scrollWidth - 1 }
}

/** 동선: 열린 전시실 중 지금 전시실의 앞·뒤 */
export function hallNeighbors(open: readonly Pick<MuseumHall, 'id' | 'name'>[], id: MuseumHallId): { prev: Pick<MuseumHall, 'id' | 'name'> | null; next: Pick<MuseumHall, 'id' | 'name'> | null } {
  const at = open.findIndex(hall => hall.id === id)
  if (at < 0) return { prev: null, next: null }
  return { prev: open[at - 1] ?? null, next: open[at + 1] ?? null }
}

export interface MuseumQuiz { word: string; answer: string; choices: string[] }

/**
 * 진열품 되짚기 한 문제: 뜻 3개 중 고르기. 오답은 같은 전시실 낱말의 뜻에서 고른다(뜻이 같거나 없는 낱말 제외).
 * 새 낱말관은 pool(그 관에 진열된 낱말)에서 고른다. 고르기 순서는 낱말 위치로 정해진다(시계·난수 없음).
 * 오답이 2개가 안 되면 null. 성장·숙달에 산입하지 않는다.
 */
export function museumQuiz(hallId: MuseumHallId, word: string, meaning: (word: string) => string | undefined, pool?: readonly string[]): MuseumQuiz | null {
  const hall = MUSEUM_HALLS.find(item => item.id === hallId)
  const answer = meaning(word)
  const words: readonly string[] = hall ? hall.words : pool ?? []
  if (!answer || !words.length) return null
  const at = words.indexOf(word)
  const others: string[] = []
  for (let step = 1; step < words.length && others.length < 2; step += 1) {
    const ko = meaning(words[(Math.max(0, at) + step) % words.length])
    if (ko && ko !== answer && !others.includes(ko)) others.push(ko)
  }
  if (others.length < 2) return null
  const slot = Math.max(0, at) % 3
  const choices = [...others]
  choices.splice(slot, 0, answer)
  return { word, answer, choices }
}
