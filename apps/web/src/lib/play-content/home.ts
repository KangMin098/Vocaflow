// apps/web/src/lib/play-content/home.ts
// 동료의 집 만들기 — 금화로 가구를 사서 방에 놓는다. 방은 벽 줄(창문·등·모빌 같은 벽걸이 4칸)과 바닥 두 줄(뒤 6칸·앞 6칸)로 나뉜다.
// 가구마다 놓이는 면(wall/floor)이 정해져 있어 맞지 않는 면에는 놓지 못한다. 방은 학습 이정표로 넓어진다.
// 러그·매트처럼 납작한 것은 바닥 칸의 아래층(under)에 깔려, 같은 칸의 다른 가구 밑에 겹쳐 놓인다(층 2개).
// 가구는 한 번 사면 계속 내 것(되팔기·잃기 없음). 놓기·치우기는 자유. 성장에 산입하지 않는다.
// 집에 놓는 꾸미기 아이템(decorations.ts place 'home')도 가구 옆에 같은 칸으로 놓는다 — 가진 목록은 인자(extra)로 받는다.
// 색칠하기: 산 가구에 영어 색 이름을 듣고 골라 색(hue-rotate)을 입힌다(무료). 옛 색 바꾼 가구(base + 색)는 원래 가구 + 칠한 색으로 이전한다.
// 벽지·바닥재: 금화로 사서 방마다 고른다(원화 없이 CSS 무늬). 방 미션: 방마다 주제 낱말 가구 셋을 놓으면 동료가 새 동작·대사를 한다.
// 영어 이름(en)은 가구를 누를 때 들려주고 철자를 잠깐 보여 준다(PlayHome).
// 색 도감: 가구마다 칠해 본 색이 쌓인다(처음 색은 가구를 가지면 저절로). 금화를 쓰지 않는다.
// 동료 자리: 동료는 늘 위층 가구가 없는 바닥 칸에만 선다(가구를 가리지 않는다). 가구를 누르면 그 옆으로 가서 쓰고 영어 한마디를 한다.

// 영어 손님 주문: 사흘 묶음마다 방마다 손님 동료가 영어로 가구를 주문한다(날 번호·방·손님 기록으로만 정한다 — 뽑기 없음).
// 낱말은 아이가 가진 가구의 영어 이름에서 고르고, 기억한 낱말(learnedCount)이 늘면 낱말 1개 → 2개 → 색 낱말까지 길어진다.
// 들은 뒤 맞는 가구를 그 방에 놓으면 손님 스티커(기기 저장 everyen-play-home-visitors:<아이>)와 아늑함을 받는다. 틀려도 잃는 것 없음.
// 자리 주문(한 묶음 걸러): "Put the lamp next to the bed." 처럼 위치 낱말(on·under·next to·in the corner)을 듣고 가구를 그 자리에 놓는다.
// 판정은 칸 좌표로만(spotMatch) — on/under 는 같은 칸의 위층·아래층(러그), next to 는 같은 바닥 줄의 바로 옆 칸, in the corner 는 바닥 줄의 맨 끝 칸.
// 가구를 담는 원화가 없어 "in the box" 대신 "in the corner" 를 쓴다. 주문은 집에 있는 가구로만 만든다.

import { COMPANIONS, type CompanionId } from './companions'
import { DECORATIONS, type DecorationId } from './decorations'
import type { PlayGrowth } from './growth'
import { learnedCount } from './growth'
import { eul, josa } from './josa'

export type BaseFurnitureId = 'cloud-bed' | 'bookshelf' | 'heart-chair' | 'study-desk' | 'sun-rug' | 'monstera' | 'star-lamp-tall' | 'toy-chest' | 'aquarium' | 'moon-window' | 'mini-piano' | 'word-globe'
/** 옛 색 바꾼 가구 — 상점에서는 빠졌다(색칠하기로 바뀜). 원래 가구도 함께 가진 기기에만 그 색 그대로 남는다 */
export type LegacyFurnitureId = 'cloud-bed-pink' | 'heart-chair-green' | 'heart-chair-blue' | 'study-desk-blue' | 'bookshelf-green' | 'sun-rug-pink' | 'sun-rug-orange' | 'monstera-orange'
  | 'star-lamp-tall-blue' | 'moon-window-green' | 'moon-window-blue' | 'moon-window-pink' | 'mini-piano-blue'
export type FurnitureId = BaseFurnitureId | LegacyFurnitureId
export type RoomId = 'room' | 'attic' | 'greenhouse' | 'seaside'

/** 놓이는 면 — wall 은 벽 줄, floor 는 바닥 두 줄 */
export type Surface = 'wall' | 'floor'
export const SURFACE_LABEL: Record<Surface, string> = { wall: '벽', floor: '바닥' }

/** en: 영어 이름(누르면 들려준다) · surface: 놓이는 면 · flat: 납작해서 같은 칸 가구 아래에 깐다 */
export interface Furniture { id: BaseFurnitureId; name: string; en: string; price: number; tier: 1 | 2 | 3; surface: Surface; flat?: boolean }

/** 상점 가구 — 원화마다 하나(색은 사고 나서 칠한다) */
export const FURNITURE: readonly Furniture[] = [
  { id: 'cloud-bed', name: '구름 침대', en: 'bed', price: 40, tier: 1, surface: 'floor' },
  { id: 'bookshelf', name: '알록달록 책장', en: 'bookshelf', price: 40, tier: 1, surface: 'floor' },
  { id: 'heart-chair', name: '하트 안락의자', en: 'chair', price: 35, tier: 1, surface: 'floor' },
  { id: 'study-desk', name: '공부 책상', en: 'desk', price: 45, tier: 1, surface: 'floor' },
  { id: 'sun-rug', name: '해님 러그', en: 'rug', price: 25, tier: 1, surface: 'floor', flat: true },
  { id: 'monstera', name: '몬스테라 화분', en: 'plant', price: 30, tier: 1, surface: 'floor' },
  { id: 'star-lamp-tall', name: '별 스탠드', en: 'lamp', price: 60, tier: 2, surface: 'floor' },
  { id: 'toy-chest', name: '무지개 장난감 상자', en: 'toy box', price: 60, tier: 2, surface: 'floor' },
  { id: 'aquarium', name: '반짝 수족관', en: 'fish tank', price: 120, tier: 3, surface: 'floor' },
  { id: 'moon-window', name: '달빛 창문', en: 'window', price: 100, tier: 3, surface: 'wall' },
  { id: 'mini-piano', name: '꼬마 피아노', en: 'piano', price: 140, tier: 3, surface: 'floor' },
  { id: 'word-globe', name: '낱말 지구본', en: 'globe', price: 180, tier: 3, surface: 'floor' },
]

/** 칠할 수 있는 색 — hue: 목표 색상각(원화의 본디 색상각 TINT 와의 차이만큼 돌린다) */
export type PaintId = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink'
/** 칠한 색 고르기: 색 또는 처음 색(plain) */
export type PaintChoice = PaintId | 'plain'
export interface PaintColor { id: PaintId; ko: string; swatch: string; hue: number }
export const PAINT_COLORS: readonly PaintColor[] = [
  { id: 'red', ko: '빨간색', swatch: '#e0483e', hue: 0 },
  { id: 'orange', ko: '주황색', swatch: '#f08a2c', hue: 30 },
  { id: 'yellow', ko: '노란색', swatch: '#f2c522', hue: 52 },
  { id: 'green', ko: '초록색', swatch: '#3fae5a', hue: 125 },
  { id: 'blue', ko: '파란색', swatch: '#3a7fe0', hue: 215 },
  { id: 'purple', ko: '보라색', swatch: '#8d5ad6', hue: 275 },
  { id: 'pink', ko: '분홍색', swatch: '#f06aa8', hue: 330 },
]
/** 원화마다 가장 넓은 색의 색상각(원화를 보고 잰 값) */
const TINT: Record<BaseFurnitureId, number> = {
  'cloud-bed': 265, 'bookshelf': 25, 'heart-chair': 340, 'study-desk': 30, 'sun-rug': 210, 'monstera': 110,
  'star-lamp-tall': 50, 'toy-chest': 275, 'aquarium': 275, 'moon-window': 280, 'mini-piano': 340, 'word-globe': 205,
}
/** 처음 색과 이만큼(도) 가까운 색은 고르기 목록에서 뺀다(칠해도 그대로라서) */
const SAME_TINT = 30

export interface LegacyFurniture { id: LegacyFurnitureId; name: string; price: number; tier: 1 | 2 | 3; base: BaseFurnitureId; paint: PaintId }
/** 옛 색 가구 — 이전 때 원래 가구 + 칠한 색이 된다(원래 가구를 이미 가졌으면 이 항목 그대로 남는다) */
export const LEGACY_FURNITURE: readonly LegacyFurniture[] = [
  { id: 'sun-rug-pink', name: '분홍 꽃 러그', price: 30, tier: 1, base: 'sun-rug', paint: 'pink' },
  { id: 'sun-rug-orange', name: '노을 러그', price: 30, tier: 1, base: 'sun-rug', paint: 'orange' },
  { id: 'monstera-orange', name: '단풍 화분', price: 35, tier: 1, base: 'monstera', paint: 'orange' },
  { id: 'heart-chair-green', name: '초록 하트 안락의자', price: 40, tier: 1, base: 'heart-chair', paint: 'green' },
  { id: 'heart-chair-blue', name: '파랑 하트 안락의자', price: 40, tier: 1, base: 'heart-chair', paint: 'blue' },
  { id: 'cloud-bed-pink', name: '분홍 구름 침대', price: 45, tier: 1, base: 'cloud-bed', paint: 'pink' },
  { id: 'bookshelf-green', name: '초록 책장', price: 45, tier: 1, base: 'bookshelf', paint: 'green' },
  { id: 'study-desk-blue', name: '파랑 공부 책상', price: 50, tier: 1, base: 'study-desk', paint: 'blue' },
  { id: 'star-lamp-tall-blue', name: '하늘 별 스탠드', price: 65, tier: 2, base: 'star-lamp-tall', paint: 'blue' },
  { id: 'moon-window-green', name: '봄빛 창문', price: 70, tier: 2, base: 'moon-window', paint: 'green' },
  { id: 'moon-window-blue', name: '바다 창문', price: 70, tier: 2, base: 'moon-window', paint: 'blue' },
  { id: 'moon-window-pink', name: '분홍 창문', price: 70, tier: 2, base: 'moon-window', paint: 'pink' },
  { id: 'mini-piano-blue', name: '하늘 꼬마 피아노', price: 145, tier: 3, base: 'mini-piano', paint: 'blue' },
]

