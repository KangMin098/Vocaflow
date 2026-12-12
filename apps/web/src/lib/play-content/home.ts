// apps/web/src/lib/play-content/home.ts
// 동료의 집 만들기 — 금화로 가구를 사서 방 격자(4×3)에 놓는다. 방은 학습 이정표로 넓어진다.
// 가구는 한 번 사면 계속 내 것(되팔기·잃기 없음). 놓기·치우기는 자유. 성장에 산입하지 않는다.
// 집에 놓는 꾸미기 아이템(decorations.ts place 'home')도 가구 옆에 같은 격자로 놓는다 — 가진 목록은 인자(extra)로 받는다.

import { DECORATIONS, type DecorationId } from './decorations'
import type { PlayGrowth } from './growth'

export type FurnitureId = 'cloud-bed' | 'bookshelf' | 'heart-chair' | 'study-desk' | 'sun-rug' | 'monstera' | 'star-lamp-tall' | 'toy-chest' | 'aquarium' | 'moon-window' | 'mini-piano' | 'word-globe'
export type RoomId = 'room' | 'attic' | 'greenhouse'

export interface Furniture { id: FurnitureId; name: string; price: number; tier: 1 | 2 | 3 }

export const FURNITURE: readonly Furniture[] = [
  { id: 'cloud-bed', name: '구름 침대', price: 40, tier: 1 },
  { id: 'bookshelf', name: '알록달록 책장', price: 40, tier: 1 },
  { id: 'heart-chair', name: '하트 안락의자', price: 35, tier: 1 },
  { id: 'study-desk', name: '공부 책상', price: 45, tier: 1 },
  { id: 'sun-rug', name: '해님 러그', price: 25, tier: 1 },
  { id: 'monstera', name: '몬스테라 화분', price: 30, tier: 1 },
  { id: 'star-lamp-tall', name: '별 스탠드', price: 60, tier: 2 },
  { id: 'toy-chest', name: '무지개 장난감 상자', price: 60, tier: 2 },
  { id: 'aquarium', name: '반짝 수족관', price: 120, tier: 3 },
  { id: 'moon-window', name: '달빛 창문', price: 100, tier: 3 },
  { id: 'mini-piano', name: '꼬마 피아노', price: 140, tier: 3 },
  { id: 'word-globe', name: '낱말 지구본', price: 180, tier: 3 },
]

export interface Room { id: RoomId; name: string; /** 열리는 조건(누적·줄지 않음) */ open: (growth: PlayGrowth) => boolean; need: string }

export const ROOMS: readonly Room[] = [
  { id: 'room', name: '내 방', open: () => true, need: '' },
  { id: 'attic', name: '다락 별장', open: growth => (growth.playDays ?? 0) >= 14, need: '논 날 14일' },
  { id: 'greenhouse', name: '유리 온실', open: growth => growth.words.known >= 50, need: '기억한 낱말 50개' },
]

export const GRID = { cols: 4, rows: 3 } as const
export const CELLS = GRID.cols * GRID.rows

/** 집에 놓을 수 있는 꾸미기 아이템 */
export const HOME_DECOR_IDS: readonly DecorationId[] = DECORATIONS.filter(item => item.place === 'home').map(item => item.id)
/** 방 격자에 놓이는 것: 가구 또는 집 꾸미기 아이템 */
export type HomeItemId = FurnitureId | DecorationId

export function isFurniture(id: string): id is FurnitureId {
  return FURNITURE.some(item => item.id === id)
}
export function isHomeDecor(id: string): id is DecorationId {
  return (HOME_DECOR_IDS as readonly string[]).includes(id)
}
/** 격자 표시용 이름·원화·등급 */
export function homeItemName(id: HomeItemId): string {
  return isFurniture(id) ? FURNITURE.find(item => item.id === id)!.name : DECORATIONS.find(item => item.id === id)?.name ?? ''
}
export function homeItemArt(id: HomeItemId): string {
  return isFurniture(id) ? `/kids/home-${id}.webp` : `/kids/decor-${id}.webp`
}
function homeItemTier(id: HomeItemId): number {
  return isFurniture(id) ? FURNITURE.find(item => item.id === id)!.tier : DECORATIONS.find(item => item.id === id)?.tier ?? 0
}

/** 칸마다 놓인 모양: 좌우 뒤집기 + 90° 돌리기(0~3) */
export interface CellPose { flip: boolean; turn: 0 | 1 | 2 | 3 }
export const PLAIN_POSE: CellPose = { flip: false, turn: 0 }

