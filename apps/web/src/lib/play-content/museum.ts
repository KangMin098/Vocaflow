// apps/web/src/lib/play-content/museum.ts
// 낱말 박물관: 전시실마다 진열 칸이 있고, 아이가 실제로 기억하는 낱말(growth.words.known)로만 채워진다.
// 낱말 목록(knownWords)이 주어지면 그 낱말만 해당 전시실에 놓고, 없으면 기억한 낱말 수를 전시실 순서대로 누적 문턱으로 나눈다.
// 칸마다 전시실이 정한 낱말이 있다. 문턱 방식은 채운 칸 수만 실제 기억 수에서 오고, 칸에는 그 칸의 낱말을 전시한다.
// 채운 칸 수는 실제 기억 기록을 넘지 않는다(숙달을 지어내지 않는다). 성장에 산입하지 않는다.
import { WORD_GROUPS } from './word-groups'
import type { PlayGrowth } from './growth'

const GROUP = Object.fromEntries(WORD_GROUPS.map(group => [group.id, group.words])) as Record<string, readonly string[]>

export const MUSEUM_HALLS = [
  { id: 'animal', name: '동물관', words: GROUP.animal },
  { id: 'food', name: '음식관', words: GROUP.food },
  { id: 'color', name: '색깔관', words: GROUP.color },
  { id: 'action', name: '움직임관', words: GROUP.action },
  // 마음관: 낱말 자료(words.ts EXPANSION_DEFINITIONS)에 뜻이 있는 마음·느낌 낱말만 쓴다.
  { id: 'feeling', name: '마음관', words: ['happy', 'sad', 'hot', 'cold', 'big', 'small'] },
  { id: 'family', name: '가족관', words: GROUP.family },
  { id: 'body', name: '몸관', words: GROUP.body },
] as const satisfies readonly { id: string; name: string; words: readonly string[] }[]

export type MuseumHallId = (typeof MUSEUM_HALLS)[number]['id']
/** word: 이 칸이 전시하는 낱말(전시실 정의). 빈 칸은 화면에서 실루엣으로만 보인다. */
export interface MuseumSlot { id: string; filled: boolean; word: string }
export interface MuseumHall { id: MuseumHallId; name: string; slots: MuseumSlot[]; filled: number; complete: boolean; plaque: string | null }
export interface Museum { halls: MuseumHall[]; donated: number; total: number; mode: 'words' | 'count' }

export const MUSEUM_TOTAL = MUSEUM_HALLS.reduce((sum, hall) => sum + hall.words.length, 0)

/** 박물관 상태. knownWords 는 실제 기억 기록(소문자 낱말)일 때만 넘긴다. */
export function buildMuseum(growth: Pick<PlayGrowth, 'words'>, knownWords?: readonly string[] | null): Museum {
  const known = Math.max(0, Math.floor(growth.words.known || 0))
  const set = knownWords ? new Set(knownWords.map(word => word.trim().toLowerCase())) : null
  let offset = 0
  const halls = MUSEUM_HALLS.map(hall => {
    const slots = hall.words.map((word, index): MuseumSlot => {
      const filled = set ? set.has(word) : offset + index < known
      return { id: `${hall.id}:${index}`, filled, word }
    })
    offset += hall.words.length
    const filled = slots.filter(slot => slot.filled).length
    const complete = filled === slots.length
    return { id: hall.id, name: hall.name, slots, filled, complete, plaque: complete ? `${hall.name} 완성 — 낱말 ${slots.length}개를 모두 기증했어요` : null }
  })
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

/** 전시실 완성을 처음 본 기록 키(본 칸 기록과 같은 저장소에 함께 둔다) */
export const hallSeenId = (hallId: string) => `hall:${hallId}`

/** 완성됐지만 아직 완성 의식을 보지 않은 전시실 */
export function newlyCompleted(museum: Museum, seen: readonly string[]): MuseumHallId[] {
  const had = new Set(seen)
  return museum.halls.filter(hall => hall.complete && !had.has(hallSeenId(hall.id))).map(hall => hall.id)
}

/** 완성한 전시실 수 / 전체 */
export function completedHalls(museum: Museum): { done: number; total: number } {
  return { done: museum.halls.filter(hall => hall.complete).length, total: museum.halls.length }
}

/** 열린 전시실: 첫 전시실이거나 한 칸이라도 채운 전시실 */
export function openHalls(museum: Museum): MuseumHall[] {
  return museum.halls.filter((hall, index) => index === 0 || hall.filled > 0)
}

/**
 * 다음 전시실 미리보기. 아직 열리지 않은 첫 전시실이 있으면 잠긴 미리보기(need: 열리기까지 기억할 낱말 수),
 * 모두 열렸으면 완성에 가장 가까운 미완성 전시실까지 남은 칸 수. 모두 완성이면 null(없는 전시실을 지어내지 않는다).
 * 문턱 방식은 앞 전시실의 빈 칸을 모두 채워야 다음 칸이 켜지므로 그 수 + 1, 낱말 방식은 그 전시실 낱말 하나면 열린다.
 */
export function museumPreview(museum: Museum): { kind: 'locked'; hall: MuseumHall; need: number } | { kind: 'progress'; hall: MuseumHall; left: number } | null {
  const open = new Set(openHalls(museum).map(hall => hall.id))
  const lockedIndex = museum.halls.findIndex(hall => !open.has(hall.id))
  if (lockedIndex >= 0) {
    const hall = museum.halls[lockedIndex]
    const need = museum.mode === 'count'
      ? museum.halls.slice(0, lockedIndex).reduce((sum, item) => sum + item.slots.length - item.filled, 0) + 1
      : 1
    return { kind: 'locked', hall, need }
  }
  const pending = museum.halls.filter(hall => !hall.complete).sort((a, b) => (a.slots.length - a.filled) - (b.slots.length - b.filled))
  return pending[0] ? { kind: 'progress', hall: pending[0], left: pending[0].slots.length - pending[0].filled } : null
}

export interface MuseumQuiz { word: string; answer: string; choices: string[] }

/**
 * 진열품 되짚기 한 문제: 뜻 3개 중 고르기. 오답은 같은 전시실 낱말의 뜻에서 고른다(뜻이 같거나 없는 낱말 제외).
 * 고르기 순서는 낱말 위치로 정해진다(시계·난수 없음). 오답이 2개가 안 되면 null. 성장·숙달에 산입하지 않는다.
 */
export function museumQuiz(hallId: MuseumHallId, word: string, meaning: (word: string) => string | undefined): MuseumQuiz | null {
  const hall = MUSEUM_HALLS.find(item => item.id === hallId)
  const answer = meaning(word)
  if (!hall || !answer) return null
  const words: readonly string[] = hall.words
  const at = words.indexOf(word)
  const others: string[] = []
  for (let step = 1; step < words.length && others.length < 2; step += 1) {
    const ko = meaning(words[(at + step) % words.length])
    if (ko && ko !== answer && !others.includes(ko)) others.push(ko)
  }
  if (others.length < 2) return null
  const slot = Math.max(0, at) % 3
  const choices = [...others]
  choices.splice(slot, 0, answer)
  return { word, answer, choices }
}