/** 벽지·바닥재 — 원화 없이 CSS 무늬로 그린다(play-home.css 의 data-paper). 한 번 사면 어느 방에든 고른다 */
export type WallpaperId = 'blue-stripe' | 'pink-dot' | 'green-check' | 'yellow-zigzag' | 'purple-diamond'
export type FloorId = 'wood' | 'blue-carpet' | 'white-tile' | 'pink-tile' | 'checker'
export type PaperId = WallpaperId | FloorId
export type PaperKind = 'wall' | 'floor'
export interface Paper { id: PaperId; kind: PaperKind; name: string; en: string; price: number }
export const PAPERS: readonly Paper[] = [
  { id: 'blue-stripe', kind: 'wall', name: '파랑 줄무늬 벽지', en: 'blue striped wallpaper', price: 30 },
  { id: 'pink-dot', kind: 'wall', name: '분홍 물방울 벽지', en: 'pink polka dot wallpaper', price: 30 },
  { id: 'green-check', kind: 'wall', name: '초록 체크 벽지', en: 'green checked wallpaper', price: 40 },
  { id: 'yellow-zigzag', kind: 'wall', name: '노랑 지그재그 벽지', en: 'yellow zigzag wallpaper', price: 45 },
  { id: 'purple-diamond', kind: 'wall', name: '보라 마름모 벽지', en: 'purple diamond wallpaper', price: 50 },
  { id: 'wood', kind: 'floor', name: '나무 마루', en: 'wooden floor', price: 30 },
  { id: 'blue-carpet', kind: 'floor', name: '파랑 카펫', en: 'blue carpet', price: 35 },
  { id: 'white-tile', kind: 'floor', name: '하얀 타일 바닥', en: 'white tiled floor', price: 40 },
  { id: 'pink-tile', kind: 'floor', name: '분홍 타일 바닥', en: 'pink tiled floor', price: 40 },
  { id: 'checker', kind: 'floor', name: '흑백 체크 바닥', en: 'black and white checked floor', price: 50 },
]

export interface Room { id: RoomId; name: string; /** 열리는 조건(누적·줄지 않음) */ open: (growth: PlayGrowth) => boolean; need: string }

export const ROOMS: readonly Room[] = [
  { id: 'room', name: '내 방', open: () => true, need: '' },
  { id: 'attic', name: '다락 별장', open: growth => (growth.playDays ?? 0) >= 14, need: '논 날 14일' },
  { id: 'greenhouse', name: '유리 온실', open: growth => learnedCount(growth) >= 50, need: '기억한 낱말 50개' },
  { id: 'seaside', name: '바닷가 오두막', open: growth => (growth.playDays ?? 0) >= 30, need: '논 날 30일' },
]

/** 방 칸: 벽 4칸(0~3) + 바닥 6열 × 2줄(뒤 4~9, 앞 10~15) */
export const WALL_COLS = 4
export const FLOOR_COLS = 6
export const FLOOR_ROWS = 2
export const CELLS = WALL_COLS + FLOOR_COLS * FLOOR_ROWS
export const WALL_CELLS: readonly number[] = Array.from({ length: WALL_COLS }, (_, index) => index)
export const FLOOR_CELLS: readonly number[] = Array.from({ length: CELLS - WALL_COLS }, (_, index) => WALL_COLS + index)
/** 저장값의 칸 배치판 번호 — 없으면 옛 4×3(벽 4·바닥 뒤 4·앞 4) */
export const HOME_LAYOUT = 2
const OLD_CELLS = 12

export type FloorDepth = 'back' | 'front'
export function cellSurface(cell: number): Surface {
  return cell < WALL_COLS ? 'wall' : 'floor'
}
/** 바닥 칸의 깊이(뒤쪽 줄은 작게·위쪽에 그린다). 벽 칸은 null */
export function cellDepth(cell: number): FloorDepth | null {
  return cell < WALL_COLS ? null : cell < WALL_COLS + FLOOR_COLS ? 'back' : 'front'
}
/** 그 줄 안의 열 번호(0부터) */
export function cellCol(cell: number): number {
  return cell < WALL_COLS ? cell : (cell - WALL_COLS) % FLOOR_COLS
}
/** 옛 4×3 칸 번호 → 새 칸 번호. 벽은 그대로, 바닥 4칸 줄은 6칸 줄의 가운데(2~5번)로 옮겨 보이는 자리가 같다 */
export function migrateCell(old: number): number {
  if (old < WALL_COLS) return old
  const row = Math.floor((old - WALL_COLS) / 4)
  return WALL_COLS + row * FLOOR_COLS + ((old - WALL_COLS) % 4) + 1
}

/** 집에 놓을 수 있는 꾸미기 아이템 */
export const HOME_DECOR_IDS: readonly DecorationId[] = DECORATIONS.filter(item => item.place === 'home').map(item => item.id)
/** 방 칸에 놓이는 것: 가구 또는 집 꾸미기 아이템 */
export type HomeItemId = FurnitureId | DecorationId
/** 칸의 층 — top 은 보통 가구, under 는 그 아래 깐 납작한 것 */
export type Layer = 'top' | 'under'

/** 집 꾸미기 아이템의 면·영어 이름·납작함 — 목록에 없는 새 아이템은 바닥에 놓고 영어 소리는 내지 않는다 */
const HOME_DECOR_INFO: Partial<Record<DecorationId, { surface: Surface; en: string; flat?: boolean }>> = {
  'star-lamp': { surface: 'wall', en: 'lantern' },
  'moon-lantern': { surface: 'wall', en: 'lantern' },
  'note-mobile': { surface: 'wall', en: 'mobile' },
  'moon-bell': { surface: 'wall', en: 'bell' },
  'ribbon-cushion': { surface: 'floor', en: 'cushion' },
  'flower-pot': { surface: 'floor', en: 'flower pot' },
  'rainbow-mat': { surface: 'floor', en: 'mat', flat: true },
  'book-tower': { surface: 'floor', en: 'books' },
  'treasure': { surface: 'floor', en: 'treasure box' },
}

const BASE_BY_ID = new Map<string, Furniture>(FURNITURE.map(item => [item.id, item]))
const LEGACY_BY_ID = new Map<string, LegacyFurniture>(LEGACY_FURNITURE.map(item => [item.id, item]))
const PAINT_BY_ID = new Map<string, PaintColor>(PAINT_COLORS.map(item => [item.id, item]))
const PAPER_BY_ID = new Map<string, Paper>(PAPERS.map(item => [item.id, item]))

export function isFurniture(id: string): id is FurnitureId {
  return BASE_BY_ID.has(id) || LEGACY_BY_ID.has(id)
}
export function isLegacyFurniture(id: string): id is LegacyFurnitureId {
  return LEGACY_BY_ID.has(id)
}
export function isHomeDecor(id: string): id is DecorationId {
  return (HOME_DECOR_IDS as readonly string[]).includes(id)
}
export function isPaper(id: string): id is PaperId {
  return PAPER_BY_ID.has(id)
}
export function paperOf(id: PaperId): Paper {
  return PAPER_BY_ID.get(id)!
}
/** 옛 색 가구는 원래 가구로 — 세트·동료 놀이·한마디·미션을 함께 친다 */
export function baseItem(id: HomeItemId): HomeItemId {
  return LEGACY_BY_ID.get(id)?.base ?? id
}
function baseInfo(id: HomeItemId): Furniture | undefined {
  return BASE_BY_ID.get(baseItem(id))
}
/** 납작한 것(러그·매트) — 바닥 칸의 아래층에 깐다 */
export function isFlat(id: HomeItemId): boolean {
  return !!(baseInfo(id)?.flat ?? HOME_DECOR_INFO[id as DecorationId]?.flat)
}
/** 칸 표시용 이름·원화·색·등급·면·영어 이름 */
export function homeItemName(id: HomeItemId): string {
  return LEGACY_BY_ID.get(id)?.name ?? BASE_BY_ID.get(id)?.name ?? DECORATIONS.find(item => item.id === id)?.name ?? ''
}
export function homeItemArt(id: HomeItemId): string {
  return isFurniture(id) ? `/kids/home-${baseItem(id)}.webp` : `/kids/decor-${id}.webp`
}
/** 지금 칠한 색 — 칠하지 않았으면 null(옛 색 가구는 그 색) */
export function homeItemPaint(id: HomeItemId, home?: HomeState): PaintId | null {
  if (!isFurniture(id)) return null
  const choice = home?.paint?.[id] ?? LEGACY_BY_ID.get(id)?.paint ?? 'plain'
  return choice === 'plain' ? null : choice
}
/** 원화를 color 로 보이게 돌릴 각도(0~359) */
export function paintHue(id: HomeItemId, color: PaintId): number {
  const base = baseItem(id) as BaseFurnitureId
  const tint = TINT[base] ?? 0
  return (((PAINT_BY_ID.get(color)?.hue ?? tint) - tint) % 360 + 360) % 360
}
export function homeItemHue(id: HomeItemId, home?: HomeState): number {
  const paint = homeItemPaint(id, home)
  return paint ? paintHue(id, paint) : 0
}
/** 이 가구에 고를 수 있는 색(처음 색과 거의 같은 색은 뺀다). 가구가 아니면 빈 목록 */
export function paletteFor(id: HomeItemId): PaintId[] {
  const base = baseItem(id)
  if (!BASE_BY_ID.has(base)) return []
  const tint = TINT[base as BaseFurnitureId]
  return PAINT_COLORS.filter(color => {
    const gap = Math.abs(color.hue - tint) % 360
    return Math.min(gap, 360 - gap) >= SAME_TINT
  }).map(color => color.id)
}
export function paintColor(id: PaintId): PaintColor {
  return PAINT_BY_ID.get(id)!
}
function homeItemTier(id: HomeItemId): number {
  return LEGACY_BY_ID.get(id)?.tier ?? BASE_BY_ID.get(id)?.tier ?? DECORATIONS.find(item => item.id === id)?.tier ?? 0
}
export function homeItemSurface(id: HomeItemId): Surface {
  return baseInfo(id)?.surface ?? HOME_DECOR_INFO[id as DecorationId]?.surface ?? 'floor'
}
/** 영어 이름 — 칠한 가구는 색 낱말까지("blue chair"), 모르는 꾸미기는 빈 글자 */
export function homeItemEnglish(id: HomeItemId, home?: HomeState): string {
  const en = baseInfo(id)?.en ?? HOME_DECOR_INFO[id as DecorationId]?.en ?? ''
  const paint = homeItemPaint(id, home)
  return en && paint ? `${paint} ${en}` : en
}
/** 이 칸에 놓을 수 있는 면인지 */
export function fitsCell(id: HomeItemId, cell: number): boolean {
  return cell >= 0 && cell < CELLS && homeItemSurface(id) === cellSurface(cell)
}

/** 칸마다 놓인 모양: 좌우 뒤집기(돌리기)만 — 옆모습 원화를 90° 돌리면 가구가 서 버려서 회전은 두지 않는다 */
export interface CellPose { flip: boolean }
export const PLAIN_POSE: CellPose = { flip: false }

export interface RoomStyle { wall?: WallpaperId; floor?: FloorId }