export interface HomeState {
  owned: FurnitureId[]
  placed: Partial<Record<RoomId, (HomeItemId | null)[]>>
  /** 칸별 모양(없으면 기본) — 옛 저장값에는 없다 */
  pose?: Partial<Record<RoomId, (CellPose | null)[]>>
  /** 동료가 마지막으로 놀러 온 날 번호 */
  visitDay?: number
}

export const EMPTY_HOME: HomeState = { owned: [], placed: {} }

export function homeSpent(home: HomeState): number {
  return home.owned.reduce((sum, id) => sum + (FURNITURE.find(item => item.id === id)?.price ?? 0), 0)
}

export function buyFurniture(home: HomeState, id: FurnitureId): HomeState {
  return home.owned.includes(id) ? home : { ...home, owned: [...home.owned, id] }
}

/** 방 격자(빈칸 null) — 저장값이 짧거나 길어도 12칸으로 맞춘다 */
export function roomCells(home: HomeState, room: RoomId): (HomeItemId | null)[] {
  const cells = home.placed[room] ?? []
  return Array.from({ length: CELLS }, (_, index) => cells[index] ?? null)
}

/** 가진 것인지: 산 가구, 또는 extra(열린 집 꾸미기 아이템)에 든 집 아이템 */
function canPlace(home: HomeState, id: HomeItemId, extra: readonly DecorationId[]): boolean {
  return isFurniture(id) ? home.owned.includes(id) : isHomeDecor(id) && extra.includes(id)
}

/** 놓기: 가진 가구·집 꾸미기를 칸에 놓는다. 이미 다른 칸(어느 방이든)에 있으면 옮긴다. 칸에 있던 것은 가방으로 돌아간다.
 *  extra: 지금 가진(열린) 집 꾸미기 아이템 — 정원·착용 아이템은 놓지 못한다. */
export function place(home: HomeState, room: RoomId, cell: number, id: HomeItemId, extra: readonly DecorationId[] = []): HomeState {
  if (!canPlace(home, id, extra) || cell < 0 || cell >= CELLS) return home
  const placed: HomeState['placed'] = {}
  for (const roomItem of ROOMS) placed[roomItem.id] = roomCells(home, roomItem.id).map(item => (item === id ? null : item))
  placed[room]![cell] = id
  return withPose({ ...home, placed }, room, cell, null)
}

/** 치우기: 칸을 비운다(가구는 가방으로) */
export function pickUp(home: HomeState, room: RoomId, cell: number): HomeState {
  const cells = roomCells(home, room)
  cells[cell] = null
  return withPose({ ...home, placed: { ...home.placed, [room]: cells } }, room, cell, null)
}

export function cellPose(home: HomeState, room: RoomId, cell: number): CellPose {
  return home.pose?.[room]?.[cell] ?? PLAIN_POSE
}

function withPose(home: HomeState, room: RoomId, cell: number, pose: CellPose | null): HomeState {
  const current = home.pose?.[room]
  if (!pose && !current?.[cell]) return home
  const list = Array.from({ length: CELLS }, (_, index) => current?.[index] ?? null)
  list[cell] = pose && (pose.flip || pose.turn) ? pose : null
  return { ...home, pose: { ...home.pose, [room]: list } }
}

/** 좌우 뒤집기 — 빈칸이면 그대로 */
export function flipItem(home: HomeState, room: RoomId, cell: number): HomeState {
  if (!roomCells(home, room)[cell]) return home
  const pose = cellPose(home, room, cell)
  return withPose(home, room, cell, { ...pose, flip: !pose.flip })
}

/** 90° 돌리기 — 빈칸이면 그대로 */
export function turnItem(home: HomeState, room: RoomId, cell: number): HomeState {
  if (!roomCells(home, room)[cell]) return home
  const pose = cellPose(home, room, cell)
  return withPose(home, room, cell, { ...pose, turn: ((pose.turn + 1) % 4) as CellPose['turn'] })
}

/** 그리기용 CSS transform */
export function poseTransform(pose: CellPose): string {
  return `rotate(${pose.turn * 90}deg) scaleX(${pose.flip ? -1 : 1})`
}

export interface FurnitureSet { id: 'study' | 'sleep' | 'music'; name: string; items: readonly HomeItemId[]; bonus: number }

