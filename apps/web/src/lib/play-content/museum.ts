// apps/web/src/lib/play-content/museum.ts
// 낱말 박물관: 전시실마다 진열 칸이 있고, 아이가 실제로 기억한 낱말로만 채워진다.
// - 영구 전시(낱말 방식): 한 번이라도 기억한 낱말(growth.learnedWords) + 지금 기억 중(knownWords) + 이 기기의 기증 기록을 진열한다.
//   한 번 전시된 낱말은 사라지지 않고 완성 명판도 남는다. 지금 기억 목록에 없는 전시물은 dim(「빛이 바랜 전시물」) —
//   잃은 것이 아니라 다시 만나자는 표시다. 듣고 고르기(reviveQuestion)를 맞히면 오늘 하루 다시 반짝인다(기기 표시만 · 성장 미산입).
// - 수 방식(낱말 목록 없음): 기억한 낱말 수를 전시실 순서대로 누적 문턱으로 나눠 칸 수만 켠다. 어떤 낱말인지 모르므로
//   칸에 낱말을 적지 않는다(아이가 안다는 증거 없는 낱말을 「기증」으로 보이지 않는다). 칸이 다 켜져도 「전시실 완성」을 주장하지 않는다(hallClaimable).
// - 주제 전시실 10개: 앱이 실제로 가르치는 낱말(PLAY_WORDS) 전부를 뜻 묶음으로 나눈다. 앞 7개 전시실의 기존 낱말 순서는
//   그대로 두고 뒤에만 붙인다 — 기기에 남은 본 칸 기록(`animal:3` 같은 id)이 같은 낱말을 가리킨다.
// - 표본실(새 낱말관): 주제 전시실 밖에서 기억한 낱말(다른 꾸러미 코스 낱말)을 분류표(SPECIMEN_TOPICS)의 대분류별
//   표본실(동물 표본실·장소 표본실…)에 담는다. 표본실 칸 수 = 그 분류표 낱말 중 주제 전시실 밖 낱말 수(자료에서 센다).
//   분류표에 없는 낱말은 「여러 낱말관」에 가나다순으로 놓는다. 여러 낱말관은 박물관 전체가 초등 누계 권장 어휘
//   (WORD_MILESTONES 끝, 600) 이상이 되는 칸을 기본으로 갖고, 실제 기억 낱말이 그보다 많으면 줄 단위로 늘어난다(버리지 않는다).
// - 전시실은 단계별로 열린다: 기증 수가 문턱에 닿거나 그 전시실 낱말을 하나라도 기억하면 열린다.
// - 완성한 전시실: 관장 부엉이 영어 해설(CURATOR_LINES · WING_CURATOR_LINES)과 그 전시실 낱말로 듣고 고르는 관람 투어(museumTour, 3문항).
// - 기증 의식: 낱말이 새로 「기억」이 되면 관장 부엉이가 낱말 + 영어 한마디(donationSpeech)를 들려준다. 기기·아이마다 낱말당 한 번(museumDonatedKey).
//   이어서 그 낱말의 예문 한 줄을 들려주고 문장 속에서 그 낱말을 한 번 찾게 한다(donationCheck · 연습).
// 채운 칸 수는 실제 기억 기록을 넘지 않는다(숙달을 지어내지 않는다). 성장에 산입하지 않는다. 시계·난수를 쓰지 않는다.
import { WORD_GROUPS } from './word-groups'
import { WORD_MILESTONES, type PlayGrowth, learnedCount } from './growth'
import { SPECIMEN_COLORS, SPECIMEN_NUMBERS, SPECIMEN_TOPICS, topicName, topicNameEn, topicWords, type SpecimenTopicId } from './museum-specimen'

const GROUP = Object.fromEntries(WORD_GROUPS.map(group => [group.id, group.words])) as Record<string, readonly string[]>

type ThemedHallDef = { id: string; en: string; name: string; words: readonly string[]; unlockAt: number }

/** 주제 전시실. unlockAt: 이 수만큼 기증하면 열린다(첫 전시실은 처음부터). */
export const MUSEUM_HALLS = [
  { id: 'animal', en: 'Animals Hall', name: '동물관', words: GROUP.animal, unlockAt: 0 },
  { id: 'food', en: 'Food Hall', name: '음식관', words: [...GROUP.food, 'egg'], unlockAt: 3 },
  { id: 'color', en: 'Colors Hall', name: '색깔관', words: GROUP.color, unlockAt: 6 },
  { id: 'action', en: 'Actions Hall', name: '움직임관', words: [...GROUP.action, 'up', 'down'], unlockAt: 10 },
  // 마음관: 낱말 자료(words.ts EXPANSION_DEFINITIONS)에 뜻이 있는 마음·느낌 낱말만 쓴다.
  { id: 'feeling', en: 'Feelings Hall', name: '마음관', words: ['happy', 'sad', 'hot', 'cold', 'big', 'small'], unlockAt: 14 },
  { id: 'family', en: 'Family Hall', name: '가족관', words: [...GROUP.family, 'family'], unlockAt: 18 },
  { id: 'body', en: 'Body Hall', name: '몸관', words: GROUP.body, unlockAt: 22 },
  { id: 'number', en: 'Numbers Hall', name: '숫자관', words: GROUP.number, unlockAt: 28 },
  { id: 'sky', en: 'Sky & Nature Hall', name: '하늘·자연관', words: [...GROUP.sky, 'tree'], unlockAt: 34 },
  { id: 'thing', en: 'Things Hall', name: '물건관', words: GROUP.thing, unlockAt: 40 },
] as const satisfies readonly ThemedHallDef[]

