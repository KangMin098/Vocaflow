// apps/web/src/lib/play-content/home.ts
// 동료의 집 만들기 — 금화로 가구를 사서 방에 놓는다. 방은 벽 줄(창문·등·모빌 같은 벽걸이 4칸)과 바닥 두 줄(뒤 4칸·앞 4칸)로 나뉜다.
// 가구마다 놓이는 면(wall/floor)이 정해져 있어 맞지 않는 면에는 놓지 못한다. 방은 학습 이정표로 넓어진다.
// 가구는 한 번 사면 계속 내 것(되팔기·잃기 없음). 놓기·치우기는 자유. 성장에 산입하지 않는다.
// 집에 놓는 꾸미기 아이템(decorations.ts place 'home')도 가구 옆에 같은 칸으로 놓는다 — 가진 목록은 인자(extra)로 받는다.
// 색 바꾼 가구(base + hue)는 같은 원화를 색만 돌려 그린다 — 세트·동료 놀이·한마디는 원래 가구(base)와 같이 친다.
// 영어 이름(en)은 가구를 누를 때 들려주고 철자를 잠깐 보여 준다(PlayHome).

import { DECORATIONS, type DecorationId } from './decorations'
import type { PlayGrowth } from './growth'

export type BaseFurnitureId = 'cloud-bed' | 'bookshelf' | 'heart-chair' | 'study-desk' | 'sun-rug' | 'monstera' | 'star-lamp-tall' | 'toy-chest' | 'aquarium' | 'moon-window' | 'mini-piano' | 'word-globe'
export type VariantFurnitureId = 'cloud-bed-pink' | 'heart-chair-green' | 'heart-chair-blue' | 'study-desk-blue' | 'bookshelf-green' | 'sun-rug-pink' | 'sun-rug-orange' | 'monstera-orange'
  | 'star-lamp-tall-blue' | 'moon-window-green' | 'moon-window-blue' | 'moon-window-pink' | 'mini-piano-blue'
export type FurnitureId = BaseFurnitureId | VariantFurnitureId
export type RoomId = 'room' | 'attic' | 'greenhouse' | 'seaside'

/** 놓이는 면 — wall 은 벽 줄, floor 는 바닥 두 줄 */
export type Surface = 'wall' | 'floor'
export const SURFACE_LABEL: Record<Surface, string> = { wall: '벽', floor: '바닥' }

/** en: 영어 이름(누르면 들려준다) · surface: 놓이는 면 · base/hue: 같은 원화를 색만 돌린 가구(hue-rotate 각도) */
export interface Furniture { id: FurnitureId; name: string; en: string; price: number; tier: 1 | 2 | 3; surface: Surface; base?: BaseFurnitureId; hue?: number }