/** 가구 세트 — 한 방에 모두 놓으면 세트 완성(아늑함 보너스) */
export const FURNITURE_SETS: readonly FurnitureSet[] = [
  { id: 'study', name: '공부 세트', items: ['study-desk', 'bookshelf', 'star-lamp-tall'], bonus: 3 },
  { id: 'sleep', name: '꿈나라 세트', items: ['cloud-bed', 'moon-window', 'ribbon-cushion'], bonus: 3 },
  { id: 'music', name: '음악 세트', items: ['mini-piano', 'note-mobile', 'heart-chair'], bonus: 3 },
]

export interface SetProgress { set: FurnitureSet; have: number; done: boolean; room: RoomId | null }

/** 세트 진행: 한 방에서 가장 많이 모인 수. 완성된 방이 있으면 그 방 */
export function setProgress(home: HomeState): SetProgress[] {
  return FURNITURE_SETS.map(set => {
    let best = 0
    let bestRoom: RoomId | null = null
    for (const room of ROOMS) {
      const cells = roomCells(home, room.id)
      const have = set.items.filter(id => cells.includes(id)).length
      if (have > best) { best = have; bestRoom = room.id }
    }
    return { set, have: best, done: best === set.items.length, room: bestRoom }
  })
}

/** 아늑함 합계: 등급 합 + 완성 세트 보너스 */
export function cozinessTotal(home: HomeState): number {
  return coziness(home) + setProgress(home).filter(item => item.done).reduce((sum, item) => sum + item.set.bonus, 0)
}

/** 아늑함 단계 1~5 — 다음 단계까지의 비율(0~1)도 준다 */
export const COZY_STEPS = [0, 4, 10, 18, 28] as const
export function cozyRank(total: number): { rank: 1 | 2 | 3 | 4 | 5; ratio: number } {
  let rank = 1
  for (let index = 0; index < COZY_STEPS.length; index++) if (total >= COZY_STEPS[index]) rank = index + 1
  const from = COZY_STEPS[rank - 1]
  const to = COZY_STEPS[rank] ?? from
  return { rank: rank as 1 | 2 | 3 | 4 | 5, ratio: to > from ? Math.min(1, (total - from) / (to - from)) : 1 }
}

const ITEM_COMMENTS: Partial<Record<HomeItemId, string>> = {
  'bookshelf': '책장이 있어서 책 읽고 싶어!',
  'cloud-bed': '구름 침대 포근해 보여!',
  'study-desk': '책상에서 낱말 공부하자!',
  'aquarium': '물고기가 반짝반짝 헤엄쳐!',
  'mini-piano': '피아노로 노래 불러 볼까?',
  'word-globe': '지구본 돌리면서 나라 이름 말해 보자!',
  'monstera': '초록 잎이 싱그러워!',
  'moon-window': '창문으로 달이 보여!',
  'toy-chest': '장난감 상자 열어 보고 싶어!',
  'heart-chair': '하트 의자에 앉아 볼래!',
  'sun-rug': '러그 위에서 뒹굴고 싶어!',
  'star-lamp-tall': '별 스탠드가 반짝여!',
}

/** 동료 방문 한마디 — 방 상태로만 정한다(같은 방이면 늘 같은 말). 점수를 매기지 않는다 */
export function visitComment(home: HomeState, room: RoomId): string {
  const done = setProgress(home).find(item => item.done && item.room === room)
  if (done) return `${done.set.name}가 다 모였네, 정말 멋져!`
  const items = roomCells(home, room).filter((id): id is HomeItemId => !!id)
  if (items.length === 0) return '뭐부터 놓을까?'
  const withLine = items.filter(id => ITEM_COMMENTS[id])
  if (withLine.length === 0) return `${homeItemName(items[0])} 예쁘다!`
  const seed = items.reduce((sum, id, index) => sum + id.length * (index + 1), 0)
  return ITEM_COMMENTS[withLine[seed % withLine.length]]!
}

/** 오늘(day) 처음이면 방문 */
export function shouldVisit(home: HomeState, day: number): boolean {
  return home.visitDay !== day
}
export function markVisit(home: HomeState, day: number): HomeState {
  return { ...home, visitDay: day }
}

