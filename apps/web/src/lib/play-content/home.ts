// apps/web/src/lib/play-content/home.ts
// 동료의 집 만들기 — 금화로 가구를 사서 방 격자(4×3)에 놓는다. 방은 학습 이정표로 넓어진다.
// 가구는 한 번 사면 계속 내 것(되팔기·잃기 없음). 놓기·치우기는 자유. 성장에 산입하지 않는다.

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

export interface HomeState { owned: FurnitureId[]; placed: Partial<Record<RoomId, (FurnitureId | null)[]>> }

export const EMPTY_HOME: HomeState = { owned: [], placed: {} }

export function homeSpent(home: HomeState): number {
  return home.owned.reduce((sum, id) => sum + (FURNITURE.find(item => item.id === id)?.price ?? 0), 0)
}

export function buyFurniture(home: HomeState, id: FurnitureId): HomeState {
  return home.owned.includes(id) ? home : { ...home, owned: [...home.owned, id] }
}

/** 방 격자(빈칸 null) — 저장값이 짧거나 길어도 12칸으로 맞춘다 */
export function roomCells(home: HomeState, room: RoomId): (FurnitureId | null)[] {
  const cells = home.placed[room] ?? []
  return Array.from({ length: CELLS }, (_, index) => cells[index] ?? null)
}

/** 놓기: 가진 가구를 칸에 놓는다. 이미 다른 칸(어느 방이든)에 있으면 옮긴다. 칸에 있던 가구는 가방으로 돌아간다. */
export function place(home: HomeState, room: RoomId, cell: number, id: FurnitureId): HomeState {
  if (!home.owned.includes(id) || cell < 0 || cell >= CELLS) return home
  const placed: HomeState['placed'] = {}
  for (const roomItem of ROOMS) placed[roomItem.id] = roomCells(home, roomItem.id).map(item => (item === id ? null : item))
  placed[room]![cell] = id
  return { ...home, placed }
}

/** 치우기: 칸을 비운다(가구는 가방으로) */
export function pickUp(home: HomeState, room: RoomId, cell: number): HomeState {
  const cells = roomCells(home, room)
  cells[cell] = null
  return { ...home, placed: { ...home.placed, [room]: cells } }
}

/** 가방: 가졌지만 어디에도 놓지 않은 가구 */
export function bag(home: HomeState): FurnitureId[] {
  const used = new Set(ROOMS.flatMap(room => roomCells(home, room.id)).filter(Boolean))
  return home.owned.filter(id => !used.has(id))
}

/** 아늑함 점수: 놓인 가구 등급 합 — 방 꾸미기 진척 표시용(성장 아님) */
export function coziness(home: HomeState): number {
  return ROOMS.flatMap(room => roomCells(home, room.id)).reduce((sum, id) => sum + (id ? FURNITURE.find(item => item.id === id)!.tier : 0), 0)
}

export function cleanHome(saved: unknown): HomeState {
  if (!saved || typeof saved !== 'object') return EMPTY_HOME
  const ids = new Set<string>(FURNITURE.map(item => item.id))
  const raw = saved as { owned?: unknown; placed?: unknown }
  const owned = Array.isArray(raw.owned) ? [...new Set(raw.owned.filter((id): id is FurnitureId => typeof id === 'string' && ids.has(id)))] : []
  const placed: HomeState['placed'] = {}
  const rawPlaced = (raw.placed && typeof raw.placed === 'object' ? raw.placed : {}) as Record<string, unknown>
  for (const room of ROOMS) {
    const cells = Array.isArray(rawPlaced[room.id]) ? rawPlaced[room.id] as unknown[] : []
    placed[room.id] = Array.from({ length: CELLS }, (_, index) => {
      const id = cells[index]
      return typeof id === 'string' && owned.includes(id as FurnitureId) ? id as FurnitureId : null
    })
  }
  return { owned, placed }
}