export interface HomeState {
  owned: FurnitureId[]
  /** 칸마다 놓인 가구(위층) */
  placed: Partial<Record<RoomId, (HomeItemId | null)[]>>
  /** 칸마다 깐 납작한 것(아래층) — 러그·매트. 하나도 없으면 키가 없다 */
  under?: Partial<Record<RoomId, (HomeItemId | null)[]>>
  /** 칸별 모양(위층, 없으면 기본) — 옛 저장값에는 없다 */
  pose?: Partial<Record<RoomId, (CellPose | null)[]>>
  /** 가구마다 칠한 색(없으면 처음 색, 옛 색 가구는 그 색) */
  paint?: Partial<Record<FurnitureId, PaintChoice>>
  /** 색 도감 — 원래 가구마다 칠해 본 색(처음 색으로 되돌려도 남는다). 옛 저장값에는 없다 */
  dex?: Partial<Record<BaseFurnitureId, PaintId[]>>
  /** 산 벽지·바닥재 */
  papers?: PaperId[]
  /** 방마다 고른 벽지·바닥재(없으면 그 방 기본) */
  style?: Partial<Record<RoomId, RoomStyle>>
  /** 미션을 완성한 방 — 한 번 완성하면 가구를 옮겨도 보상이 남는다 */
  missions?: RoomId[]
  /** 옛 색 가구를 원래 가구로 이전하며 생긴 값 차이 — 이미 낸 금화를 그대로 두려고 쓴 금화에 더한다 */
  priceAdjust?: number
  /** 칸 배치판(HOME_LAYOUT) — 없으면 옛 4×3 */
  layout?: typeof HOME_LAYOUT
  /** 동료가 마지막으로 놀러 온 날 번호 */
  visitDay?: number
  /** 방마다 켜 둔 가구(원래 가구·꾸미기 id → 켬). 끈 것도 false 로 적어 두어 두 기기를 합칠 때 칸마다 맞춘다. 옛 저장값에는 없다 */
  switches?: Partial<Record<RoomId, Partial<Record<string, boolean>>>>
  /** 집 사진 — 찍은 순서대로 최근 HOME_ALBUM_MAX 장(배치 데이터만, 이미지 파일 아님) */
  album?: HomeSnapshot[]
}

export const EMPTY_HOME: HomeState = { owned: [], placed: {}, layout: HOME_LAYOUT }

/** 집에 쓴 금화: 가구 값 + 벽지·바닥재 값 + 이전 값 차이(칠하기는 무료) */
export function homeSpent(home: HomeState): number {
  const furniture = home.owned.reduce((sum, id) => sum + (LEGACY_BY_ID.get(id)?.price ?? BASE_BY_ID.get(id)?.price ?? 0), 0)
  const papers = (home.papers ?? []).reduce((sum, id) => sum + (PAPER_BY_ID.get(id)?.price ?? 0), 0)
  return Math.max(0, furniture + papers + (home.priceAdjust ?? 0))
}

/** 사기 — 상점 가구(원화마다 하나)만 산다. 같은 가구는 두 번 사지 않는다 */
export function buyFurniture(home: HomeState, id: FurnitureId): HomeState {
  return home.owned.includes(id) || !BASE_BY_ID.has(id) ? home : { ...home, owned: [...home.owned, id] }
}

/** 방 칸 위층(빈칸 null) — 저장값이 짧거나 길어도 칸 수로 맞춘다 */
export function roomCells(home: HomeState, room: RoomId): (HomeItemId | null)[] {
  const cells = home.placed[room] ?? []
  return Array.from({ length: CELLS }, (_, index) => cells[index] ?? null)
}
/** 방 칸 아래층(깐 러그·매트) */
export function roomUnder(home: HomeState, room: RoomId): (HomeItemId | null)[] {
  const cells = home.under?.[room] ?? []
  return Array.from({ length: CELLS }, (_, index) => cells[index] ?? null)
}
/** 방에 놓인 모든 것(두 층) */
export function roomItems(home: HomeState, room: RoomId): HomeItemId[] {
  return [...roomCells(home, room), ...roomUnder(home, room)].filter((id): id is HomeItemId => !!id)
}

/** 가진 것인지: 산 가구, 또는 extra(열린 집 꾸미기 아이템)에 든 집 아이템 */
function canPlace(home: HomeState, id: HomeItemId, extra: readonly DecorationId[]): boolean {
  return isFurniture(id) ? home.owned.includes(id) : isHomeDecor(id) && extra.includes(id)
}

/** 아래층 목록을 넣는다 — 하나도 없으면 키를 뺀다 */
function withUnder(home: HomeState, under: Partial<Record<RoomId, (HomeItemId | null)[]>>): HomeState {
  const rest: HomeState = { ...home }
  delete rest.under
  return Object.values(under).some(list => list?.some(Boolean)) ? { ...rest, under } : rest
}

/** 놓기: 가진 가구·집 꾸미기를 맞는 면의 칸에 놓는다. 이미 다른 칸(어느 방이든)에 있으면 옮긴다.
 *  납작한 것(러그·매트)은 아래층에 깔아 같은 칸의 가구와 겹친다. 같은 층 칸에 있던 것은 가방으로 돌아간다.
 *  extra: 지금 가진(열린) 집 꾸미기 아이템 — 정원·착용 아이템은 놓지 못한다. 벽걸이는 바닥에, 바닥 가구는 벽에 놓지 못한다. */
export function place(home: HomeState, room: RoomId, cell: number, id: HomeItemId, extra: readonly DecorationId[] = []): HomeState {
  if (!canPlace(home, id, extra) || !fitsCell(id, cell)) return home
  const placed: HomeState['placed'] = {}
  const under: HomeState['placed'] = {}
  for (const roomItem of ROOMS) {
    placed[roomItem.id] = roomCells(home, roomItem.id).map(item => (item === id ? null : item))
    under[roomItem.id] = roomUnder(home, roomItem.id).map(item => (item === id ? null : item))
  }
  if (isFlat(id)) {
    under[room]![cell] = id
    return withUnder({ ...home, placed }, under)
  }
  placed[room]![cell] = id
  return withPose(withUnder({ ...home, placed }, under), room, cell, null)
}

/** 치우기: 칸의 한 층을 비운다(가구는 가방으로) */
export function pickUp(home: HomeState, room: RoomId, cell: number, layer: Layer = 'top'): HomeState {
  if (layer === 'under') {
    const under: HomeState['placed'] = {}
    for (const roomItem of ROOMS) under[roomItem.id] = roomUnder(home, roomItem.id)
    under[room]![cell] = null
    return withUnder(home, under)
  }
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

/** 돌리기 = 좌우 뒤집기(옆모습 그대로 반대쪽을 본다) — 위층이 빈칸이면 그대로 */
export function flipItem(home: HomeState, room: RoomId, cell: number): HomeState {
  if (!roomCells(home, room)[cell]) return home
  return withPose(home, room, cell, { flip: !cellPose(home, room, cell).flip })
}

/** 그리기용 CSS transform */
export function poseTransform(pose: CellPose): string {
  return pose.flip ? 'scaleX(-1)' : 'none'
}

/** 색칠하기(무료): 가진 가구에 고를 수 있는 색 또는 처음 색을 입힌다. 같은 색이면 그대로 */
export function paintItem(home: HomeState, id: HomeItemId, choice: PaintChoice): HomeState {
  if (!isFurniture(id) || !home.owned.includes(id)) return home
  if (choice !== 'plain' && !paletteFor(id).includes(choice) && LEGACY_BY_ID.get(id)?.paint !== choice) return home
  if ((homeItemPaint(id, home) ?? 'plain') === choice) return home
  const paint: Partial<Record<FurnitureId, PaintChoice>> = { ...home.paint }
  // 옛 색 가구는 기본이 그 색이라 처음 색을 'plain' 으로 적어 둔다
  if (choice === 'plain' && !isLegacyFurniture(id)) delete paint[id]
  else paint[id] = choice
  const rest: HomeState = { ...home }
  delete rest.paint
  return withDex(Object.keys(paint).length > 0 ? { ...rest, paint } : rest, id, choice)
}

/** 색 도감에 칠한 색을 더한다(처음 색·이미 모은 색·고를 수 없는 색은 그대로) */
function withDex(home: HomeState, id: HomeItemId, choice: PaintChoice): HomeState {
  const base = baseItem(id) as BaseFurnitureId
  if (choice === 'plain' || !paletteFor(base).includes(choice)) return home
  const have = home.dex?.[base] ?? []
  if (have.includes(choice)) return home
  const colors = PAINT_COLORS.map(color => color.id).filter(color => color === choice || have.includes(color))
  return { ...home, dex: { ...home.dex, [base]: colors } }
}

export interface DexItem { id: BaseFurnitureId; owned: boolean; /** 처음 색 + 고를 수 있는 색 */ colors: PaintChoice[]; got: PaintChoice[] }
export interface ColorDex { have: number; total: number; items: DexItem[] }

/** 색 도감: 가구마다 (처음 색 + 고를 수 있는 색) 중 모은 것. 처음 색은 가구를 가지면, 다른 색은 칠해 보면(또는 옛 색 가구로 가졌으면) 모은다 */
export function colorDex(home: HomeState): ColorDex {
  const bases = new Set<string>(home.owned.map(baseItem))
  const items = FURNITURE.map(item => {
    const colors: PaintChoice[] = ['plain', ...paletteFor(item.id)]
    const owned = bases.has(item.id)
    const painted = new Set<string>(home.dex?.[item.id] ?? [])
    for (const id of home.owned) if (baseItem(id) === item.id) { const paint = homeItemPaint(id, home); if (paint) painted.add(paint) }
    const got = owned ? colors.filter(color => color === 'plain' || painted.has(color)) : []
    return { id: item.id, owned, colors, got }
  })
  return { have: items.reduce((sum, item) => sum + item.got.length, 0), total: items.reduce((sum, item) => sum + item.colors.length, 0), items }
}

/** 벽지·바닥재 사기 — 한 번만 산다 */
export function buyPaper(home: HomeState, id: PaperId): HomeState {
  return !isPaper(id) || home.papers?.includes(id) ? home : { ...home, papers: [...(home.papers ?? []), id] }
}
/** 방의 벽지·바닥재 고르기 — 가진 것만, id 가 null 이면 그 방 기본으로 */
export function setRoomPaper(home: HomeState, room: RoomId, kind: PaperKind, id: PaperId | null): HomeState {
  if (id !== null && (!home.papers?.includes(id) || paperOf(id).kind !== kind)) return home
  const current = roomStyle(home, room)
  if ((current[kind] ?? null) === id) return home
  const next: RoomStyle = { ...current }
  if (id === null) delete next[kind]
  else if (kind === 'wall') next.wall = id as WallpaperId
  else next.floor = id as FloorId
  const style: Partial<Record<RoomId, RoomStyle>> = { ...home.style }
  if (next.wall || next.floor) style[room] = next
  else delete style[room]
  const rest: HomeState = { ...home }
  delete rest.style
  return Object.keys(style).length > 0 ? { ...rest, style } : rest
}
export function roomStyle(home: HomeState, room: RoomId): RoomStyle {
  return home.style?.[room] ?? {}
}

export interface FurnitureSet { id: 'study' | 'sleep' | 'music' | 'nature'; name: string; items: readonly HomeItemId[]; bonus: number }

/** 가구 세트 — 한 방에 모두 놓으면 세트 완성(아늑함 보너스). 옛 색 가구도 같은 가구로 친다 */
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
      const bases = roomItems(home, room.id).map(baseItem)
      const have = set.items.filter(id => bases.includes(id)).length
      if (have > best) { best = have; bestRoom = room.id }
    }
    return { set, have: best, done: best === set.items.length, room: bestRoom }
  })
}