/** 가방: 가졌지만 어디에도 놓지 않은 가구(+ extra 의 집 꾸미기 아이템) */
export function bag(home: HomeState, extra: readonly DecorationId[] = []): HomeItemId[] {
  const used = new Set(ROOMS.flatMap(room => roomCells(home, room.id)).filter(Boolean))
  return [...home.owned, ...extra.filter(isHomeDecor)].filter((id, index, list) => !used.has(id) && list.indexOf(id) === index)
}

/** 아늑함 점수: 놓인 가구·꾸미기 등급 합 — 방 꾸미기 진척 표시용(성장 아님) */
export function coziness(home: HomeState): number {
  return ROOMS.flatMap(room => roomCells(home, room.id)).reduce((sum, id) => sum + (id ? homeItemTier(id) : 0), 0)
}

export function cleanHome(saved: unknown): HomeState {
  if (!saved || typeof saved !== 'object') return EMPTY_HOME
  const ids = new Set<string>(FURNITURE.map(item => item.id))
  const raw = saved as { owned?: unknown; placed?: unknown; pose?: unknown; visitDay?: unknown }
  const owned = Array.isArray(raw.owned) ? [...new Set(raw.owned.filter((id): id is FurnitureId => typeof id === 'string' && ids.has(id)))] : []
  const placed: HomeState['placed'] = {}
  const rawPlaced = (raw.placed && typeof raw.placed === 'object' ? raw.placed : {}) as Record<string, unknown>
  const seen = new Set<string>()
  for (const room of ROOMS) {
    const cells = Array.isArray(rawPlaced[room.id]) ? rawPlaced[room.id] as unknown[] : []
    placed[room.id] = Array.from({ length: CELLS }, (_, index) => {
      const id = cells[index]
      if (typeof id !== 'string' || seen.has(id)) return null
      // 꾸미기 아이템은 잃지 않으므로(해금은 누적) 집 아이템이면 남긴다
      if (!owned.includes(id as FurnitureId) && !isHomeDecor(id)) return null
      seen.add(id)
      return id as HomeItemId
    })
  }
  const pose: HomeState['pose'] = {}
  const rawPose = (raw.pose && typeof raw.pose === 'object' ? raw.pose : {}) as Record<string, unknown>
  let anyPose = false
  for (const room of ROOMS) {
    const list = Array.isArray(rawPose[room.id]) ? rawPose[room.id] as unknown[] : []
    const cleaned = Array.from({ length: CELLS }, (_, index): CellPose | null => {
      const value = list[index] as { flip?: unknown; turn?: unknown } | null | undefined
      if (!placed[room.id]![index] || !value || typeof value !== 'object') return null
      const turn = typeof value.turn === 'number' && [0, 1, 2, 3].includes(value.turn) ? value.turn as CellPose['turn'] : 0
      const flip = value.flip === true
      return flip || turn ? { flip, turn } : null
    })
    if (cleaned.some(Boolean)) { pose[room.id] = cleaned; anyPose = true }
  }
  const visitDay = typeof raw.visitDay === 'number' && Number.isFinite(raw.visitDay) ? raw.visitDay : undefined
  return { owned, placed, ...(anyPose ? { pose } : {}), ...(visitDay !== undefined ? { visitDay } : {}) }
}

/** 방 테마 — 그 방에서 완성한 세트(첫째)의 벽지·불빛. 없으면 null(기본 벽지) */
export function roomTheme(home: HomeState, room: RoomId): FurnitureSet['id'] | null {
  return setProgress(home).find(item => item.done && item.room === room)?.set.id ?? null
}

export type CompanionAction = 'sleep' | 'sit' | 'listen'
export interface CompanionSpot { cell: number; col: number; row: number; action: CompanionAction; caption: string }

const FURNITURE_ACTIONS: Partial<Record<HomeItemId, { action: CompanionAction; caption: string }>> = {
  'cloud-bed': { action: 'sleep', caption: '쿨쿨, 포근해' },
  'heart-chair': { action: 'sit', caption: '푹신하다!' },
  'mini-piano': { action: 'listen', caption: '랄라, 피아노 소리' },
}

/** 동료가 찾아가 노는 가구 자리(침대에서 자기·의자에 앉기·피아노 듣기) — 칸 순서대로 */
export function companionSpots(home: HomeState, room: RoomId): CompanionSpot[] {
  return roomCells(home, room).flatMap((id, cell) => {
    const act = id ? FURNITURE_ACTIONS[id] : undefined
    return act ? [{ cell, col: cell % GRID.cols, row: Math.floor(cell / GRID.cols), ...act }] : []
  })
}