export const FURNITURE: readonly Furniture[] = [
  { id: 'cloud-bed', name: '구름 침대', en: 'bed', price: 40, tier: 1, surface: 'floor' },
  { id: 'bookshelf', name: '알록달록 책장', en: 'bookshelf', price: 40, tier: 1, surface: 'floor' },
  { id: 'heart-chair', name: '하트 안락의자', en: 'chair', price: 35, tier: 1, surface: 'floor' },
  { id: 'study-desk', name: '공부 책상', en: 'desk', price: 45, tier: 1, surface: 'floor' },
  { id: 'sun-rug', name: '해님 러그', en: 'rug', price: 25, tier: 1, surface: 'floor' },
  { id: 'monstera', name: '몬스테라 화분', en: 'plant', price: 30, tier: 1, surface: 'floor' },
  { id: 'star-lamp-tall', name: '별 스탠드', en: 'lamp', price: 60, tier: 2, surface: 'floor' },
  { id: 'toy-chest', name: '무지개 장난감 상자', en: 'toy box', price: 60, tier: 2, surface: 'floor' },
  { id: 'aquarium', name: '반짝 수족관', en: 'fish tank', price: 120, tier: 3, surface: 'floor' },
  { id: 'moon-window', name: '달빛 창문', en: 'window', price: 100, tier: 3, surface: 'wall' },
  { id: 'mini-piano', name: '꼬마 피아노', en: 'piano', price: 140, tier: 3, surface: 'floor' },
  { id: 'word-globe', name: '낱말 지구본', en: 'globe', price: 180, tier: 3, surface: 'floor' },
  // 색 바꾼 가구 — 원화는 base 그대로, 색 이름을 영어로 함께 익힌다
  { id: 'sun-rug-pink', name: '분홍 꽃 러그', en: 'pink rug', price: 30, tier: 1, surface: 'floor', base: 'sun-rug', hue: 120 },
  { id: 'sun-rug-orange', name: '노을 러그', en: 'orange rug', price: 30, tier: 1, surface: 'floor', base: 'sun-rug', hue: 180 },
  { id: 'monstera-orange', name: '단풍 화분', en: 'orange plant', price: 35, tier: 1, surface: 'floor', base: 'monstera', hue: 300 },
  { id: 'heart-chair-green', name: '초록 하트 안락의자', en: 'green chair', price: 40, tier: 1, surface: 'floor', base: 'heart-chair', hue: 180 },
  { id: 'heart-chair-blue', name: '파랑 하트 안락의자', en: 'blue chair', price: 40, tier: 1, surface: 'floor', base: 'heart-chair', hue: 240 },
  { id: 'cloud-bed-pink', name: '분홍 구름 침대', en: 'pink bed', price: 45, tier: 1, surface: 'floor', base: 'cloud-bed', hue: 300 },
  { id: 'bookshelf-green', name: '초록 책장', en: 'green bookshelf', price: 45, tier: 1, surface: 'floor', base: 'bookshelf', hue: 120 },
  { id: 'study-desk-blue', name: '파랑 공부 책상', en: 'blue desk', price: 50, tier: 1, surface: 'floor', base: 'study-desk', hue: 200 },
  { id: 'star-lamp-tall-blue', name: '하늘 별 스탠드', en: 'blue lamp', price: 65, tier: 2, surface: 'floor', base: 'star-lamp-tall', hue: 180 },
  { id: 'moon-window-green', name: '봄빛 창문', en: 'green window', price: 70, tier: 2, surface: 'wall', base: 'moon-window', hue: 60 },
  { id: 'moon-window-blue', name: '바다 창문', en: 'blue window', price: 70, tier: 2, surface: 'wall', base: 'moon-window', hue: 180 },
  { id: 'moon-window-pink', name: '분홍 창문', en: 'pink window', price: 70, tier: 2, surface: 'wall', base: 'moon-window', hue: 300 },
  { id: 'mini-piano-blue', name: '하늘 꼬마 피아노', en: 'blue piano', price: 145, tier: 3, surface: 'floor', base: 'mini-piano', hue: 210 },
]

export interface Room { id: RoomId; name: string; /** 열리는 조건(누적·줄지 않음) */ open: (growth: PlayGrowth) => boolean; need: string }

export const ROOMS: readonly Room[] = [
  { id: 'room', name: '내 방', open: () => true, need: '' },
  { id: 'attic', name: '다락 별장', open: growth => (growth.playDays ?? 0) >= 14, need: '논 날 14일' },
  { id: 'greenhouse', name: '유리 온실', open: growth => growth.words.known >= 50, need: '기억한 낱말 50개' },
  { id: 'seaside', name: '바닷가 오두막', open: growth => (growth.playDays ?? 0) >= 30, need: '논 날 30일' },
]

/** 방 칸: 4열 × 3줄 — 0줄은 벽, 1줄은 바닥 뒤쪽, 2줄은 바닥 앞쪽(칸 번호는 옛 4×3 격자와 같다) */
export const GRID = { cols: 4, rows: 3 } as const
export const CELLS = GRID.cols * GRID.rows
export const WALL_ROWS = 1
export const WALL_CELLS: readonly number[] = Array.from({ length: GRID.cols * WALL_ROWS }, (_, index) => index)
export const FLOOR_CELLS: readonly number[] = Array.from({ length: CELLS - WALL_CELLS.length }, (_, index) => WALL_CELLS.length + index)

export type FloorDepth = 'back' | 'front'
export function cellSurface(cell: number): Surface {
  return Math.floor(cell / GRID.cols) < WALL_ROWS ? 'wall' : 'floor'
}
/** 바닥 칸의 깊이(뒤쪽 줄은 작게·위쪽에 그린다). 벽 칸은 null */
export function cellDepth(cell: number): FloorDepth | null {
  const row = Math.floor(cell / GRID.cols)
  return row < WALL_ROWS ? null : row === WALL_ROWS ? 'back' : 'front'
}

/** 집에 놓을 수 있는 꾸미기 아이템 */
export const HOME_DECOR_IDS: readonly DecorationId[] = DECORATIONS.filter(item => item.place === 'home').map(item => item.id)
/** 방 칸에 놓이는 것: 가구 또는 집 꾸미기 아이템 */
export type HomeItemId = FurnitureId | DecorationId