/** 아늑함 합계: 등급 합 + 완성 세트 보너스 + 손님 스티커(1장에 1, 최대 VISITOR_COZY_MAX) */
export function cozinessTotal(home: HomeState, stickers = 0): number {
  const guests = Math.min(VISITOR_COZY_MAX, Math.max(0, Math.floor(Number.isFinite(stickers) ? stickers : 0)))
  return coziness(home) + setProgress(home).filter(item => item.done).reduce((sum, item) => sum + item.set.bonus, 0) + guests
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

/** 방 미션 보상 동작 — 동료가 그 방에서 새로 하는 몸짓 */
export type RewardAction = 'dance' | 'spin' | 'wave' | 'jump'
/** 방 미션: 주제 낱말 가구 셋을 그 방에 놓으면 완성. line 은 동료의 새 영어 대사(성장에 산입하지 않는다) */
export interface RoomMission { room: RoomId; items: readonly BaseFurnitureId[]; line: string; ko: string; action: RewardAction; reward: string }
export const ROOM_MISSIONS: Readonly<Record<RoomId, RoomMission>> = {
  room: { room: 'room', items: ['cloud-bed', 'study-desk', 'star-lamp-tall'], line: 'I love my cozy room!', ko: '내 방이 정말 좋아!', action: 'dance', reward: '신나는 춤' },
  attic: { room: 'attic', items: ['bookshelf', 'sun-rug', 'toy-chest'], line: "Let's play in the attic!", ko: '다락에서 놀자!', action: 'spin', reward: '빙글빙글 돌기' },
  greenhouse: { room: 'greenhouse', items: ['monstera', 'aquarium', 'heart-chair'], line: 'The plants are growing!', ko: '식물이 쑥쑥 자라!', action: 'wave', reward: '손 흔들기' },
  seaside: { room: 'seaside', items: ['mini-piano', 'word-globe', 'moon-window'], line: 'I can hear the sea!', ko: '바다 소리가 들려!', action: 'jump', reward: '폴짝 뛰기' },
}

export interface MissionProgress { mission: RoomMission; items: { id: BaseFurnitureId; en: string; name: string; have: boolean }[]; done: boolean; earned: boolean }

/** 방 미션 진행 — 지금 그 방에 놓인 것(두 층·옛 색 가구 포함)으로 센다. earned 는 한 번이라도 완성했는지 */
export function missionProgress(home: HomeState, room: RoomId): MissionProgress {
  const mission = ROOM_MISSIONS[room]
  const bases = roomItems(home, room).map(baseItem)
  const items = mission.items.map(id => ({ id, en: BASE_BY_ID.get(id)!.en, name: BASE_BY_ID.get(id)!.name, have: bases.includes(id) }))
  const done = items.every(item => item.have)
  return { mission, items, done, earned: done || (home.missions ?? []).includes(room) }
}

/** 지금 완성된 방 미션을 기록한다(누적). 새로 기록할 것이 없으면 그대로 */
export function recordMissions(home: HomeState): HomeState {
  const have = home.missions ?? []
  const fresh = ROOMS.map(room => room.id).filter(room => !have.includes(room) && missionProgress(home, room).done)
  return fresh.length > 0 ? { ...home, missions: [...have, ...fresh] } : home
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
  const items = roomItems(home, room)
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

/** 가방: 가졌지만 어디에도(두 층 모두) 놓지 않은 가구(+ extra 의 집 꾸미기 아이템) */
export function bag(home: HomeState, extra: readonly DecorationId[] = []): HomeItemId[] {
  const used = new Set<string>(ROOMS.flatMap(room => roomItems(home, room.id)))
  return [...home.owned, ...extra.filter(isHomeDecor)].filter((id, index, list) => !used.has(id) && list.indexOf(id) === index)
}

/** 아늑함 점수: 놓인 가구·꾸미기 등급 합 — 방 꾸미기 진척 표시용(성장 아님) */
export function coziness(home: HomeState): number {
  return ROOMS.flatMap(room => roomItems(home, room.id)).reduce((sum, id) => sum + homeItemTier(id), 0)
}

const ROOM_IDS = new Set<string>(ROOMS.map(room => room.id))
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {})

/** 저장값 정리·이전 — 여러 번 해도 같다.
 *  - 모르는 가구·가지지 않은 배치·중복을 빼고, 맞지 않는 면에 있던 것은 칸에서 빼 가방으로 돌려보낸다(가진 목록은 그대로라 잃지 않는다).
 *  - 옛 4×3 배치(layout 없음)는 새 칸 번호로 옮긴다(바닥 4칸 줄 → 6칸 줄 가운데).
 *  - 위층에 있던 러그·매트는 아래층으로 내린다(아래층이 차 있으면 가방으로).
 *  - 옛 색 가구는 원래 가구 + 칠한 색으로 바꾼다. 원래 가구를 이미 가졌으면 잃지 않도록 옛 색 가구 그대로 남긴다.
 *    값 차이는 priceAdjust 에 더해 쓴 금화가 바뀌지 않게 한다.
 *  - 옛 90° 돌림(turn)은 버리고 좌우 뒤집기만 남긴다. */
export function cleanHome(saved: unknown): HomeState {
  if (!saved || typeof saved !== 'object') return EMPTY_HOME
  const raw = saved as Record<string, unknown>
  const oldGrid = raw.layout !== HOME_LAYOUT
  const savedOwned = [...new Set(list(raw.owned).filter((id): id is FurnitureId => typeof id === 'string' && isFurniture(id)))]

  // 옛 색 가구 → 원래 가구 + 칠한 색
  const rawPaint = record(raw.paint)
  const paint: Partial<Record<FurnitureId, PaintChoice>> = {}
  for (const [id, value] of Object.entries(rawPaint)) {
    if (isFurniture(id) && typeof value === 'string' && (value === 'plain' || PAINT_BY_ID.has(value))) paint[id] = value as PaintChoice
  }
  let priceAdjust = typeof raw.priceAdjust === 'number' && Number.isFinite(raw.priceAdjust) ? Math.round(raw.priceAdjust) : 0
  const holds = new Set<string>(savedOwned)
  const rename = new Map<string, BaseFurnitureId>()
  const owned: FurnitureId[] = []
  for (const id of savedOwned) {
    const legacy = LEGACY_BY_ID.get(id)
    if (legacy && !holds.has(legacy.base)) {
      holds.add(legacy.base)
      rename.set(id, legacy.base)
      owned.push(legacy.base)
      paint[legacy.base] = paint[id] ?? legacy.paint
      delete paint[id]
      priceAdjust += legacy.price - BASE_BY_ID.get(legacy.base)!.price
    } else owned.push(id)
  }
  for (const id of Object.keys(paint) as FurnitureId[]) {
    if (!owned.includes(id) || (paint[id] === 'plain' && !isLegacyFurniture(id))) delete paint[id]
  }

  // 배치(두 층) — 옛 배치판이면 칸 번호를 옮긴다
  const at = (index: number): number => (oldGrid ? (index < OLD_CELLS ? migrateCell(index) : -1) : index)
  const rawPlaced = record(raw.placed)
  const rawUnder = record(raw.under)
  const rawPose = record(raw.pose)
  const seen = new Set<string>()
  const take = (value: unknown): HomeItemId | null => {
    if (typeof value !== 'string') return null
    const id = rename.get(value) ?? value
    if (seen.has(id)) return null
    // 꾸미기 아이템은 잃지 않으므로(해금은 누적) 집 아이템이면 남긴다
    if (!owned.includes(id as FurnitureId) && !isHomeDecor(id)) return null
    return id as HomeItemId
  }
  const placed: HomeState['placed'] = {}
  const under: HomeState['placed'] = {}
  const pose: HomeState['pose'] = {}
  for (const room of ROOMS) {
    const top: (HomeItemId | null)[] = Array.from({ length: CELLS }, () => null)
    const low: (HomeItemId | null)[] = Array.from({ length: CELLS }, () => null)
    const poses: (CellPose | null)[] = Array.from({ length: CELLS }, () => null)
    list(rawUnder[room.id]).forEach((value, index) => {
      const cell = at(index)
      const id = take(value)
      if (!id || !isFlat(id) || !fitsCell(id, cell) || low[cell]) return
      low[cell] = id; seen.add(id)
    })
    const rawPoses = list(rawPose[room.id])
    list(rawPlaced[room.id]).forEach((value, index) => {
      const cell = at(index)
      const id = take(value)
      if (!id || !fitsCell(id, cell)) return
      if (isFlat(id)) {
        if (low[cell]) return
        low[cell] = id
      } else {
        if (top[cell]) return
        top[cell] = id
        const shape = rawPoses[index] as { flip?: unknown } | null | undefined
        if (shape && typeof shape === 'object' && shape.flip === true) poses[cell] = { flip: true }
      }
      seen.add(id)
    })
    placed[room.id] = top
    if (low.some(Boolean)) under[room.id] = low
    if (poses.some(Boolean)) pose[room.id] = poses
  }

  // 벽지·바닥재
  const papers = [...new Set(list(raw.papers).filter((id): id is PaperId => typeof id === 'string' && isPaper(id)))]
  const style: Partial<Record<RoomId, RoomStyle>> = {}
  const rawStyle = record(raw.style)
  for (const room of ROOMS) {
    const value = record(rawStyle[room.id])
    const next: RoomStyle = {}
    if (typeof value.wall === 'string' && papers.includes(value.wall as PaperId) && paperOf(value.wall as PaperId).kind === 'wall') next.wall = value.wall as WallpaperId
    if (typeof value.floor === 'string' && papers.includes(value.floor as PaperId) && paperOf(value.floor as PaperId).kind === 'floor') next.floor = value.floor as FloorId
    if (next.wall || next.floor) style[room.id] = next
  }
  // 색 도감 — 가진 원래 가구의 고를 수 있는 색만, 색 목록 순서로
  const rawDex = record(raw.dex)
  const ownedBases = new Set<string>(owned.map(baseItem))
  const dex: Partial<Record<BaseFurnitureId, PaintId[]>> = {}
  for (const item of FURNITURE) {
    if (!ownedBases.has(item.id)) continue
    const saved = list(rawDex[item.id])
    const colors = paletteFor(item.id).filter(color => saved.includes(color))
    if (colors.length > 0) dex[item.id] = PAINT_COLORS.map(color => color.id).filter(color => colors.includes(color))
  }
  const missions = [...new Set(list(raw.missions).filter((id): id is RoomId => typeof id === 'string' && ROOM_IDS.has(id)))]
  const visitDay = typeof raw.visitDay === 'number' && Number.isFinite(raw.visitDay) ? raw.visitDay : undefined
  const switches = cleanSwitches(raw.switches)
  const album = cleanAlbum(raw.album)
  return {
    owned, placed, layout: HOME_LAYOUT,
    ...(Object.keys(under).length > 0 ? { under } : {}),
    ...(Object.keys(pose).length > 0 ? { pose } : {}),
    ...(Object.keys(paint).length > 0 ? { paint } : {}),
    ...(Object.keys(dex).length > 0 ? { dex } : {}),
    ...(papers.length > 0 ? { papers } : {}),
    ...(Object.keys(style).length > 0 ? { style } : {}),
    ...(missions.length > 0 ? { missions } : {}),
    ...(priceAdjust !== 0 ? { priceAdjust } : {}),
    ...(visitDay !== undefined ? { visitDay } : {}),
    ...(Object.keys(switches).length > 0 ? { switches } : {}),
    ...(album.length > 0 ? { album } : {}),
  }
}

/** 방 테마 — 그 방에서 완성한 세트(첫째)의 벽지 색·불빛. 없으면 null(기본 벽지). 고른 벽지가 있으면 벽은 그 벽지가 이긴다 */
export function roomTheme(home: HomeState, room: RoomId): FurnitureSet['id'] | null {
  return setProgress(home).find(item => item.done && item.room === room)?.set.id ?? null
}

export type CompanionAction = 'sleep' | 'sit' | 'listen' | 'read' | 'play' | 'look'
/** 동료가 설 바닥 칸 — col 은 바닥 줄 안의 열, row 는 1(뒤)·2(앞), face 는 바라보는 쪽 */
export interface PetPlace { cell: number; col: number; row: 1 | 2; depth: FloorDepth; face: 'left' | 'right' }
/** 가구 옆에서 하는 놀이 — target 은 쓰는 가구 칸, line 은 영어 한마디, caption 은 혼자 놀 때 말풍선(한국어) */
export interface CompanionSpot extends PetPlace { target: number; action: CompanionAction; line: string; caption: string }
export interface FurniturePlay { action: CompanionAction; line: string; caption: string }

/** 가구·집 꾸미기마다 동료가 하는 놀이와 영어 한마디(쉬운 문장). 꾸미기의 한국어 말풍선은 decorations 의 cheer 를 쓴다 */
const FURNITURE_PLAY: Partial<Record<HomeItemId, { action: CompanionAction; line: string; caption?: string }>> = {
  'cloud-bed': { action: 'sleep', line: 'I love my bed!', caption: '쿨쿨, 포근해' },
  'heart-chair': { action: 'sit', line: 'This chair is so soft!', caption: '푹신하다!' },
  'mini-piano': { action: 'listen', line: 'I can play the piano!', caption: '랄라, 피아노 소리' },
  'bookshelf': { action: 'read', line: 'I like to read books!', caption: '책 읽기 좋아!' },
  'study-desk': { action: 'read', line: 'I can study at my desk!', caption: '공부 시간이야' },
  'sun-rug': { action: 'play', line: 'My rug is so warm!', caption: '데굴데굴!' },
  'monstera': { action: 'look', line: 'My plant is so green!', caption: '잎이 반짝반짝' },
  'star-lamp-tall': { action: 'look', line: 'My lamp is so bright!', caption: '환하다!' },
  'toy-chest': { action: 'play', line: "Let's play with my toys!", caption: '장난감 놀이!' },
  'aquarium': { action: 'look', line: 'I can see the fish!', caption: '물고기 안녕!' },
  'moon-window': { action: 'look', line: 'I can see the moon!', caption: '달님 안녕!' },
  'word-globe': { action: 'play', line: "Let's spin the globe!", caption: '빙글빙글 지구본' },
  'star-lamp': { action: 'look', line: 'My lantern is so bright!' },
  'moon-lantern': { action: 'look', line: 'I like my moon lantern!' },
  'note-mobile': { action: 'listen', line: 'I can hear the music!' },
  'moon-bell': { action: 'listen', line: 'Ring, ring! I hear the bell!' },
  'ribbon-cushion': { action: 'sit', line: 'My cushion is so soft!' },
  'flower-pot': { action: 'look', line: 'What pretty flowers!' },
  'rainbow-mat': { action: 'play', line: 'I like my rainbow mat!' },
  'book-tower': { action: 'read', line: 'I have so many books!' },
  'treasure': { action: 'play', line: 'I found a treasure box!' },
}

/** 그 가구·꾸미기의 놀이 — 없으면 null */
export function furniturePlay(id: HomeItemId): FurniturePlay | null {
  const play = FURNITURE_PLAY[baseItem(id)]
  if (!play) return null
  return { action: play.action, line: play.line, caption: play.caption ?? DECORATIONS.find(item => item.id === id)?.cheer ?? '' }
}

/** 방 가로 위치(0~1) — play-home.css 의 줄 여백(벽 10%·바닥 뒤 12%·앞 3%)과 같은 비율로 칸 가운데를 잰다 */
function cellX(cell: number): number {
  const depth = cellDepth(cell)
  const col = cellCol(cell)
  if (depth === null) return 0.1 + ((col + 0.5) * 0.8) / WALL_COLS
  const inset = depth === 'back' ? 0.12 : 0.03
  return inset + ((col + 0.5) * (1 - 2 * inset)) / FLOOR_COLS
}
function petPlace(cell: number, face: 'left' | 'right'): PetPlace {
  const depth = cellDepth(cell) as FloorDepth
  return { cell, col: cellCol(cell), row: depth === 'back' ? 1 : 2, depth, face }
}
/** 동료가 설 수 있는 칸: 위층 가구가 없는 바닥 칸(러그·매트 위는 괜찮다) */
export function freeFloorCells(home: HomeState, room: RoomId): number[] {
  const cells = roomCells(home, room)
  return FLOOR_CELLS.filter(cell => !cells[cell])
}
/** 앞 줄 동료(키가 커서 뒤 줄 바닥까지 닿는다)와 다른 줄 가구가 겹치는 가로 거리 */
const OVERLAP_X = 0.11
/** 그 빈 칸에 섰을 때의 흠: 앞 줄이면 바로 뒤 줄 가구를 가린다(0.5 — 다른 자리가 없을 때만), 뒤 줄이면 앞 줄 가구에 가려진다(0.3) */
function standPenalty(cells: readonly (HomeItemId | null)[], cell: number): number {
  const depth = cellDepth(cell)
  const x = cellX(cell)
  const near = FLOOR_CELLS.some(other => cells[other] && cellDepth(other) !== depth && Math.abs(cellX(other) - x) < OVERLAP_X)
  return !near ? 0 : depth === 'front' ? 0.5 : 0.3
}
/** x(0~1)·깊이에 가장 가까운 빈 바닥 칸 — 다른 줄이면 멀게, 가구를 가리거나 가려지는 칸은 더 멀게 친다. 같으면 앞 번호 */
function nearestFree(home: HomeState, room: RoomId, x: number, depth: FloorDepth, avoid: number | null = null): number | null {
  const cells = roomCells(home, room)
  let best: number | null = null
  let bestScore = Infinity
  for (const cell of freeFloorCells(home, room)) {
    if (cell === avoid) continue
    const score = Math.abs(cellX(cell) - x) + (cellDepth(cell) === depth ? 0 : 0.2) + standPenalty(cells, cell)
    if (score < bestScore - 1e-9) { best = cell; bestScore = score }
  }
  return best
}

/** 가구를 쓰러 가는 자리: 그 가구 옆 빈 바닥 칸(러그만 깔린 칸이면 그 위). 벽 가구는 가까운 뒤 줄부터. 빈 칸이 없거나 놀이가 없으면 null */
export function companionUse(home: HomeState, room: RoomId, cell: number, layer: Layer = 'top'): CompanionSpot | null {
  const id = layer === 'top' ? roomCells(home, room)[cell] : roomUnder(home, room)[cell]
  const play = id ? furniturePlay(id) : null
  if (!play) return null
  const x = cellX(cell)
  const stand = nearestFree(home, room, x, cellDepth(cell) ?? 'back')
  if (stand === null) return null
  return { ...petPlace(stand, cellX(stand) - x > 1e-9 ? 'left' : 'right'), target: cell, ...play }
}

/** 동료가 혼자 찾아가 노는 자리 — 위층 가구 칸 순서대로, 옆에 빈 바닥 칸이 있는 것만 */
export function companionSpots(home: HomeState, room: RoomId): CompanionSpot[] {
  return roomCells(home, room).flatMap((id, cell) => {
    const spot = id ? companionUse(home, room, cell) : null
    return spot ? [spot] : []
  })
}

/** 쉬는 자리: 가구를 가리지도 가려지지도 않는 빈 바닥 칸(없으면 흠이 가장 적은 칸)을 앞 줄부터 차례로 돈다
 *  (seed 로 고른다 — 시계를 읽지 않는다). 방 가운데를 바라본다. 빈 칸이 없으면 null */
export function petRest(home: HomeState, room: RoomId, seed: number): PetPlace | null {
  const cells = roomCells(home, room)
  const all = freeFloorCells(home, room)
  if (all.length === 0) return null
  const least = Math.min(...all.map(cell => standPenalty(cells, cell)))
  const free = all.filter(cell => standPenalty(cells, cell) === least)
  const order = [...free.filter(cell => cellDepth(cell) === 'front'), ...free.filter(cell => cellDepth(cell) === 'back')]
  const cell = order[((Math.floor(seed) % order.length) + order.length) % order.length]
  return petPlace(cell, cellX(cell) > 0.5 ? 'left' : 'right')
}

/** 방 가운데 앞쪽에서 가장 가까운 빈 바닥 칸(미션 보상 동작 자리) */
export function petCenter(home: HomeState, room: RoomId): PetPlace | null {
  const cell = nearestFree(home, room, 0.5, 'front')
  return cell === null ? null : petPlace(cell, cellX(cell) > 0.5 ? 'left' : 'right')
}

/** 손님이 걸어 들어와 설 자리 — 들어준 가구 칸들(near) 가운데에서 가장 가까운 빈 바닥 칸(동료가 선 칸 avoid 는 뺀다).
 *  가구를 가리지 않는 빈 칸만 쓰고(freeFloorCells), 그 가구 쪽을 바라본다. 설 칸이 없으면 null */
export function guestSpot(home: HomeState, room: RoomId, near: readonly number[], avoid: number | null = null): PetPlace | null {
  const targets = near.filter(cell => Number.isInteger(cell) && cell >= 0 && cell < CELLS)
  if (targets.length === 0) return null
  const x = targets.reduce((sum, cell) => sum + cellX(cell), 0) / targets.length
  const cell = nearestFree(home, room, x, cellDepth(targets[0]) ?? 'back', avoid)
  return cell === null ? null : petPlace(cell, cellX(cell) - x > 1e-9 ? 'left' : 'right')
}

// ── 가구 쓰기 — 켜기·끄기, 낮·밤 하늘, 물고기, 건반, 지구본 ─────────────────────
// 놓인 가구를 누르면 그 가구를 쓴다(금화·성장 없음). 등·창문·수족관은 상태가 방마다 남고(switches — hub-sync 로 기기 사이를 맞춘다),
// 피아노·지구본은 누를 때만 움직인다. 쓸 때마다 짧은 영어 한마디(furnitureLine)를 들려준다.

/** light: 등(켜면 방 불빛이 따뜻해진다) · sky: 창문(낮 하늘 ↔ 밤하늘, 밤이면 방이 어두워진다) · fish: 수족관(켜면 물고기가 헤엄) · keys: 피아노 건반 4음 · spin: 지구본 돌기 */
export type FurnitureUse = 'light' | 'sky' | 'fish' | 'keys' | 'spin'
export type SwitchUse = 'light' | 'sky' | 'fish'
const FURNITURE_USE: Readonly<Record<string, FurnitureUse>> = {
  'star-lamp-tall': 'light', 'star-lamp': 'light', 'moon-lantern': 'light',
  'moon-window': 'sky', 'aquarium': 'fish', 'mini-piano': 'keys', 'word-globe': 'spin',
}
/** 그 가구의 쓰기(옛 색 가구는 원래 가구로) — 없으면 null */
export function furnitureUse(id: HomeItemId): FurnitureUse | null {
  return FURNITURE_USE[baseItem(id)] ?? null
}
/** 상태가 남는 쓰기인지(등·창문·수족관) */
export function isSwitchUse(use: FurnitureUse | null): use is SwitchUse {
  return use === 'light' || use === 'sky' || use === 'fish'
}
/** 켰는지 — 등은 켬, 창문은 밤하늘, 수족관은 헤엄. 저장값이 없으면 꺼짐(창문은 낮) */
export function furnitureOn(home: HomeState, room: RoomId, id: HomeItemId): boolean {
  return home.switches?.[room]?.[baseItem(id)] === true
}
/** 칸 위층 가구 켜기/끄기 — 켜 두는 가구가 아니거나 빈칸이면 그대로. 끈 것도 false 로 적는다(두 기기를 합칠 때 칸마다 맞추려고) */
export function toggleFurniture(home: HomeState, room: RoomId, cell: number): HomeState {
  const id = roomCells(home, room)[cell]
  if (!id || !isSwitchUse(furnitureUse(id))) return home
  const current = home.switches?.[room] ?? {}
  return { ...home, switches: { ...home.switches, [room]: { ...current, [baseItem(id)]: !furnitureOn(home, room, id) } } }
}
/** 방 불빛 — 지금 그 방에 놓인 것만 센다: 켠 등 수 · 밤하늘 창문이 있는지 · 헤엄치는 수족관이 있는지 */
export interface RoomLight { lamps: number; night: boolean; fish: boolean }
export function roomLight(home: HomeState, room: RoomId): RoomLight {
  const top = roomCells(home, room).filter((id): id is HomeItemId => !!id)
  const count = (use: SwitchUse) => top.filter(id => furnitureUse(id) === use && furnitureOn(home, room, id)).length
  return { lamps: count('light'), night: count('sky') > 0, fish: count('fish') > 0 }
}
/** 쓸 때 들려주는 영어 한마디(on: 쓴 뒤 상태) */
export function furnitureLine(use: FurnitureUse, on: boolean): string {
  if (use === 'light') return on ? 'Lights on!' : 'Lights off!'
  if (use === 'sky') return on ? 'Good night, moon!' : 'Good morning, sun!'
  if (use === 'fish') return on ? 'Swim, fish, swim!' : 'Sleep tight, fish!'
  if (use === 'keys') return "Let's play music!"
  return 'Round and round!'
}
/** 피아노 건반 4음 — 도·레·미·솔(Hz) */
export const PIANO_KEYS: readonly { en: string; ko: string; f: number }[] = [
  { en: 'C', ko: '도', f: 523.25 }, { en: 'D', ko: '레', f: 587.33 }, { en: 'E', ko: '미', f: 659.26 }, { en: 'G', ko: '솔', f: 783.99 },
]
/** 저장값 정리 — 아는 방·켜 두는 가구·참/거짓만 */
function cleanSwitches(saved: unknown): NonNullable<HomeState['switches']> {
  const raw = record(saved)
  const out: NonNullable<HomeState['switches']> = {}
  for (const room of ROOMS) {
    const value = record(raw[room.id])
    const next: Partial<Record<string, boolean>> = {}
    for (const [id, on] of Object.entries(value)) if (typeof on === 'boolean' && isSwitchUse(FURNITURE_USE[id] ?? null)) next[id] = on
    if (Object.keys(next).length > 0) out[room.id] = next
  }
  return out
}

// ── 영어 손님 주문 ─────────────────────────────────────────────

/** 손님이 바뀌는 묶음 — 사흘 */
export const VISITOR_ROUND_DAYS = 3
/** 손님 스티커가 올려 주는 아늑함 상한 */
export const VISITOR_COZY_MAX = 12
/** 저장하는 스티커 기록 수(최근 것부터) */
export const VISITOR_LOG_MAX = 120
/** 주문 단계 문턱(기억한 낱말 수, 누적·줄지 않음): 1 낱말 하나 · 2 낱말 둘 · 3 색 낱말까지 */
export const VISITOR_LEVEL_AT = [0, 40, 150] as const
export type VisitorLevel = 1 | 2 | 3
export const VISITOR_LEVEL_LABEL: Record<VisitorLevel, string> = { 1: '가구 낱말 하나', 2: '가구 낱말 둘', 3: '색 낱말까지' }

export interface VisitorGuest { id: CompanionId; /** 한국어 이름 */ name: string; /** 영어로 부르는 이름 */ en: string; /** 원화(/kids/<art>-3.webp) */ art: string }
/** 주문한 것 하나 — color 가 있으면 그 색으로 칠한 것이어야 한다 */
export interface VisitorWant { id: BaseFurnitureId; color: PaintId | null; /** 영어("blue lamp") */ en: string; /** 한국어("파란색 별 스탠드") */ name: string }
/** 자리 낱말 — in 은 "in the corner"(바닥 줄 맨 끝 칸) */
export type SpotRelation = 'on' | 'under' | 'next to' | 'in'
/** 자리 주문: item 을 anchor 기준 relation 자리에 놓는다(in 은 anchor 없음) */
export interface VisitorSpot {
  item: BaseFurnitureId
  relation: SpotRelation
  anchor: BaseFurnitureId | null
  /** 영어 자리 말("next to the bed") */
  en: string
  /** 한국어 자리 말("구름 침대 옆") */
  ko: string
}
export interface VisitorRequest {
  round: number
  room: RoomId
  guest: VisitorGuest
  /** items: 가구 낱말 주문 · place: 자리 낱말 주문(spot) */
  kind: 'items' | 'place'
  /** 자리 주문일 때만 */
  spot: VisitorSpot | null
  level: VisitorLevel
  wants: VisitorWant[]
  /** 손님이 하는 영어 주문 전체(인사 + 주문) */
  line: string
  /** 뜻(다 들어준 뒤·글자 보기에서만 보인다) */
  ko: string
  /** 들어줬을 때 손님의 영어 한마디 */
  thanks: string
  /** 앞선 묶음에서 이 손님에게 받은 스티커 수(다시 온 손님이면 1 이상) */
  returning: number
  /** 이 손님이 좋아하는 색 — 지난번 색 주문에서 이어진다 */
  favorite: PaintId
}
export interface VisitorSticker { round: number; room: RoomId; guest: CompanionId; items: BaseFurnitureId[]; color: PaintId | null }

/** 손님 — 원화가 있는 동료(영어 드래곤은 집 주인 쪽이라 뺀다). 집 주인 동료는 visitorRequest 에서 뺀다 */
const GUESTS: readonly VisitorGuest[] = COMPANIONS.filter(item => item.hasArt && item.id !== 'dragon')
  .map(item => ({ id: item.id, name: item.name, en: item.id[0].toUpperCase() + item.id.slice(1), art: item.art }))
const GUEST_BY_ID = new Map<string, VisitorGuest>(GUESTS.map(item => [item.id, item]))
const ROOM_ORDER: readonly RoomId[] = ROOMS.map(room => room.id)

const vmod = (value: number, n: number) => ((value % n) + n) % n
const vday = (day: number) => (Number.isFinite(day) ? Math.floor(day) : 0)
function vseed(text: string): number {
  let hash = 0
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash
}

/** 손님 묶음 번호(사흘마다 하나) */
export function visitorRound(day: number): number {
  return Math.floor(vday(day) / VISITOR_ROUND_DAYS)
}
/** 기억한 낱말 수 → 주문 단계 */
export function visitorLevel(learned: number): VisitorLevel {
  const n = Number.isFinite(learned) ? learned : 0
  return n >= VISITOR_LEVEL_AT[2] ? 3 : n >= VISITOR_LEVEL_AT[1] ? 2 : 1
}
export function visitorGuest(id: CompanionId): VisitorGuest | null {
  return GUEST_BY_ID.get(id) ?? null
}

const STICKER_TOKEN = /^(\d{1,7}):([a-z]{1,20}):([a-z]{1,20}):([a-z+-]{1,80}):([a-z]{1,10})$/

/** 기록 한 줄 → 스티커. 모르는 방·손님·가구·색이면 null */
function parseSticker(token: string): VisitorSticker | null {
  const match = STICKER_TOKEN.exec(token)
  if (!match) return null
  const [, round, room, guest, items, color] = match
  if (!ROOM_ORDER.includes(room as RoomId) || !GUEST_BY_ID.has(guest)) return null
  const ids = items.split('+')
  if (ids.length > 2 || new Set(ids).size !== ids.length || !ids.every(id => BASE_BY_ID.has(id))) return null
  if (color !== 'none' && !PAINT_BY_ID.has(color)) return null
  return { round: Number(round), room: room as RoomId, guest: guest as CompanionId, items: ids as BaseFurnitureId[], color: color === 'none' ? null : color as PaintId }
}

/** 주문 → 기록 한 줄(`묶음:방:손님:가구+가구:색`) — 자리 주문은 놓을 가구+기준 가구 */
export function visitorToken(request: VisitorRequest): string {
  const color = request.wants.find(want => want.color)?.color ?? 'none'
  const items = request.spot ? [request.spot.item, ...(request.spot.anchor ? [request.spot.anchor] : [])] : request.wants.map(want => want.id)
  return `${request.round}:${request.room}:${request.guest.id}:${items.join('+')}:${color}`
}

/** 저장값 정리 — 모양이 맞는 줄만, 같은 묶음·방은 하나만(hub-sync 합치기로 같은 줄이 겹쳐 와도 한 장), 묶음 순서, 최근 VISITOR_LOG_MAX 장 */
export function cleanVisitorLog(saved: unknown): string[] {
  if (!Array.isArray(saved)) return []
  const slots = new Set<string>()
  const out: { token: string; round: number }[] = []
  for (const entry of saved) {
    if (typeof entry !== 'string') continue
    const sticker = parseSticker(entry)
    if (!sticker) continue
    const slot = `${sticker.round}:${sticker.room}`
    if (slots.has(slot)) continue
    slots.add(slot)
    out.push({ token: entry, round: sticker.round })
  }
  return out.sort((a, b) => a.round - b.round).slice(-VISITOR_LOG_MAX).map(entry => entry.token)
}
/** 받은 손님 스티커(정리한 뒤) */
export function visitorStickers(log: readonly unknown[]): VisitorSticker[] {
  return cleanVisitorLog([...log]).map(token => parseSticker(token)!)
}

/** 손님이 좋아하는 색 — 지난 색 주문(가장 최근)에서 이어지고, 없으면 손님마다 정해진 색 */
function favoriteOf(guest: CompanionId, history: readonly VisitorSticker[]): PaintId {
  for (let index = history.length - 1; index >= 0; index--) {
    const sticker = history[index]
    if (sticker.guest === guest && sticker.color) return sticker.color
  }
  return PAINT_COLORS[vseed(guest) % PAINT_COLORS.length].id
}

const article = (phrase: string) => `${/^[aeiou]/i.test(phrase) ? 'an' : 'a'} ${phrase}`
const ONE_ORDER: readonly ((a: string) => string)[] = [
  a => `I want ${a}.`,
  a => `Can I have ${a}, please?`,
  a => `Please put ${a} in the room.`,
]
const TWO_ORDER: readonly ((a: string, b: string) => string)[] = [
  (a, b) => `I want a cozy corner with ${a} and ${b}.`,
  (a, b) => `Can I have ${a} and ${b}, please?`,
  (a, b) => `Please put ${a} and ${b} in the room.`,
]
const THANKS: readonly string[] = ['Thank you! I love it!', 'Wow, so cozy! Thank you!', 'It is perfect! Thank you!']

/**
 * 이 방·이 묶음의 손님 주문(무작위 없음). 그 방이 열렸는지는 부르는 쪽이 본다.
 * - 손님: 묶음·방·지난 스티커 수로 정한다(지난 묶음 기록만 써서, 이번 스티커를 받아도 손님·주문이 바뀌지 않는다). 집 주인 동료(host)는 손님이 아니다.
 * - 낱말: 아이가 가진 가구(원래 가구 기준, 목록 순서)에서 고른다. 다시 온 손님은 지난번 주문한 가구를 되도록 피한다.
 * - 단계: learned(기억한 낱말 수)로 1개 → 2개 → 하나에 색 낱말. 색은 손님이 좋아하는 색(칠할 수 있으면), 아니면 그 가구에 칠할 수 있는 색.
 * - log: 받은 스티커 기록. 가구가 하나도 없으면 손님이 오지 않는다(null).
 * - met: 아이가 이미 만난 동료 id(availableCompanions). 넘기면 그 동료만 손님으로 온다 — 아직 못 만난 동료를 미리 보여 주지 않는다.
 *   만난 손님 후보가 없으면 손님이 오지 않는다(null). null 이면 거르지 않는다(옛 호출).
 */
export function visitorRequest(day: number, room: RoomId, home: HomeState, learned: number, log: readonly unknown[] = [], host: CompanionId | null = null, met: readonly string[] | null = null): VisitorRequest | null {
  const round = visitorRound(day)
  const pool = FURNITURE.filter(item => home.owned.some(id => baseItem(id) === item.id)).map(item => item.id)
  if (pool.length === 0) return null
  const guests = GUESTS.filter(item => item.id !== host && (met === null || met.includes(item.id)))
  if (guests.length === 0) return null
  const history = visitorStickers(log).filter(sticker => sticker.round < round)
  const roomSeed = ROOM_ORDER.indexOf(room) * 7
  const guest = guests[vmod(round * 3 + roomSeed + history.length, guests.length)]
  const mine = history.filter(sticker => sticker.guest === guest.id)
  const returning = mine.length
  const favorite = favoriteOf(guest.id, history)
  const level = visitorLevel(learned)
  const last = mine[mine.length - 1]?.items ?? []
  const thanks = THANKS[vmod(round + vseed(guest.id), THANKS.length)]
  // 두 묶음씩 번갈아(방마다 엇갈려) 자리 주문 — 놓을 수 있는 가구가 있을 때만. 묶음 홀짝과 엮지 않아 어느 손님이든 두 가지 주문을 다 한다
  const roomIndex = ROOM_ORDER.indexOf(room)
  if (vmod(Math.floor(round / 2) + roomIndex, 2) === 1) {
    // 자리 주문 차례 번호(그 방에서 몇 번째 자리 주문인지)로 자리 낱말을 돌린다
    const turn = Math.floor(round / 4) * 2 + vmod(round, 2)
    const spot = pickSpot(pool, turn + roomSeed + history.length, round * 5 + roomSeed + history.length * 3 + vseed(guest.id), last)
    if (spot) {
      const info = BASE_BY_ID.get(spot.item)!
      const greet = returning === 0 ? `Hi, I'm ${guest.en}!` : `Hi again, it's ${guest.en}!`
      const order = PLACE_ORDER[vmod(round + roomSeed + history.length, PLACE_ORDER.length)](info.en, spot.en)
      const verb = spot.relation === 'under' ? '깔아' : '놓아'
      const ko = `${eul(info.name)} ${spot.ko}에 ${verb} 주세요`
      return {
        round, room, guest, kind: 'place', spot, level,
        wants: [{ id: spot.item, color: null, en: info.en, name: info.name }],
        line: `${greet} ${order}`, ko, thanks, returning, favorite,
      }
    }
  }
  const need = Math.min(level === 1 ? 1 : 2, pool.length)
  const fresh = pool.filter(id => !last.includes(id))
  const candidates = fresh.length >= need ? fresh : pool
  const start = vmod(round * 5 + roomSeed + history.length * 3 + vseed(guest.id), candidates.length)
  const ids = Array.from({ length: need }, (_, index) => candidates[(start + index) % candidates.length])
  const wants: VisitorWant[] = ids.map((id, index) => {
    const info = BASE_BY_ID.get(id)!
    let color: PaintId | null = null
    if (level === 3 && index === 0) {
      const palette = paletteFor(id)
      if (palette.length > 0) color = palette.includes(favorite) ? favorite : palette[vmod(round + vseed(guest.id), palette.length)]
    }
    return { id, color, en: color ? `${color} ${info.en}` : info.en, name: color ? `${paintColor(color).ko} ${info.name}` : info.name }
  })
  const pick = vmod(round + roomSeed + history.length, ONE_ORDER.length)
  const order = wants.length === 1 ? ONE_ORDER[pick](article(wants[0].en)) : TWO_ORDER[pick](article(wants[0].en), article(wants[1].en))
  const colored = wants.find(want => want.color)?.color ?? null
  const greet = returning === 0 ? `Hi, I'm ${guest.en}!` : `Hi again, it's ${guest.en}!${colored === favorite ? ` I still love ${favorite}.` : ''}`
  const ko = wants.length === 1
    ? `${eul(wants[0].name)} 놓아 주세요`
    : `${wants[0].name}${josa(wants[0].name, '과', '와')} ${eul(wants[1].name)} 놓아 주세요`
  return { round, room, guest, kind: 'items', spot: null, level, wants, line: `${greet} ${order}`, ko, thanks, returning, favorite }
}

const PLACE_ORDER: readonly ((item: string, spot: string) => string)[] = [
  (item, spot) => `Please put the ${item} ${spot}.`,
  (item, spot) => `Can you put the ${item} ${spot}?`,
]
const RELATION_ORDER: readonly SpotRelation[] = ['on', 'next to', 'under', 'in']
const RELATION_KO: Record<SpotRelation, string> = { on: '위', under: '아래', 'next to': '옆', in: '구석' }

/** 서 있는 바닥 가구(러그·벽걸이 빼고) */
function standsOnFloor(id: BaseFurnitureId): boolean {
  const info = BASE_BY_ID.get(id)
  return !!info && info.surface === 'floor' && !info.flat
}

/** 자리 주문 고르기 — 가진 가구(pool)로 만들 수 있는 자리 낱말 중 하나(relSeed 로 낱말, pickSeed 로 가구). 지난번 놓은 가구(last)는 되도록 피한다 */
function pickSpot(pool: readonly BaseFurnitureId[], relSeed: number, pickSeed: number, last: readonly BaseFurnitureId[]): VisitorSpot | null {
  const floor = pool.filter(standsOnFloor)
  const rugs = pool.filter(id => !!BASE_BY_ID.get(id)?.flat)
  const options: Record<SpotRelation, [BaseFurnitureId, BaseFurnitureId | null][]> = {
    on: rugs.flatMap(rug => floor.map(item => [item, rug] as [BaseFurnitureId, BaseFurnitureId])),
    under: rugs.flatMap(rug => floor.map(item => [rug, item] as [BaseFurnitureId, BaseFurnitureId])),
    'next to': floor.flatMap(item => floor.filter(other => other !== item).map(other => [item, other] as [BaseFurnitureId, BaseFurnitureId])),
    in: floor.map(item => [item, null] as [BaseFurnitureId, null]),
  }
  const feasible = RELATION_ORDER.filter(relation => options[relation].length > 0)
  if (feasible.length === 0) return null
  const relation = feasible[vmod(relSeed, feasible.length)]
  const all = options[relation]
  const fresh = all.filter(([item]) => !last.includes(item))
  const list = fresh.length > 0 ? fresh : all
  const [item, anchor] = list[vmod(pickSeed, list.length)]
  const anchorInfo = anchor ? BASE_BY_ID.get(anchor)! : null
  return {
    item, relation, anchor,
    en: anchorInfo ? `${relation} the ${anchorInfo.en}` : 'in the corner',
    ko: anchorInfo ? `${anchorInfo.name} ${RELATION_KO[relation]}` : '방 구석',
  }
}

/**
 * 자리 판정(칸 좌표로만) — 맞으면 관련 칸 번호들, 아니면 null. 그 방 안에서만 본다(옛 색 가구는 원래 가구로 친다).
 * - on: item 이 위층에 놓인 바닥 칸의 아래층에 anchor(러그)가 깔려 있다
 * - under: item(러그)이 깔린 칸의 위층에 anchor 가 놓여 있다
 * - next to: item 과 anchor 가 같은 바닥 줄(뒤/앞)에서 바로 옆 칸(열 차이 1)
 * - in: item 이 바닥 줄의 맨 끝 칸(첫 열 또는 마지막 열) — "in the corner"
 */
export function spotMatch(home: HomeState, room: RoomId, spot: Pick<VisitorSpot, 'item' | 'relation' | 'anchor'>): number[] | null {
  const top = roomCells(home, room)
  const low = roomUnder(home, room)
  const is = (id: HomeItemId | null, want: BaseFurnitureId | null) => !!id && !!want && baseItem(id) === want
  for (const cell of FLOOR_CELLS) {
    if (spot.relation === 'on' && is(top[cell], spot.item) && is(low[cell], spot.anchor)) return [cell]
    if (spot.relation === 'under' && is(low[cell], spot.item) && is(top[cell], spot.anchor)) return [cell]
    if (spot.relation === 'in' && is(top[cell], spot.item) && (cellCol(cell) === 0 || cellCol(cell) === FLOOR_COLS - 1)) return [cell]
    if (spot.relation === 'next to' && is(top[cell], spot.item)) {
      const near = FLOOR_CELLS.find(other => is(top[other], spot.anchor) && cellDepth(other) === cellDepth(cell) && Math.abs(cellCol(other) - cellCol(cell)) === 1)
      if (near !== undefined) return [cell, near]
    }
  }
  return null
}

export interface VisitorStatus { have: boolean[]; done: boolean }
/** 주문한 것이 그 방에 있는지(두 층·옛 색 가구 포함, 색 주문은 그 색으로 칠한 것만). 자리 주문은 그 자리에 놓였는지 */
export function visitorStatus(home: HomeState, request: VisitorRequest): VisitorStatus {
  if (request.spot) {
    const ok = spotMatch(home, request.room, request.spot) !== null
    return { have: [ok], done: ok }
  }
  const items = roomItems(home, request.room)
  const have = request.wants.map(want => items.some(id => baseItem(id) === want.id && (!want.color || homeItemPaint(id, home) === want.color)))
  return { have, done: have.every(Boolean) }
}

/** 이 묶음·이 방의 스티커를 이미 받았는지 */
export function hasVisitorSticker(log: readonly unknown[], request: VisitorRequest): boolean {
  return visitorStickers(log).some(sticker => sticker.round === request.round && sticker.room === request.room)
}
/** 스티커 붙이기 — 이미 받았으면 정리한 기록 그대로 */
export function addVisitorSticker(log: readonly unknown[], request: VisitorRequest): string[] {
  if (hasVisitorSticker(log, request)) return cleanVisitorLog([...log])
  return cleanVisitorLog([...log, visitorToken(request)])
}

export interface VisitorAlbumItem { guest: VisitorGuest; count: number; favorite: PaintId }
/** 손님 스티커 앨범 — 손님마다 받은 수와 좋아하는 색(처음 받은 순서) */
export function visitorAlbum(log: readonly unknown[]): VisitorAlbumItem[] {
  const stickers = visitorStickers(log)
  const order: CompanionId[] = []
  for (const sticker of stickers) if (!order.includes(sticker.guest)) order.push(sticker.guest)
  return order.map(id => ({ guest: GUEST_BY_ID.get(id)!, count: stickers.filter(sticker => sticker.guest === id).length, favorite: favoriteOf(id, stickers) }))
}

// ── 집 사진(집 자랑) ─────────────────────────────────────────────
// 「사진 찍기」는 지금 방 배치(칸·가구·칠한 색·뒤집기·벽지·바닥재·켠 가구)를 데이터로 남긴다 — 이미지 파일을 만들지 않고
// 작은 방으로 다시 그린다(snapshotHome). 최근 HOME_ALBUM_MAX 장, 보호자 화면에서도 같은 기록을 읽는다. 다른 아이와 비교·공유하지 않는다.

export const HOME_ALBUM_MAX = 6
/** 사진 속 한 칸: [칸, 아이템, 칠한 색('' 이면 처음 색), 표지(1 좌우 뒤집기 · 2 아래층 러그·매트)] */
export type SnapItem = [number, HomeItemId, PaintId | '', number]
export interface HomeSnapshot {
  /** 같은 사진을 두 번 세지 않는 표지 — 날 번호·방·배치로 정한다(두 기기에서 합쳐 와도 한 장) */
  id: string
  /** 찍은 날 번호(정렬용) */
  day: number
  /** 찍을 때까지 논 날 수(「논 날 n일째」) */
  played: number
  room: RoomId
  wall?: WallpaperId
  floor?: FloorId
  theme?: FurnitureSet['id']
  items: SnapItem[]
  /** 켜 둔 가구(등·밤하늘 창문·헤엄치는 수족관) */
  on?: string[]
}

const SNAP_ID = /^-?\d{1,9}:[a-z]{1,20}:[0-9a-z]{1,13}$/

/** 지금 방의 사진 — 빈 방이면 null */
export function snapshotOf(home: HomeState, room: RoomId, day: number, played = 0): HomeSnapshot | null {
  const top = roomCells(home, room)
  const low = roomUnder(home, room)
  const items: SnapItem[] = []
  top.forEach((id, cell) => { if (id) items.push([cell, id, homeItemPaint(id, home) ?? '', cellPose(home, room, cell).flip ? 1 : 0]) })
  low.forEach((id, cell) => { if (id) items.push([cell, id, homeItemPaint(id, home) ?? '', 2]) })
  if (items.length === 0) return null
  const style = roomStyle(home, room)
  const theme = roomTheme(home, room)
  const on = [...new Set(top.filter((id): id is HomeItemId => !!id && isSwitchUse(furnitureUse(id)) && furnitureOn(home, room, id)).map(id => baseItem(id) as string))]
  const at = vday(day)
  const id = `${at}:${room}:${vseed(JSON.stringify([style.wall ?? '', style.floor ?? '', theme ?? '', items, on])).toString(36)}`
  return {
    id, day: at, played: Number.isFinite(played) ? Math.max(0, Math.floor(played)) : 0, room,
    ...(style.wall ? { wall: style.wall } : {}), ...(style.floor ? { floor: style.floor } : {}), ...(theme ? { theme } : {}),
    items, ...(on.length > 0 ? { on } : {}),
  }
}

/** 사진 찍기 — 빈 방이거나 이미 찍은 모습(같은 날·같은 배치)이면 그대로. 최근 HOME_ALBUM_MAX 장만 남긴다 */
export function takeSnapshot(home: HomeState, room: RoomId, day: number, played = 0): HomeState {
  const shot = snapshotOf(home, room, day, played)
  if (!shot || (home.album ?? []).some(item => item.id === shot.id)) return home
  return { ...home, album: cleanAlbum([...(home.album ?? []), shot]) }
}

/** 앨범 — 최근 사진부터 */
export function homeAlbum(home: HomeState): HomeSnapshot[] {
  return [...(home.album ?? [])].reverse()
}

/** 사진을 다시 그릴 집 상태(그 방 한 칸짜리) — 방 그리기 함수(roomCells·cellPose·homeItemHue·furnitureOn)를 그대로 쓴다 */
export function snapshotHome(shot: HomeSnapshot): HomeState {
  const top: (HomeItemId | null)[] = Array.from({ length: CELLS }, () => null)
  const low: (HomeItemId | null)[] = Array.from({ length: CELLS }, () => null)
  const pose: (CellPose | null)[] = Array.from({ length: CELLS }, () => null)
  const paint: Partial<Record<FurnitureId, PaintChoice>> = {}
  const owned: FurnitureId[] = []
  for (const [cell, id, color, flags] of shot.items) {
    if (flags & 2) low[cell] = id
    else { top[cell] = id; if (flags & 1) pose[cell] = { flip: true } }
    if (isFurniture(id)) { owned.push(id); if (color) paint[id] = color }
  }
  const style: RoomStyle = { ...(shot.wall ? { wall: shot.wall } : {}), ...(shot.floor ? { floor: shot.floor } : {}) }
  return {
    owned, layout: HOME_LAYOUT, placed: { [shot.room]: top },
    ...(low.some(Boolean) ? { under: { [shot.room]: low } } : {}),
    ...(pose.some(Boolean) ? { pose: { [shot.room]: pose } } : {}),
    ...(Object.keys(paint).length > 0 ? { paint } : {}),
    ...(style.wall || style.floor ? { style: { [shot.room]: style } } : {}),
    ...(shot.on?.length ? { switches: { [shot.room]: Object.fromEntries(shot.on.map(id => [id, true])) } } : {}),
  }
}

/** 사진 한 장 정리 — 모양이 어긋난 칸은 빼고, 남은 칸이 없으면 null */
function cleanSnapshot(saved: unknown): HomeSnapshot | null {
  const raw = record(saved)
  if (typeof raw.id !== 'string' || !SNAP_ID.test(raw.id) || typeof raw.room !== 'string' || !ROOM_IDS.has(raw.room)) return null
  if (typeof raw.day !== 'number' || !Number.isFinite(raw.day)) return null
  const room = raw.room as RoomId
  const taken = new Set<string>()
  const items: SnapItem[] = []
  for (const entry of list(raw.items)) {
    if (!Array.isArray(entry) || entry.length !== 4) continue
    const [cell, id, color, flags] = entry as unknown[]
    if (typeof cell !== 'number' || !Number.isInteger(cell) || typeof id !== 'string' || typeof flags !== 'number' || !Number.isInteger(flags) || flags < 0 || flags > 3) continue
    if (!(isFurniture(id) || isHomeDecor(id)) || !fitsCell(id, cell)) continue
    const under = (flags & 2) === 2
    if (under !== isFlat(id) || (under && (flags & 1))) continue
    const slot = `${cell}:${under ? 'u' : 't'}`
    if (taken.has(slot) || taken.has(id)) continue
    const paint: PaintId | '' = typeof color === 'string' && PAINT_BY_ID.has(color) && isFurniture(id) ? color as PaintId : ''
    taken.add(slot); taken.add(id)
    items.push([cell, id, paint, flags])
  }
  if (items.length === 0) return null
  const wall = typeof raw.wall === 'string' && isPaper(raw.wall) && paperOf(raw.wall).kind === 'wall' ? raw.wall as WallpaperId : undefined
  const floor = typeof raw.floor === 'string' && isPaper(raw.floor) && paperOf(raw.floor).kind === 'floor' ? raw.floor as FloorId : undefined
  const theme = FURNITURE_SETS.find(set => set.id === raw.theme)?.id
  const on = [...new Set(list(raw.on).filter((id): id is string => typeof id === 'string' && isSwitchUse(FURNITURE_USE[id] ?? null)))]
  const played = typeof raw.played === 'number' && Number.isFinite(raw.played) ? Math.max(0, Math.floor(raw.played)) : 0
  return {
    id: raw.id, day: Math.floor(raw.day), played, room,
    ...(wall ? { wall } : {}), ...(floor ? { floor } : {}), ...(theme ? { theme } : {}),
    items, ...(on.length > 0 ? { on } : {}),
  }
}

/** 앨범 저장값 정리 — 모양이 맞는 사진만, 같은 표지는 한 장(hub-sync 로 두 기기 사진이 겹쳐 와도), 찍은 날 순서, 최근 HOME_ALBUM_MAX 장. 여러 번 해도 같다 */
export function cleanAlbum(saved: unknown): HomeSnapshot[] {
  const seen = new Set<string>()
  const out: HomeSnapshot[] = []
  for (const entry of list(saved)) {
    const shot = cleanSnapshot(entry)
    if (!shot || seen.has(shot.id)) continue
    seen.add(shot.id)
    out.push(shot)
  }
  // 같은 날 사진은 찍은(저장된) 순서 그대로 — 정렬은 안정적이다
  return out.sort((a, b) => a.day - b.day).slice(-HOME_ALBUM_MAX)
}