export type ThemedHallId = (typeof MUSEUM_HALLS)[number]['id']
export type WingKey = SpecimenTopicId | 'misc'
export type WingHallId = `wing-${WingKey}`
export type MuseumHallId = ThemedHallId | WingHallId

/** 기존(7개 전시실 46칸) 크기 — 크기가 그대로인 전시실은 완성 기록 id 도 그대로 쓴다. */
const LEGACY_SIZE: Readonly<Record<string, number>> = { animal: 8, food: 5, color: 9, action: 4, feeling: 6, family: 5, body: 9 }

export const THEMED_TOTAL = MUSEUM_HALLS.reduce((sum, hall) => sum + hall.words.length, 0)
/** 박물관 목표: 초등 누계 권장 어휘(낱말 사다리 마지막 이정표) */
export const MUSEUM_GOAL = WORD_MILESTONES[WORD_MILESTONES.length - 1]
/** 표본실 줄 단위: 세로 4열·가로 6열 모두 나누어떨어지는 수(여러 낱말관이 이 단위로 늘어난다) */
export const WING_ROW = 12

const THEMED_WORDS = new Set<string>(MUSEUM_HALLS.flatMap(hall => [...hall.words]))
const WORD_SHAPE = /^[a-z][a-z' -]*$/

/** 표본실 이름: 대분류 이름 + 표본실(「때」는 뜻이 갈려 「날·시간」으로 부른다) */
const WING_NAME_OVERRIDE: Partial<Record<SpecimenTopicId, string>> = { time: '날·시간 표본실' }
export const MISC_WING_NAME = '여러 낱말관'
/** 아이 화면에 쓰는 영어 이름(name 은 보호자·기록용 한국어) */
export const MISC_WING_EN = 'Word Room'

/** 분류 표본실: 분류표 차례대로, 주제 전시실 밖 낱말만(칸 수는 자료에서 센다). 낱말이 없는 분류는 표본실을 만들지 않는다. */
export const TOPIC_WINGS: readonly { id: WingHallId; topic: SpecimenTopicId; name: string; en: string; words: readonly string[] }[] = SPECIMEN_TOPICS
  .map(topic => ({ id: `wing-${topic.id}` as WingHallId, topic: topic.id, name: WING_NAME_OVERRIDE[topic.id] ?? `${topicName(topic.id)} 표본실`, en: topic.id === 'time' ? 'Days & Time Room' : `${topicNameEn(topic.id)} Room`, words: topicWords(topic.id).filter(word => !THEMED_WORDS.has(word)) }))
  .filter(wing => wing.words.length > 0)
const TOPIC_WING_OF = new Map<string, WingHallId>(TOPIC_WINGS.flatMap(wing => wing.words.map(word => [word, wing.id] as const)))
export const TOPIC_WING_TOTAL = TOPIC_WINGS.reduce((sum, wing) => sum + wing.words.length, 0)
/** 여러 낱말관 기본 칸 수: 박물관 전체가 목표(600) 이상이 되도록, 줄 단위로 올림(최소 한 줄) */
export const MISC_BASE = Math.max(WING_ROW, Math.ceil((MUSEUM_GOAL - THEMED_TOTAL - TOPIC_WING_TOTAL) / WING_ROW) * WING_ROW)
/** 기본 전체 칸 수(여러 낱말관이 늘어나지 않았을 때) */
export const MUSEUM_TOTAL = THEMED_TOTAL + TOPIC_WING_TOTAL + MISC_BASE
/** 표본실 수(분류 표본실 + 여러 낱말관) */
export const WING_COUNT = TOPIC_WINGS.length + 1

/** 이 낱말이 놓일 전시실 id(주제 전시실 → 분류 표본실 → 여러 낱말관). 낱말 꼴이 아니면 null. */
export function hallOfWord(raw: string): MuseumHallId | null {
  const word = raw.trim().toLowerCase()
  if (!WORD_SHAPE.test(word)) return null
  const themed = MUSEUM_HALLS.find(hall => (hall.words as readonly string[]).includes(word))
  if (themed) return themed.id
  return TOPIC_WING_OF.get(word) ?? 'wing-misc'
}

/**
 * word: 이 칸이 전시하는 낱말. 낱말 방식의 주제 전시실 빈 칸은 그 낱말의 실루엣(아직 못 만난 낱말), 표본실 빈 칸과
 * 수 방식의 모든 칸은 word 가 '' 다. dim: 한 번 기억했지만 지금 기억 목록에 없는 전시물(빛이 바랜 전시물) — 칸은 채워진 채다.
 */
export interface MuseumSlot { id: string; filled: boolean; word: string; dim?: boolean }
export interface MuseumHall { id: MuseumHallId; name: string; en: string; kind: 'theme' | 'wing'; unlockAt: number; slots: MuseumSlot[]; filled: number; complete: boolean; plaque: string | null }
/** fading: 빛이 바랜 전시물 수(낱말 방식 · 지금 기억 목록이 있을 때만 센다) */
export interface Museum { halls: MuseumHall[]; donated: number; total: number; mode: 'words' | 'count'; fading: number }

function finishHall(id: MuseumHallId, name: string, en: string, kind: MuseumHall['kind'], unlockAt: number, slots: MuseumSlot[]): MuseumHall {
  const filled = slots.filter(slot => slot.filled).length
  const complete = filled === slots.length
  return { id, name, en, kind, unlockAt, slots, filled, complete, plaque: complete ? `${en} complete! You gave all ${slots.length} words.` : null }
}

/** 박물관이 읽는 성장 값: 수(words) + 서버 기록에서 온 낱말 목록(있을 때만) */
export type MuseumGrowth = Pick<PlayGrowth, 'words'> & Partial<Pick<PlayGrowth, 'learnedWords' | 'knownWords'>>

const cleanWords = (list: readonly string[]) => list.map(word => (typeof word === 'string' ? word : '').trim().toLowerCase()).filter(word => WORD_SHAPE.test(word))

/**
 * 박물관 상태.
 * - 낱말 방식: growth.learnedWords(누적) · 지금 기억 목록(knownWords 인자 → growth.knownWords) 중 하나라도 있으면.
 *   진열 = learned ∪ known ∪ kept(이 기기의 기증 기록 — 예전에 기억해 전시한 낱말). 지금 기억 목록이 있으면 거기 없는 전시물은 dim.
 * - 수 방식: 목록이 없으면 learnedCount 만큼 칸을 켜되 낱말은 적지 않는다. kept 는 쓰지 않는다(목록 없이 낱말을 보이지 않는다).
 */
export function buildMuseum(growth: MuseumGrowth, knownWords?: readonly string[] | null, kept?: readonly string[] | null): Museum {
  const known = learnedCount(growth)
  const knownList = knownWords ?? growth.knownWords ?? null
  const learnedList = growth.learnedWords ?? null
  const set = knownList || learnedList ? new Set(cleanWords([...(learnedList ?? []), ...(knownList ?? []), ...(kept ?? [])])) : null
  const now = knownList ? new Set(cleanWords(knownList)) : null
  const place = (id: string, word: string): MuseumSlot => now && !now.has(word) ? { id, filled: true, word, dim: true } : { id, filled: true, word }
  let offset = 0
  const themed = MUSEUM_HALLS.map(hall => {
    const slots = hall.words.map((word, index): MuseumSlot => {
      const id = `${hall.id}:${index}`
      if (set) return set.has(word) ? place(id, word) : { id, filled: false, word }
      return { id, filled: offset + index < known, word: '' }
    })
    offset += hall.words.length
    return finishHall(hall.id, hall.name, hall.en, 'theme', hall.unlockAt, slots)
  })
  // 표본실: 낱말 방식은 주제 밖 기억 낱말을 분류 표본실(분류표 차례) · 여러 낱말관(가나다순)에 채운 칸부터 놓고,
  // 문턱 방식은 주제 칸을 넘는 기억 수를 표본실 차례대로 켠다(어떤 낱말인지 모르므로 낱말은 비워 둔다).
  const extras = set ? [...set].filter(word => !THEMED_WORDS.has(word)) : []
  const misc = extras.filter(word => !TOPIC_WING_OF.has(word)).sort()
  const defs = [
    ...TOPIC_WINGS.map(wing => ({ id: wing.id, name: wing.name, en: wing.en, size: wing.words.length, words: wing.words.filter(word => set?.has(word)) })),
    // 여러 낱말관은 기억 낱말이 기본 칸보다 많으면 줄 단위로 늘어난다(기억한 낱말을 버리지 않는다)
    { id: 'wing-misc' as WingHallId, name: MISC_WING_NAME, en: MISC_WING_EN, size: Math.max(MISC_BASE, Math.ceil(misc.length / WING_ROW) * WING_ROW), words: misc },
  ]
  let overflow = Math.max(0, known - THEMED_TOTAL)
  let unlockAt = THEMED_TOTAL - WING_ROW
  const wings = defs.map(def => {
    const slots = Array.from({ length: def.size }, (_, index): MuseumSlot => {
      if (set) {
        const word = def.words[index]
        // 낱말 id 로 둬서 새 낱말이 앞에 끼어들거나 표본실이 바뀌어도 본 기록이 다른 칸으로 밀리지 않는다
        return word ? place(`new:${word}`, word) : { id: `${def.id}:${index}`, filled: false, word: '' }
      }
      return { id: `${def.id}:${index}`, filled: index < overflow, word: '' }
    })
    overflow = Math.max(0, overflow - def.size)
    // 앞 표본실이 거의 찰 때(한 줄 앞에서) 다음 표본실이 보인다
    const hall = finishHall(def.id, def.name, def.en, 'wing', Math.max(0, unlockAt), slots)
    unlockAt += def.size
    return hall
  })
  const halls = [...themed, ...wings]
  const donated = halls.reduce((sum, hall) => sum + hall.filled, 0)
  const total = halls.reduce((sum, hall) => sum + hall.slots.length, 0)
  const fading = halls.reduce((sum, hall) => sum + hall.slots.filter(slot => slot.dim).length, 0)
  return { halls, donated, total, mode: set ? 'words' : 'count', fading }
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
 * 본 칸 기록 상한(항목 수). 본 칸·기증 기록은 허브 동기화(HUB_STATE_MAX_CHARS 9만 자)에 실린다.
 * 정상 기록은 채운 칸 id(주제 칸 + 표본실 `new:낱말` = 기억한 낱말 수만큼) + 전시실 완성 id 라 낱말 목록 크기로 자연 상한이 있다.
 * 다만 수 방식 ↔ 낱말 방식을 오가면 쓰이지 않는 칸 id(`wing-animal:7` 등)가 쌓일 수 있어, 상한을 넘을 때만 정리한다.
 */
export const MUSEUM_SEEN_MAX = 1200

/** 본 칸 기록 정리: 상한 이하면 그대로, 넘으면 완성 id(`hall:`) + 지금 채운 칸 id 만 남긴다(다시 비추지 않을 칸은 지키고 낡은 칸만 버린다). */
export function compactSeen(museum: Museum, seen: readonly string[]): string[] {
  const unique = [...new Set(seen)]
  if (unique.length <= MUSEUM_SEEN_MAX) return unique
  const live = new Set(museum.halls.flatMap(hall => hall.slots.filter(slot => slot.filled).map(slot => slot.id)))
  return unique.filter(id => id.startsWith('hall:') || live.has(id))
}

/** 기증 기록 정리: 낱말 꼴만, 중복 없이. 기증 기록은 진열(kept)에 다시 들어가므로 기억한 낱말 목록 크기가 곧 상한이다. */
export function compactDonated(donated: readonly string[]): string[] {
  return [...new Set(cleanWords(donated))]
}

/**
 * 전시실 완성을 처음 본 기록 id(본 칸 기록과 같은 저장소에 함께 둔다).
 * 기존 크기 그대로인 전시실(또는 크기를 모를 때)은 예전 id `hall:<id>`, 칸이 늘어난 전시실은 `hall:<id>:<칸 수>` —
 * 커진 전시실을 다시 완성하면 새로 축하하고, 그대로인 전시실은 다시 터뜨리지 않는다.
 */
export const hallSeenId = (hallId: string, size?: number) =>
  size === undefined || LEGACY_SIZE[hallId] === size ? `hall:${hallId}` : `hall:${hallId}:${size}`

/**
 * 전시실에서 아직 받침대에 놓지 않은 기증 카드 수. waiting: 기증 의식을 기다리는 낱말(새로 기억했지만 아이가 아직
 * 받침대에 놓지 않은 낱말 — 「나중에 놓기」로 닫은 카드 포함). 그 칸은 기억으로는 찼지만 진열(기증)은 확정 전이다.
 */
export function hallAwaiting(hall: Pick<MuseumHall, 'slots'>, waiting: readonly string[]): number {
  if (!waiting.length) return 0
  const set = new Set(waiting)
  return hall.slots.filter(slot => slot.filled && !!slot.word && set.has(slot.word)).length
}

/**
 * 「전시실 완성」을 주장해도 되는가: 낱말 방식에서 모든 칸이 실제 낱말로 찼고, 기다리는 기증 카드(waiting)가 그 전시실에 없을 때만.
 * 기증되지 않은 칸이 남았는데 완성을 축하하면 거짓 진행 표시다 — 카드를 모두 놓은 뒤에 완성 패·명판·의식을 연다.
 * 수 방식은 칸이 다 켜져도 어떤 낱말인지 모르므로 완성 패·명판·의식을 보이지 않는다(낱말 이름 없이 완성을 주장하지 않는다).
 */
export const hallClaimable = (museum: Pick<Museum, 'mode'>, hall: Pick<MuseumHall, 'complete'> & Partial<Pick<MuseumHall, 'slots'>>, waiting: readonly string[] = []) =>
  museum.mode === 'words' && hall.complete && (!hall.slots || hallAwaiting({ slots: hall.slots }, waiting) === 0)

/** 완성됐지만 아직 완성 의식을 보지 않은 전시실(수 방식은 없다 · 기다리는 기증 카드가 있는 전시실은 아직 아니다 — hallClaimable) */
export function newlyCompleted(museum: Museum, seen: readonly string[], waiting: readonly string[] = []): MuseumHallId[] {
  const had = new Set(seen)
  return museum.halls.filter(hall => hallClaimable(museum, hall, waiting) && !had.has(hallSeenId(hall.id, hall.slots.length))).map(hall => hall.id)
}

/** 완성한 전시실 수 / 전체(수 방식은 완성을 세지 않는다 · 기다리는 기증 카드가 있는 전시실은 세지 않는다) */
export function completedHalls(museum: Museum, waiting: readonly string[] = []): { done: number; total: number } {
  return { done: museum.halls.filter(hall => hallClaimable(museum, hall, waiting)).length, total: museum.halls.length }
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

/** 표본실은 칸을 한꺼번에 늘어놓지 않는다: 채운 칸 + 다음 빈 칸이 든 줄까지(열 수의 배수)만 보인다. */
export function visibleSlotCount(hall: Pick<MuseumHall, 'kind' | 'filled' | 'slots'>, cols: number): number {
  if (hall.kind === 'theme') return hall.slots.length
  const step = Math.max(1, cols)
  return Math.min(hall.slots.length, Math.ceil((hall.filled + 1) / step) * step)
}

/**
 * 관장 부엉이 해설: 전시실을 완성하면 영어 한 문장(en-US 음성)으로 소개한다. ko 는 화면 도움말(소리로 내지 않는다).
 * 표본실은 분류마다 해설이 있고(WING_CURATOR_LINES), wing 은 여러 낱말관 해설이다.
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

/** 표본실 해설(분류마다 한 문장). 여러 낱말관은 CURATOR_LINES.wing 과 같다. */
export const WING_CURATOR_LINES: Readonly<Record<WingKey, { en: string; ko: string }>> = {
  animal: { en: 'So many animals came to visit!', ko: '동물 친구들이 이렇게 많이 모였어요!' },
  food: { en: 'This room smells so good!', ko: '맛있는 냄새가 나는 방이에요!' },
  place: { en: 'You know so many places to go!', ko: '갈 수 있는 곳을 이렇게 많이 알아요!' },
  action: { en: 'Look at all the things you can do!', ko: '할 수 있는 일이 이렇게 많아요!' },
  feeling: { en: 'You can name so many feelings!', ko: '여러 가지 마음을 말할 수 있어요!' },
  describe: { en: 'You can tell what things are like!', ko: '어떤 모습인지 말할 수 있어요!' },
  nature: { en: 'The whole outdoors is in this room!', ko: '바깥 자연이 이 방에 다 있어요!' },
  body: { en: 'You know your body even better now!', ko: '내 몸 낱말을 더 많이 알아요!' },
  people: { en: 'Say hi to all these people!', ko: '여러 사람에게 인사해요!' },
  clothes: { en: 'What a great closet you made!', ko: '멋진 옷장을 만들었어요!' },
  transport: { en: 'Beep beep! You know so many rides!', ko: '탈것을 이렇게 많이 알아요!' },
  school: { en: 'You are ready for school!', ko: '학교 갈 준비가 됐어요!' },
  home: { en: 'You know the things in your home!', ko: '집 안 물건 이름을 알아요!' },
  toy: { en: "Let's play! You know so many games!", ko: '놀이 낱말을 이렇게 많이 알아요!' },
  time: { en: 'You can talk about days and time!', ko: '날과 시간을 말할 수 있어요!' },
  misc: CURATOR_LINES.wing,
}

const wingKey = (hallId: string): WingKey | null => hallId.startsWith('wing-') ? hallId.slice('wing-'.length) as WingKey : null

export const curatorLine = (hallId: MuseumHallId) => {
  const key = wingKey(hallId)
  return key ? WING_CURATOR_LINES[key] ?? CURATOR_LINES.wing : CURATOR_LINES[hallId as ThemedHallId]
}

/**
 * 기증 한마디: 낱말이 새로 「기억」이 되어 박물관에 들어올 때 관장 부엉이가 낱말 다음에 덧붙이는 영어 한 줄.
 * 그 낱말이 놓일 전시실(주제 전시실 → 분류 표본실 → 여러 낱말관)로 정한다. ko 는 화면 도움말.
 */
const DONATION_EN: Readonly<Record<ThemedHallId | WingHallId, string>> = {
  animal: 'A new animal for our museum!',
  food: 'Yummy! New food for our museum!',
  color: 'A new color for our museum!',
  action: 'A new move for our museum!',
  feeling: 'A new feeling for our museum!',
  family: 'A new family word for our museum!',
  body: 'A new body word for our museum!',
  number: 'A new number for our museum!',
  sky: 'A new sky word for our museum!',
  thing: 'A new thing for our museum!',
  'wing-animal': 'Another animal for our museum!',
  'wing-food': 'More yummy food for our museum!',
  'wing-place': 'A new place for our museum!',
  'wing-action': 'Another action word for our museum!',
  'wing-feeling': 'Another feeling for our museum!',
  'wing-describe': 'A new describing word for our museum!',
  'wing-nature': 'Something new from nature!',
  'wing-body': 'Another body word for our museum!',
  'wing-people': 'A new person joins our museum!',
  'wing-clothes': 'Something new to wear!',
  'wing-transport': 'A new ride for our museum!',
  'wing-school': 'A new school word for our museum!',
  'wing-home': 'A new home thing for our museum!',
  'wing-toy': 'A new toy for our museum!',
  'wing-time': 'A new time word for our museum!',
  'wing-misc': 'A new word for our museum!',
}

const HALL_NAMES = new Map<string, string>([...MUSEUM_HALLS.map(hall => [hall.id, hall.name] as const), ...TOPIC_WINGS.map(wing => [wing.id, wing.name] as const), ['wing-misc', MISC_WING_NAME]])

export function donationLine(word: string): { en: string; ko: string; hall: MuseumHallId } {
  const hall = hallOfWord(word) ?? 'wing-misc'
  return { en: DONATION_EN[hall] ?? DONATION_EN['wing-misc'], ko: `${HALL_NAMES.get(hall) ?? MISC_WING_NAME}에 새 진열품이 왔어요`, hall }
}

/** 기증 의식에 한 번에 보이는 낱말 수(나머지는 「외 n개」) */
export const DONATION_BATCH = 3

/** 기증 묶음: 앞 max 개만 보이고 나머지는 수로만 알린다 */
export function donationBatch(words: readonly string[], max = DONATION_BATCH): { shown: string[]; more: number } {
  const shown = words.slice(0, Math.max(1, max))
  return { shown, more: Math.max(0, words.length - shown.length) }
}

/**
 * 관장 부엉이가 기증 때 하는 말(en-US 한 번에 — speakEnglish 는 앞 소리를 끊으므로 한 문장으로 묶는다).
 * 한 낱말이면 「낱말! 한마디」, 여럿이면 보이는 낱말을 부르고 전체 수를 말한다.
 */
export function donationSpeech(words: readonly string[]): { en: string; ko: string } | null {
  if (!words.length) return null
  if (words.length === 1) {
    const line = donationLine(words[0])
    return { en: `${words[0]}! ${line.en}`, ko: line.ko }
  }
  const { shown, more } = donationBatch(words)
  return {
    en: `${shown.join(', ')}${more ? ', and more' : ''}! ${words.length} new words for our museum!`,
    ko: `새 낱말 ${words.length}개가 박물관에 왔어요`,
  }
}

/** 기증 의식을 본 낱말 기록(기기별 · 아이별). 값은 낱말 목록 — parseSeen 으로 읽는다. */
export const museumDonatedKey = (childId: string) => `everyen-play-museum-donated:${childId}`

/** 박물관에 진열된(채워진) 낱말, 전시실 차례 · 중복 없음 */
export function museumWords(museum: Museum): string[] {
  return [...new Set(museum.halls.flatMap(hall => hall.slots.filter(slot => slot.filled && slot.word).map(slot => slot.word)))]
}

/**
 * 기증 기록이 아직 없는 기기(이 기능 이전)의 출발점: 예전 「본 칸」 기록이 가리키는 낱말은 이미 본 것으로 친다.
 * 그래야 업데이트 뒤 처음 열 때 기억 낱말 전부가 한꺼번에 의식으로 쏟아지지 않는다.
 */
export function donatedFromSeenSlots(museum: Museum, seenSlots: readonly string[]): string[] {
  const had = new Set(seenSlots)
  return [...new Set(museum.halls.flatMap(hall => hall.slots.filter(slot => slot.filled && slot.word && had.has(slot.id)).map(slot => slot.word)))]
}

/**
 * 새로 「기억」이 되어 처음 들어온 낱말(이 기기에서 아직 의식을 보지 않은 것). 문턱 방식은 실제 낱말을 모르므로 없다.
 * 빛이 바랜 전시물은 「새 기증」으로 축하하지 않는다 — 다시 기억이 되면 그때 의식을 연다.
 */
export function newlyDonated(museum: Museum, donated: readonly string[]): string[] {
  if (museum.mode !== 'words') return []
  const had = new Set(donated)
  const faded = new Set(museum.halls.flatMap(hall => hall.slots.filter(slot => slot.dim).map(slot => slot.word)))
  return museumWords(museum).filter(word => !had.has(word) && !faded.has(word))
}

/**
 * 오늘 다시 반짝인 전시물 기록(기기 표시만). 키가 `everyen-play-` 로 시작하지 않아 허브 동기화에 실리지 않는다.
 * 값은 { day, words } — day 가 오늘이 아니면 빈 목록(하루가 지나면 저절로 비워진다 · 크기 상한 = 오늘 되찾은 낱말 수).
 */
export const museumRevivedKey = (childId: string) => `everyen-local-museum-revived:${childId}`

export function parseRevived(raw: string | null, today: number): string[] {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null
    if (!value || typeof value !== 'object' || Array.isArray(value)) return []
    const { day, words } = value as { day?: unknown; words?: unknown }
    return day === today && Array.isArray(words) ? [...new Set(cleanWords(words.filter((item): item is string => typeof item === 'string')))] : []
  } catch { return [] }
}

export function serializeRevived(today: number, words: readonly string[]): string {
  return JSON.stringify({ day: today, words: [...new Set(cleanWords(words))] })
}

/** 전시실이 진열하려는 낱말 목록(주제 전시실 · 분류 표본실). 여러 낱말관은 정해진 낱말이 없어 빈 목록. */
function hallCatalog(hallId: MuseumHallId): readonly string[] {
  return MUSEUM_HALLS.find(hall => hall.id === hallId)?.words ?? TOPIC_WINGS.find(wing => wing.id === hallId)?.words ?? []
}

/**
 * 빛이 바랜 전시물 다시 만나기: 그 낱말을 듣고 셋 중 고른다. 오답은 같은 전시실에 진열된 다른 낱말이 먼저,
 * 모자라면 그 전시실이 진열하려는 낱말에서. 결정적(시계·난수 없음). 오답 2개를 못 만들면 null. 성장·숙달에 산입하지 않는다.
 */
export function reviveQuestion(hall: Pick<MuseumHall, 'id' | 'slots'>, raw: string): TourQuestion | null {
  const word = raw.trim().toLowerCase()
  const shown = [...new Set(hall.slots.filter(slot => slot.filled && slot.word).map(slot => slot.word))]
  const at = Math.max(0, shown.indexOf(word))
  const rotate = (list: readonly string[]) => list.length ? [...list.slice(at % list.length), ...list.slice(0, at % list.length)] : []
  const mates = rotate(shown.filter(other => other !== word))
  const extra = rotate(hallCatalog(hall.id).filter(other => other !== word && !shown.includes(other)))
  const others = [...mates, ...extra].slice(0, 2)
  if (others.length < 2) return null
  const choices = [...others]
  choices.splice((at + word.length) % 3, 0, word)
  return { word, choices }
}

/** 오늘 다시 반짝인 낱말 목록에 하나 더한다(중복 없이) */
export const reviveWord = (revived: readonly string[], word: string): string[] => [...new Set([...revived, word.trim().toLowerCase()])]

// ── 전시물 예문: 그 낱말의 짧은 영어 한 문장(en-US 음성). 전시실(뜻 묶음)마다 문형을 정하고, 문형이 맞지 않는 낱말은 따로 쓴다.
// 문형을 확신할 수 없는 낱말(여러 낱말관의 분류 모를 낱말)은 예문을 만들지 않는다(틀린 영어를 들려주지 않는다).
const AN_EXCEPT = /^(uni|use|usu|ur|eu|one)/
const article = (word: string) => /^[aeiou]/.test(word) && !AN_EXCEPT.test(word) ? 'an' : 'a'
const SENTENCE_OVERRIDE: Readonly<Record<string, string>> = {
  egg: 'I like eggs.', up: 'Look up!', down: 'Look down!',
  breakfast: 'It is time for breakfast.', lunch: 'It is time for lunch.', dinner: 'It is time for dinner.',
  home: "Let's go home.", fun: 'This is fun!', love: 'I love you.',
  sunny: 'It is sunny today.', cloudy: 'It is cloudy today.', rainy: 'It is rainy today.', snowy: 'It is snowy today.', windy: 'It is windy today.', weather: 'How is the weather?', wind: 'The wind is cold.', parents: 'These are my parents.',
  english: 'I like English.', math: 'I like math.', science: 'I like science.', art: 'I like art.', music: 'I like music.',
  homework: 'I do my homework.', class: 'I like my class.', lesson: 'The lesson is fun.', story: 'Read the story.', test: 'I have a test.',
  baseball: 'I play baseball.', basketball: 'I play basketball.', soccer: 'I play soccer.', tennis: 'I play tennis.',
  game: "Let's play a game.", party: "Let's have a party.", song: "Let's sing a song.", sport: 'I like sports.', team: 'We are a team.',
  afternoon: 'Good afternoon!', autumn: 'I like autumn.', birthday: 'Happy birthday!', day: 'Have a nice day!', evening: 'Good evening!',
  holiday: 'Today is a holiday.', hour: 'I play for an hour.', minute: 'Wait a minute.', month: 'See you next month!', morning: 'Good morning!',
  night: 'Good night!', noon: 'It is noon.', season: 'What season is it?', spring: 'I like spring.', summer: 'I like summer.',
  time: 'What time is it?', today: 'I am happy today.', tomorrow: 'See you tomorrow!', week: 'See you next week!', weekend: 'I like the weekend.',
  winter: 'I like winter.', year: 'Happy New Year!', yesterday: 'I played yesterday.',
  monday: 'Today is Monday.', tuesday: 'Today is Tuesday.', wednesday: 'Today is Wednesday.', thursday: 'Today is Thursday.',
  friday: 'Today is Friday.', saturday: 'Today is Saturday.', sunday: 'Today is Sunday.',
  one: 'I see one star.', hundred: 'I see a hundred stars.',
}
/** 사람 표본실 중 「내 ~」로 말하는 낱말 */
const KIN = new Set(['aunt', 'cousin', 'daughter', 'father', 'friend', 'grandfather', 'grandma', 'grandmother', 'grandpa', 'mother', 'parent', 'son', 'uncle'])
const SENTENCE_FRAME: Readonly<Partial<Record<MuseumHallId, (word: string) => string>>> = {
  animal: word => `I see ${article(word)} ${word}.`,
  food: word => `I like ${word}.`,
  color: word => `It is ${word}.`,
  action: word => `I can ${word}.`,
  feeling: word => `I am ${word}.`,
  family: word => `This is my ${word}.`,
  body: word => `This is my ${word}.`,
  number: word => `I see ${word} stars.`,
  sky: word => `Look at the ${word}.`,
  thing: word => `Look at the ${word}.`,
  'wing-animal': word => `I see ${article(word)} ${word}.`,
  'wing-food': word => `Look at the ${word}.`,
  'wing-place': word => `Let's go to the ${word}.`,
  'wing-action': word => `I can ${word}.`,
  'wing-feeling': word => `I am ${word}.`,
  'wing-describe': word => `It is ${word}.`,
  'wing-nature': word => `Look at the ${word}.`,
  'wing-body': word => `Look at my ${word}.`,
  'wing-people': word => KIN.has(word) ? `This is my ${word}.` : `Look at the ${word}.`,
  'wing-clothes': word => `Look at my ${word}.`,
  'wing-transport': word => `I see ${article(word)} ${word}.`,
  'wing-school': word => `Look at the ${word}.`,
  'wing-home': word => `Look at the ${word}.`,
  'wing-toy': word => `Look at the ${word}.`,
}

/** 전시물 예문 한 문장(정해진 문형 · 결정적). 문형을 모르는 낱말은 null. */
export function museumSentence(raw: string): string | null {
  const word = raw.trim().toLowerCase()
  if (!WORD_SHAPE.test(word)) return null
  const fixed = SENTENCE_OVERRIDE[word]
  if (fixed) return fixed
  if (SPECIMEN_COLORS[word]) return `It is ${word}.`
  if (SPECIMEN_NUMBERS[word] !== undefined) return `I see ${word} stars.`
  const hall = hallOfWord(word)
  const frame = hall ? SENTENCE_FRAME[hall] : undefined
  return frame ? frame(word) : null
}

/**
 * 기증 순간 「문장 속 낱말 찾기」: 예문(museumSentence)을 낱말 조각으로 나누고 그 낱말 자리(answer)를 정한다.
 * 복수형(egg → eggs)도 그 낱말로 친다. 낱말이 문장에 정확히 한 번 나오지 않거나 조각이 3개보다 적으면 null(헷갈리는 문제를 만들지 않는다).
 * 연습이다 — 성장·숙달에 넣지 않는다. 결정적.
 */
export interface SentenceCheck { word: string; sentence: string; tokens: string[]; answer: number }
const bareToken = (token: string) => token.toLowerCase().replace(/[^a-z']/g, '')
export function sentenceCheck(raw: string): SentenceCheck | null {
  const word = raw.trim().toLowerCase()
  const sentence = museumSentence(word)
  if (!sentence) return null
  const tokens = sentence.split(' ').filter(Boolean)
  const hits = tokens.flatMap((token, index) => {
    const bare = bareToken(token)
    return bare === word || bare === `${word}s` || bare === `${word}es` ? [index] : []
  })
  if (hits.length !== 1 || tokens.length < 3) return null
  return { word, sentence, tokens, answer: hits[0] }
}

/** 기증 묶음에서 문장 찾기를 할 첫 낱말(보이는 낱말 차례 · 문장을 만들 수 있는 것만) */
export function donationCheck(words: readonly string[]): SentenceCheck | null {
  for (const word of donationBatch(words).shown) {
    const check = sentenceCheck(word)
    if (check) return check
  }
  return null
}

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
export function hallNeighbors(open: readonly Pick<MuseumHall, 'id' | 'name' | 'en'>[], id: MuseumHallId): { prev: Pick<MuseumHall, 'id' | 'name' | 'en'> | null; next: Pick<MuseumHall, 'id' | 'name' | 'en'> | null } {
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

// ── 가까운 목표 · 걷는 관람 · 직접 기증(화면이 쓰는 결정적 판정) ─────────────────────────

/**
 * 머리줄 「가까운 목표」: 열린 전시실 중 완성까지 남은 일(빈 칸 + 기다리는 기증 카드)이 가장 적은 전시실(같으면 지금 전시실 → 전시실 차례).
 * 빈 칸은 없고 기증 카드만 기다리면 donate(카드를 놓으면 완성), 빈 칸이 있으면 fill(left = 빈 칸 수).
 * 열린 전시실이 모두 완성이면 다음 잠긴 전시실의 문 열기까지 낱말 수. 둘 다 없으면 null(없는 목표를 지어내지 않는다).
 * current: 그 목표가 지금 보고 있는 전시실인지(아니면 화면이 「가 보기」를 단다). waiting: hallAwaiting 과 같다.
 */
export type MuseumGoal =
  | { kind: 'fill'; hall: MuseumHall; left: number; current: boolean }
  | { kind: 'donate'; hall: MuseumHall; cards: number; current: boolean }
  | { kind: 'locked'; hall: MuseumHall; need: number; current: false }

export function museumGoal(museum: Museum, currentId: MuseumHallId, waiting: readonly string[] = []): MuseumGoal | null {
  const left = (hall: MuseumHall) => hall.complete ? 0 : hall.slots.length - hall.filled
  const rest = (hall: MuseumHall) => left(hall) + hallAwaiting(hall, waiting)
  const pending = openHalls(museum).filter(hall => rest(hall) > 0)
  if (pending.length) {
    const best = pending.reduce((a, b) => rest(b) < rest(a) || (rest(b) === rest(a) && b.id === currentId && a.id !== currentId) ? b : a)
    const current = best.id === currentId
    return left(best) === 0
      ? { kind: 'donate', hall: best, cards: hallAwaiting(best, waiting), current }
      : { kind: 'fill', hall: best, left: left(best), current }
  }
  const preview = museumPreview(museum)
  return preview?.kind === 'locked' ? { kind: 'locked', hall: preview.hall, need: preview.need, current: false } : null
}

/**
 * 가까운 목표 한 줄. 수 방식은 어떤 낱말인지 모르므로 「완성」을 말하지 않고 빈 받침대 수로만 알린다(hallClaimable 과 같은 원칙).
 */
export function goalLine(goal: MuseumGoal, counted: boolean): string {
  if (goal.kind === 'locked') return `${goal.need} more ${goal.need === 1 ? 'word' : 'words'} to open ${goal.hall.en}`
  if (goal.kind === 'donate') return `Place ${goal.cards} ${goal.cards === 1 ? 'card' : 'cards'} to finish ${goal.hall.en}!`
  return counted ? `${goal.hall.en}: ${goal.left} empty ${goal.left === 1 ? 'stand' : 'stands'}` : `${goal.hall.en}: ${goal.left} more to finish`
}

/** 걷는 관람 끌기 문턱(px): 이보다 짧게 끌면 제자리로 돌아온다 */
export const SWIPE_MIN = 56

/**
 * 전시실 좌우 끌기 판정: 가로로 SWIPE_MIN 이상, 세로보다 1.5배 넘게 끌었을 때만 이동한다(세로 스크롤과 헷갈리지 않게).
 * 왼쪽으로 끌면 다음 전시실(1), 오른쪽으로 끌면 앞 전시실(-1), 아니면 0.
 */
export function swipeStep(dx: number, dy: number, min = SWIPE_MIN): 1 | -1 | 0 {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0
  if (Math.abs(dx) < min || Math.abs(dx) <= Math.abs(dy) * 1.5) return 0
  return dx < 0 ? 1 : -1
}

/** 전시실을 옮길 때 걷는 방향: 열린 전시실 차례에서 뒤로 가면 next, 앞으로 가면 prev, 같거나 모르면 null */
export function walkDirection(open: readonly Pick<MuseumHall, 'id'>[], from: MuseumHallId, to: MuseumHallId): 'next' | 'prev' | null {
  const a = open.findIndex(hall => hall.id === from)
  const b = open.findIndex(hall => hall.id === to)
  if (a < 0 || b < 0 || a === b) return null
  return b > a ? 'next' : 'prev'
}

export interface DropRect { left: number; top: number; right: number; bottom: number }

/**
 * 끌어 놓기 판정: 손가락(포인터) 자리가 든 받침대 차례. pad 만큼 둘레를 넓혀 잡는다(아이 손가락).
 * 크기가 0인 상자(아직 그려지지 않은 받침대)와 비어 있지 않은 받침대(rect null)는 건너뛴다. 없으면 null.
 */
export function dropTarget(x: number, y: number, rects: readonly (DropRect | null)[], pad = 12): number | null {
  for (const [index, rect] of rects.entries()) {
    if (!rect || (rect.right - rect.left <= 0 && rect.bottom - rect.top <= 0)) continue
    if (x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad) return index
  }
  return null
}

/**
 * 직접 기증: 아이가 받침대에 놓은 낱말(placed)을 더해 이번에 기증 기록에 쓸 낱말. 보이는 카드(앞 3개)를 모두 놓으면
 * 「외 n개」 낱말도 관장 부엉이가 함께 놓아 준다(그때 묶음 전체). 아직 남았으면 방금 놓은 낱말만.
 */
export function donationPlaced(gifts: readonly string[], placed: readonly string[], word: string): { placed: string[]; record: string[]; done: boolean } {
  const next = [...new Set([...placed, word])].filter(item => gifts.includes(item))
  const done = donationBatch(gifts).shown.every(item => next.includes(item))
  return done ? { placed: [...gifts], record: [...gifts], done } : { placed: next, record: gifts.includes(word) ? [word] : [], done }
}