/** 집 꾸미기 아이템의 면·영어 이름 — 목록에 없는 새 아이템은 바닥에 놓고 영어 소리는 내지 않는다 */
const HOME_DECOR_INFO: Partial<Record<DecorationId, { surface: Surface; en: string }>> = {
  'star-lamp': { surface: 'wall', en: 'lantern' },
  'moon-lantern': { surface: 'wall', en: 'lantern' },
  'note-mobile': { surface: 'wall', en: 'mobile' },
  'moon-bell': { surface: 'wall', en: 'bell' },
  'ribbon-cushion': { surface: 'floor', en: 'cushion' },
  'flower-pot': { surface: 'floor', en: 'flower pot' },
  'rainbow-mat': { surface: 'floor', en: 'mat' },
  'book-tower': { surface: 'floor', en: 'books' },
  'treasure': { surface: 'floor', en: 'treasure box' },
}

const BY_ID = new Map<string, Furniture>(FURNITURE.map(item => [item.id, item]))

export function isFurniture(id: string): id is FurnitureId {
  return BY_ID.has(id)
}
export function isHomeDecor(id: string): id is DecorationId {
  return (HOME_DECOR_IDS as readonly string[]).includes(id)
}
/** 색 바꾼 가구는 원래 가구로 — 세트·동료 놀이·한마디를 함께 친다 */
export function baseItem(id: HomeItemId): HomeItemId {
  return BY_ID.get(id)?.base ?? id
}
/** 칸 표시용 이름·원화·색 돌림·등급·면·영어 이름 */
export function homeItemName(id: HomeItemId): string {
  return BY_ID.get(id)?.name ?? DECORATIONS.find(item => item.id === id)?.name ?? ''
}
export function homeItemArt(id: HomeItemId): string {
  return isFurniture(id) ? `/kids/home-${baseItem(id)}.webp` : `/kids/decor-${id}.webp`
}
export function homeItemHue(id: HomeItemId): number {
  return BY_ID.get(id)?.hue ?? 0
}
function homeItemTier(id: HomeItemId): number {
  return BY_ID.get(id)?.tier ?? DECORATIONS.find(item => item.id === id)?.tier ?? 0
}
export function homeItemSurface(id: HomeItemId): Surface {
  return BY_ID.get(id)?.surface ?? HOME_DECOR_INFO[id as DecorationId]?.surface ?? 'floor'
}
export function homeItemEnglish(id: HomeItemId): string {
  return BY_ID.get(id)?.en ?? HOME_DECOR_INFO[id as DecorationId]?.en ?? ''
}
/** 이 칸에 놓을 수 있는 면인지 */
export function fitsCell(id: HomeItemId, cell: number): boolean {
  return cell >= 0 && cell < CELLS && homeItemSurface(id) === cellSurface(cell)
}

/** 칸마다 놓인 모양: 좌우 뒤집기(돌리기)만 — 옆모습 원화를 90° 돌리면 가구가 서 버려서 회전은 두지 않는다 */
export interface CellPose { flip: boolean }
export const PLAIN_POSE: CellPose = { flip: false }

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
  return home.owned.reduce((sum, id) => sum + (BY_ID.get(id)?.price ?? 0), 0)
}

export function buyFurniture(home: HomeState, id: FurnitureId): HomeState {
  return home.owned.includes(id) || !isFurniture(id) ? home : { ...home, owned: [...home.owned, id] }
}

/** 방 칸(빈칸 null) — 저장값이 짧거나 길어도 12칸으로 맞춘다 */
export function roomCells(home: HomeState, room: RoomId): (HomeItemId | null)[] {
  const cells = home.placed[room] ?? []
  return Array.from({ length: CELLS }, (_, index) => cells[index] ?? null)
}

/** 가진 것인지: 산 가구, 또는 extra(열린 집 꾸미기 아이템)에 든 집 아이템 */
function canPlace(home: HomeState, id: HomeItemId, extra: readonly DecorationId[]): boolean {
  return isFurniture(id) ? home.owned.includes(id) : isHomeDecor(id) && extra.includes(id)
}

/** 놓기: 가진 가구·집 꾸미기를 맞는 면의 칸에 놓는다. 이미 다른 칸(어느 방이든)에 있으면 옮긴다. 칸에 있던 것은 가방으로 돌아간다.
 *  extra: 지금 가진(열린) 집 꾸미기 아이템 — 정원·착용 아이템은 놓지 못한다. 벽걸이는 바닥에, 바닥 가구는 벽에 놓지 못한다. */
export function place(home: HomeState, room: RoomId, cell: number, id: HomeItemId, extra: readonly DecorationId[] = []): HomeState {
  if (!canPlace(home, id, extra) || !fitsCell(id, cell)) return home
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
  list[cell] = pose?.flip ? { flip: true } : null
  return { ...home, pose: { ...home.pose, [room]: list } }
}

/** 돌리기 = 좌우 뒤집기(옆모습 그대로 반대쪽을 본다) — 빈칸이면 그대로 */
export function flipItem(home: HomeState, room: RoomId, cell: number): HomeState {
  if (!roomCells(home, room)[cell]) return home
  return withPose(home, room, cell, { flip: !cellPose(home, room, cell).flip })
}

/** 그리기용 CSS transform */
export function poseTransform(pose: CellPose): string {
  return pose.flip ? 'scaleX(-1)' : 'none'
}

export interface FurnitureSet { id: 'study' | 'sleep' | 'music' | 'nature'; name: string; items: readonly HomeItemId[]; bonus: number }

/** 가구 세트 — 한 방에 모두 놓으면 세트 완성(아늑함 보너스). 색 바꾼 가구도 같은 가구로 친다 */
export const FURNITURE_SETS: readonly FurnitureSet[] = [
  { id: 'study', name: '공부 세트', items: ['study-desk', 'bookshelf', 'star-lamp-tall'], bonus: 3 },
  { id: 'sleep', name: '꿈나라 세트', items: ['cloud-bed', 'moon-window', 'ribbon-cushion'], bonus: 3 },
  { id: 'music', name: '음악 세트', items: ['mini-piano', 'note-mobile', 'heart-chair'], bonus: 3 },
  { id: 'nature', name: '숲속 세트', items: ['monstera', 'flower-pot', 'aquarium'], bonus: 3 },
]

export interface SetProgress { set: FurnitureSet; have: number; done: boolean; room: RoomId | null }

/** 세트 진행: 한 방에서 가장 많이 모인 수. 완성된 방이 있으면 그 방 */
export function setProgress(home: HomeState): SetProgress[] {
  return FURNITURE_SETS.map(set => {
    let best = 0
    let bestRoom: RoomId | null = null
    for (const room of ROOMS) {
      const bases = roomCells(home, room.id).map(id => (id ? baseItem(id) : null))
      const have = set.items.filter(id => bases.includes(id)).length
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
  const withLine = items.filter(id => ITEM_COMMENTS[baseItem(id)])
  if (withLine.length === 0) return `${homeItemName(items[0])} 예쁘다!`
  const seed = items.reduce((sum, id, index) => sum + id.length * (index + 1), 0)
  return ITEM_COMMENTS[baseItem(withLine[seed % withLine.length])]!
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

/** 저장값 정리·이전 — 모르는 가구·가지지 않은 배치·중복을 빼고, 맞지 않는 면(옛 격자에서 벽 줄의 침대 등)에 있던 것은
 *  칸에서 빼 가방으로 돌려보낸다(가진 목록은 그대로라 잃지 않는다). 옛 90° 돌림(turn)은 버리고 좌우 뒤집기만 남긴다. */
export function cleanHome(saved: unknown): HomeState {
  if (!saved || typeof saved !== 'object') return EMPTY_HOME
  const raw = saved as { owned?: unknown; placed?: unknown; pose?: unknown; visitDay?: unknown }
  const owned = Array.isArray(raw.owned) ? [...new Set(raw.owned.filter((id): id is FurnitureId => typeof id === 'string' && isFurniture(id)))] : []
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
      if (!fitsCell(id as HomeItemId, index)) return null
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
      const value = list[index] as { flip?: unknown } | null | undefined
      if (!placed[room.id]![index] || !value || typeof value !== 'object') return null
      return value.flip === true ? { flip: true } : null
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
export interface CompanionSpot { cell: number; col: number; row: number; depth: FloorDepth; action: CompanionAction; caption: string }

const FURNITURE_ACTIONS: Partial<Record<HomeItemId, { action: CompanionAction; caption: string }>> = {
  'cloud-bed': { action: 'sleep', caption: '쿨쿨, 포근해' },
  'heart-chair': { action: 'sit', caption: '푹신하다!' },
  'mini-piano': { action: 'listen', caption: '랄라, 피아노 소리' },
}

/** 동료가 찾아가 노는 바닥 가구 자리(침대에서 자기·의자에 앉기·피아노 듣기) — 칸 순서대로 */
export function companionSpots(home: HomeState, room: RoomId): CompanionSpot[] {
  return roomCells(home, room).flatMap((id, cell) => {
    const act = id ? FURNITURE_ACTIONS[baseItem(id)] : undefined
    const depth = cellDepth(cell)
    return act && depth ? [{ cell, col: cell % GRID.cols, row: Math.floor(cell / GRID.cols), depth, ...act }] : []
  })
}
