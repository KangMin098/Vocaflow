// apps/web/src/lib/play-content/garden.ts
// 정원 가꾸기 — 금화로 씨앗을 사서 밭에 심으면, 심은 뒤 실제로 논 날(growth.playDays 증가분)만큼 4단계로 자란다.
// 시들거나 잃는 것은 없다 — 쉬어도 그대로 기다린다. 다 자라면 거둬서 금화를 받고 꽃을 꽃병에 모은다.
// 경제(2026-12-12): 별 1 꽃은 거둔 금화 + 시장 판 값 = 씨앗값(본전), 별 2 는 조금 더, 별 3(영어로 논 날 물을 준 꽃)만
// 씨앗값보다 확실히 이득이다(gain). 씨앗마다 자라는 기간과 이득이 달라 무엇을 심을지 고를 이유가 생긴다.
// 거둘 때 받은 금화 중 씨앗값까지는 refunded, 넘는 몫은 earned 로 따로 쌓는다(옛 저장값은 earned 0).
// 정원 꾸미기 줄(4칸)에는 정원 아이템(decorations.ts place 'garden')을 놓는다 — 가진 목록은 인자로 받는다.
// 물 주기: 밭마다 하루(일 번호) 한 번. 물만으로는 자라지 않는다 — 논 날에 준 물만 품질 점수가 되어 별(1~3)로 남는다.
// 물을 거른 날은 아무것도 잃지 않는다.
// 색 교배(2026-12-12, 뽑기 아님): 별 3 꽃이 다 핀 이웃 밭 두 칸이 규칙표(HYBRIDS)의 짝이면, 둘 다 핀 다음 논 날
// 옆 빈 밭에 정해진 「새 색」 꽃 새싹이 돋는다(빨강 + 노랑 = 주황). 확률은 없다. 논 날(영어로 논 날)에만 진행된다.
// 새 색 꽃은 씨앗값이 없고 금화·꽃병·시장과 섞이지 않는다 — 거두면 꽃 도감(book)에 모인다.
// 밭 확장: 영어로 논 날 이정표(GARDEN_EXPANSIONS)에 따라 6 → 9 → 12칸. 저장 배열은 늘 12칸(열리지 않은 칸은 null).
// 격자: 6·9칸은 3열, 12칸은 4열(앞 9칸 자리는 그대로, 10~12번이 넷째 열). 이웃 판정(plotNeighbors)과 화면이 plotCell 하나를 같이 쓴다.
// 기능별 꽃(2026-12-12): 꽃마다 키우는 기능(듣기·말하기·읽기·쓰기)이 하나 있다. 자라는 양 = 심은 뒤 논 날 수 + 「그 기능 놀이를 한 날」 수.
// 그 기능 놀이를 한 날은 그날의 기록(growth.skills[skill].today)으로만 판정한다 — 지난 날짜별 기능 기록은 없으므로 추측하지 않고,
// 그날 정원이 확인한 날만 밭에 boost 로 적는다(하루 한 번). 다다른 단계는 peak 로 적어 두어 논 날 수가 줄어든 기록이 와도 거꾸로 가지 않는다.
// 날씨(뽑기 아님): 일 번호로 정해지는 그날 날씨(맑음·비·눈·바람). 날씨 영어 낱말을 듣고 그림을 맞히면 그날 자라는 밭에 물이 저절로 뿌려진다.
// 낱말 팻말(2026-12-13): 밭마다 이 아이가 기억한 낱말 팻말(sign)을 꽂는다. 물을 줄 때 그 낱말을 듣고 그림을 고른다(첫 응답 하나만).
// 맞히면 그날 날짜('YYYY-MM-DD')를 밭의 signDays 에 적고 물 품질 점수가 오른다. 틀려도 물은 주지만 별 진척은 없다(벌칙 없음).
// 별 3(최고 등급)은 서로 다른 두 날에 팻말을 맞혀야 열린다(같은 날 되풀이는 하루로 센다 — 간격 학습).
// 팻말 규칙은 화면에서 심은 밭(signDays 가 있는 밭)에만 적용한다 — 옛 저장값(signDays 없음)의 밭은 옛 별 규칙 그대로 둔다.
// 순수 함수만 둔다 — 논 날 수·일 번호는 인자로 받는다(시계를 읽지 않는다).

import { DECORATIONS, type DecorationId } from './decorations'
import { SKILLS, type Skill } from './growth'

export type SeedId = 'daisy' | 'tulip' | 'sunflower' | 'lavender' | 'rose' | 'starbell'

/** 기능 이름(한국어) — 정원의 밭·화단·씨앗 카드가 같은 낱말을 쓴다 */
export const GARDEN_SKILL_NAME: Record<Skill, string> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기' }

export interface Seed {
  id: SeedId
  name: string
  flower: string
  /** 꽃의 영어 이름(듣기 버튼으로 들려준다) */
  english: string
  /** 이 꽃을 키우는 기능 — 그 기능 놀이를 한 논 날은 한 칸 더 자란다 */
  skill: Skill
  price: number
  /** 한 단계 자라는 데 필요한 논 날 수 */
  daysPerStage: number
  /** 시장에서 한 송이 팔 때 받는 금화(고정 — 지난 판매도 이 값으로 다시 센다) */
  sell: number
  /** 별 3 꽃 한 송이의 이득(거둔 금화 + 판 값 − 씨앗값) */
  gain: number
  /** 꽃잎 색(CSS) */
  color: string
}

// 자라는 기간(논 날) · 별 3 이득: 데이지 3일 +3(가장 싸다) · 튤립 3일 +5(짧고 알차다) · 해바라기 6일 +8 ·
// 라벤더 6일 +9 · 장미 9일 +14 · 별방울꽃 12일 +22(가장 크다, 물을 8번 줘야 별 3). daysPerStage 는 옛 저장값과 같게 둔다.
// 기능: 싼 씨앗 넷(데이지 듣기 · 튤립 말하기 · 해바라기 읽기 · 라벤더 쓰기)이 네 기능을 하나씩 맡아 처음부터 네 화단을 다 키울 수 있다.
// 장미는 말하기, 별방울꽃(종소리)은 듣기.
export const SEEDS: readonly Seed[] = [
  { id: 'daisy', name: '데이지 씨앗', flower: '데이지', english: 'daisy', skill: 'listen', price: 6, daysPerStage: 1, sell: 1, gain: 3, color: '#f4f1e6' },
  { id: 'tulip', name: '튤립 알뿌리', flower: '튤립', english: 'tulip', skill: 'speak', price: 10, daysPerStage: 1, sell: 2, gain: 5, color: '#e0566b' },
  { id: 'sunflower', name: '해바라기 씨앗', flower: '해바라기', english: 'sunflower', skill: 'read', price: 14, daysPerStage: 2, sell: 3, gain: 8, color: '#f2b632' },
  { id: 'lavender', name: '라벤더 씨앗', flower: '라벤더', english: 'lavender', skill: 'write', price: 18, daysPerStage: 2, sell: 4, gain: 9, color: '#9a7fd1' },
  { id: 'rose', name: '장미 묘목', flower: '장미', english: 'rose', skill: 'speak', price: 24, daysPerStage: 3, sell: 6, gain: 14, color: '#c8324a' },
  { id: 'starbell', name: '별방울꽃 씨앗', flower: '별방울꽃', english: 'bluebell', skill: 'listen', price: 36, daysPerStage: 4, sell: 10, gain: 22, color: '#6fb6e8' },
]

/** 처음 열린 밭 수 */
export const PLOT_COUNT = 6
/** 앞 9칸(6·9칸 밭)의 한 줄 칸 수 — 이 9칸의 자리는 밭이 늘어도 바뀌지 않는다 */
export const GARDEN_COLUMNS = 3
/** 3열로 놓는 가장 넓은 밭 수 — 이보다 넓으면(12칸) 오른쪽에 넷째 열이 붙는다 */
const BASE_PLOTS = GARDEN_COLUMNS * 3
/** 영어로 논 날 이정표 → 열린 밭 수 */
export const GARDEN_EXPANSIONS: readonly { days: number; plots: number }[] = [
  { days: 0, plots: PLOT_COUNT },
  { days: 7, plots: 9 },
  { days: 20, plots: 12 },
]
/** 가장 넓은 밭 수(저장 배열 길이) */
export const MAX_PLOTS = GARDEN_EXPANSIONS[GARDEN_EXPANSIONS.length - 1].plots

/** 논 날 수 → 열린 밭 수 */
export function plotCountFor(playDays: number): number {
  const days = Number.isFinite(playDays) ? playDays : 0
  return GARDEN_EXPANSIONS.reduce((open, step) => (days >= step.days ? Math.max(open, step.plots) : open), PLOT_COUNT)
}

/** 다음 밭 확장까지(없으면 null): 몇 칸이 되는지 · 논 날 며칠 더 */
export function nextExpansion(playDays: number): { plots: number; days: number; left: number } | null {
  const days = Number.isFinite(playDays) ? Math.max(0, playDays) : 0
  const next = GARDEN_EXPANSIONS.find(step => step.days > days)
  return next ? { plots: next.plots, days: next.days, left: next.days - days } : null
}

/** 화면에 보이는 밭 수: 열린 밭 수와 심긴 가장 끝 칸 중 큰 쪽(이정표 칸 수 6·9·12 로 올림) — 심긴 밭을 숨기지 않는다 */
export function openPlots(state: GardenState, playDays: number): number {
  let last = 0
  state.plots.forEach((plot, index) => { if (plot) last = index + 1 })
  const need = Math.max(plotCountFor(playDays), last)
  return GARDEN_EXPANSIONS.find(step => step.plots >= need)?.plots ?? MAX_PLOTS
}

/** 밭 수 → 화면 격자 열 수(6·9칸 3열 · 12칸 4열). 화면(PlayGarden 인라인 열 수)과 이웃 판정이 같은 값을 쓴다 */
export function gardenColumns(count: number): number {
  return count > BASE_PLOTS ? GARDEN_COLUMNS + 1 : GARDEN_COLUMNS
}

/** 밭 번호 → 격자 자리(줄·열, 0부터). 앞 9칸은 늘 3열 자리 그대로이고, 12칸이 되면 10~12번 밭이 오른쪽 넷째 열에
 *  위에서부터 붙는다 — 밭이 늘어도 이미 심은 밭이 움직이거나 이웃(교배 짝)이 바뀌지 않는다. */
export function plotCell(index: number, count: number): { row: number; col: number } {
  if (index < BASE_PLOTS || count <= BASE_PLOTS) return { row: Math.floor(index / GARDEN_COLUMNS), col: index % GARDEN_COLUMNS }
  return { row: index - BASE_PLOTS, col: GARDEN_COLUMNS }
}

/** 화면 읽기 순서(위 줄부터 왼→오른)의 밭 번호 — 키보드·화면 읽기 순서가 보이는 자리와 같게 */
export function plotOrder(count: number): number[] {
  return Array.from({ length: Math.max(0, count) }, (_, index) => index).sort((a, b) => {
    const x = plotCell(a, count)
    const y = plotCell(b, count)
    return x.row - y.row || x.col - y.col
  })
}

/** 격자(plotCell 자리)에서 위·왼·오른·아래 이웃 칸(대각선 아님) */
export function plotNeighbors(index: number, count: number): number[] {
  if (!Number.isInteger(index) || index < 0 || index >= count) return []
  const here = plotCell(index, count)
  const at = (row: number, col: number) => {
    for (let other = 0; other < count; other += 1) {
      const cell = plotCell(other, count)
      if (cell.row === row && cell.col === col) return other
    }
    return -1
  }
  return [at(here.row - 1, here.col), at(here.row, here.col - 1), at(here.row, here.col + 1), at(here.row + 1, here.col)].filter(other => other >= 0)
}

/** 꽃의 바탕색 이름(영어) — 교배 규칙표의 근거 */
export type FlowerColor = 'white' | 'red' | 'yellow' | 'purple' | 'blue' | 'orange' | 'pink' | 'sky blue' | 'green'
export const BASE_COLOR: Record<SeedId, FlowerColor> = { daisy: 'white', tulip: 'red', sunflower: 'yellow', lavender: 'purple', rose: 'red', starbell: 'blue' }
/** 색 섞기 규칙(순서 없음) — 같은 두 색이면 늘 같은 새 색 */
export const COLOR_MIX: readonly { mix: readonly [FlowerColor, FlowerColor]; makes: FlowerColor }[] = [
  { mix: ['red', 'yellow'], makes: 'orange' },
  { mix: ['red', 'white'], makes: 'pink' },
  { mix: ['red', 'blue'], makes: 'purple' },
  { mix: ['white', 'blue'], makes: 'sky blue' },
  { mix: ['yellow', 'blue'], makes: 'green' },
]

export type HybridId = 'orange-tulip' | 'pink-tulip' | 'purple-tulip' | 'orange-rose' | 'pink-rose' | 'purple-rose' | 'skyblue-daisy' | 'green-sunflower'
export interface Hybrid {
  id: HybridId
  /** 이웃한 두 부모 꽃(순서 없음) */
  parents: readonly [SeedId, SeedId]
  /** 새 색 꽃의 모양(이 꽃의 자라는 기간을 따른다) */
  seed: SeedId
  /** 새 색(COLOR_MIX 결과) */
  hue: FlowerColor
  /** 한국어 이름 */
  flower: string
  /** 영어 이름(색 + 꽃) — 도감에서 들려준다 */
  english: string
  /** 꽃잎 색(CSS) */
  color: string
}

/** 교배 규칙표 — 확률 없음. 짝이 같으면 늘 같은 새 색 꽃이 난다(튤립 + 장미처럼 같은 색끼리는 새 색이 없다). */
export const HYBRIDS: readonly Hybrid[] = [
  { id: 'orange-tulip', parents: ['tulip', 'sunflower'], seed: 'tulip', hue: 'orange', flower: '주황 튤립', english: 'orange tulip', color: '#f28a2e' },
  { id: 'pink-tulip', parents: ['tulip', 'daisy'], seed: 'tulip', hue: 'pink', flower: '분홍 튤립', english: 'pink tulip', color: '#f6a5c0' },
  { id: 'purple-tulip', parents: ['tulip', 'starbell'], seed: 'tulip', hue: 'purple', flower: '보라 튤립', english: 'purple tulip', color: '#8b5cc7' },
  { id: 'orange-rose', parents: ['rose', 'sunflower'], seed: 'rose', hue: 'orange', flower: '주황 장미', english: 'orange rose', color: '#e8742a' },
  { id: 'pink-rose', parents: ['rose', 'daisy'], seed: 'rose', hue: 'pink', flower: '분홍 장미', english: 'pink rose', color: '#ef8fb0' },
  { id: 'purple-rose', parents: ['rose', 'starbell'], seed: 'rose', hue: 'purple', flower: '보라 장미', english: 'purple rose', color: '#7a4bb5' },
  { id: 'skyblue-daisy', parents: ['daisy', 'starbell'], seed: 'daisy', hue: 'sky blue', flower: '하늘색 데이지', english: 'sky blue daisy', color: '#9fd6f5' },
  { id: 'green-sunflower', parents: ['sunflower', 'starbell'], seed: 'sunflower', hue: 'green', flower: '초록 해바라기', english: 'green sunflower', color: '#9ccc4a' },
]

export function hybridOf(id: HybridId): Hybrid {
  return HYBRIDS.find(item => item.id === id)!
}
export function isHybrid(value: unknown): value is HybridId {
  return HYBRIDS.some(item => item.id === value)
}

/** 두 부모 꽃(순서 없음) → 새 색 꽃(규칙표에 없으면 null) */
export function crossResult(a: SeedId, b: SeedId): Hybrid | null {
  return HYBRIDS.find(item => (item.parents[0] === a && item.parents[1] === b) || (item.parents[0] === b && item.parents[1] === a)) ?? null
}

/** 정원의 꽃 한 송이(씨앗 꽃 또는 새 색 꽃)를 그림·이름으로 */
export type FlowerKey = SeedId | HybridId
export function flowerOf(key: FlowerKey): { seed: SeedId; flower: string; english: string; color: string } {
  if (isHybrid(key)) { const item = hybridOf(key); return { seed: item.seed, flower: item.flower, english: item.english, color: item.color } }
  const seed = seedOf(key)
  return { seed: seed.id, flower: seed.flower, english: seed.english, color: seed.color }
}

/** 단계 0 씨앗 · 1 새싹 · 2 봉오리 · 3 꽃(거둘 수 있음) */
export const GARDEN_STAGES = ['씨앗', '새싹', '봉오리', '꽃'] as const
export const RIPE_STAGE = GARDEN_STAGES.length - 1
const VASE_LIMIT = 300
const BOOK_LIMIT = 999

export interface Plot {
  seed: SeedId
  plantedAt: number
  /** 마지막으로 물 준 일 번호 */
  wateredDay?: number
  /** 논 날에 물 준 횟수(자라는 동안만 센다) */
  quality?: number
  /** 교배로 돋은 새 색 꽃(씨앗값 없음 · 거두면 도감으로) */
  hue?: HybridId
  /** 이 꽃이 이미 새 색 꽃 새싹을 한 번 냈다(같은 꽃으로 되풀이하지 않는다) */
  bred?: true
  /** 그 기능 놀이를 한 논 날 수(하루 한 번 · 자라는 동안만) — 옛 저장값은 없다 → 0 */
  boost?: number
  /** 마지막으로 기능 놀이 한 칸을 더한 일 번호 */
  boostDay?: number
  /** 다다른 가장 높은 단계(1~3) — 논 날 수가 줄어든 기록이 와도 단계가 거꾸로 가지 않게 */
  peak?: number
  /** 낱말 팻말: 이 아이가 기억한 영어 낱말(소문자) — 물 줄 때 듣고 고른다 */
  sign?: string
  /** 팻말을 맞힌 날('YYYY-MM-DD', 중복 없이 오름차순). 있으면(빈 배열 포함) 팻말 별 규칙 밭 — 옛 저장값은 없다 → 옛 별 규칙 */
  signDays?: string[]
  /** 마지막으로 팻말에 답한 일 번호(첫 응답만 — 하루 한 번) */
  signTry?: number
}
export type FlowerStars = 1 | 2 | 3
export const MAX_STARS = 3
export interface GardenState {
  plots: (Plot | null)[]
  /** 거둔 꽃(오래된 것부터) */
  vase: SeedId[]
  /** 꽃병 꽃마다의 별(vase 와 같은 순서 · 옛 저장값은 없을 수 있다 → 1) */
  vaseStars?: FlowerStars[]
  /** 꽃병 목록 상한(300)을 넘어 잘라 낸 꽃의 종류별 누계 — 잘려도 판매·주문에 쓸 수 있는 꽃 수가 줄지 않게(옛 저장값은 없다 → 0) */
  vaseOld?: Partial<Record<SeedId, number>>
  /** 씨앗을 사는 데 쓴 금화 누계 */
  paid: number
  /** 거둘 때 받은 금화 중 씨앗값까지의 몫 누계 */
  refunded: number
  /** 거둘 때 씨앗값을 넘겨 받은 금화(이득) 누계 — 옛 저장값은 없다 → 0 */
  earned?: number
  /** 지금까지 거둔 횟수(꽃병 300송이 한도와 별개) — 옛 저장값은 없다 → 꽃병 수 */
  harvests?: number
  /** 정원 꾸미기 줄(빈칸 null) */
  decor: (DecorationId | null)[]
  /** 꽃 도감: 거둔 새 색 꽃 수(옛 저장값은 없다 → 빈 도감) */
  book?: Partial<Record<HybridId, number>>
  /** 아이가 이미 본 열린 밭 수(밭이 늘었을 때 한 번 알려 준다 · 옛 저장값은 없다 → 6) */
  seenPlots?: number
  /** 날씨 낱말을 듣고 맞힌 일 번호 — 그날은 자라는 밭에 물이 저절로 뿌려진다(옛 저장값은 없다) */
  weatherDay?: number
}

export const GARDEN_DECOR_SLOTS = 4
/** 정원에 놓을 수 있는 꾸미기 아이템 */
export const GARDEN_DECOR_IDS: readonly DecorationId[] = DECORATIONS.filter(item => item.place === 'garden').map(item => item.id)
export function isGardenDecor(id: unknown): id is DecorationId {
  return typeof id === 'string' && (GARDEN_DECOR_IDS as readonly string[]).includes(id)
}

export const EMPTY_GARDEN: GardenState = { plots: Array<Plot | null>(MAX_PLOTS).fill(null), vase: [], paid: 0, refunded: 0, earned: 0, harvests: 0, decor: Array<DecorationId | null>(GARDEN_DECOR_SLOTS).fill(null) }

export function seedOf(id: SeedId): Seed {
  return SEEDS.find(seed => seed.id === id)!
}

/** 이 꽃을 키우는 기능(새 색 꽃은 모양 꽃의 기능) */
export function plotSkill(plot: Plot): Skill {
  return seedOf(plot.seed).skill
}

/** 다 자라는 데 필요한 자람 칸 수(논 날 + 기능 놀이 한 날) */
function growNeed(seed: SeedId): number {
  return seedOf(seed).daysPerStage * RIPE_STAGE
}

/** 자란 칸 수 = 심은 뒤 논 날 수 + 기능 놀이 한 날 수. 다다른 단계(peak)보다 적게 보이지 않는다. */
export function plotGrown(plot: Plot, playDays: number): number {
  const days = Number.isFinite(playDays) ? playDays : 0
  const grown = Math.max(0, days - plot.plantedAt) + (plot.boost ?? 0)
  return Math.max(grown, (plot.peak ?? 0) * seedOf(plot.seed).daysPerStage)
}

/** 심은 뒤 자란 칸 → 단계(0~3). 논 날이 줄어든 기록이어도 다다른 단계(peak) 아래로 내려가지 않는다. */
export function plotStage(plot: Plot, playDays: number): number {
  return Math.min(RIPE_STAGE, Math.floor(plotGrown(plot, playDays) / seedOf(plot.seed).daysPerStage))
}

/** 지금 단계 안에서 다음 단계까지 얼마나 왔나(0~1 · 다 자랐으면 1) — 화면의 작은 자람 막대 */
export function plotProgress(plot: Plot, playDays: number): number {
  const per = seedOf(plot.seed).daysPerStage
  const stage = plotStage(plot, playDays)
  if (stage >= RIPE_STAGE) return 1
  return Math.min(1, Math.max(0, (plotGrown(plot, playDays) - stage * per) / per))
}

/** 가장 싼 씨앗 값 */
export const CHEAPEST_SEED = Math.min(...SEEDS.map(seed => seed.price))

/** 빈 밭에 적는 심기 조건 — 고른 씨앗이 있으면 바로, 아니면 살 수 있는지(금화)로 안내한다. */
export function emptyPlotHint(balance: number, picked: SeedId | null): { ready: boolean; text: string } {
  // 아이 화면 문구: 짧은 영어 · 모자란 금화 수는 말하지 않는다(리뷰 07 · 08)
  if (picked && balance >= seedOf(picked).price) return { ready: true, text: 'Tap to plant' }
  if (balance >= CHEAPEST_SEED) return { ready: false, text: 'Pick a seed' }
  return { ready: false, text: 'Play to get coins' }
}

/** 다음 단계까지 남은 논 날 수(다 자랐으면 0) — 그 기능 놀이를 하면 하루에 두 칸이라 이보다 빨리 자랄 수 있다 */
export function daysToNext(plot: Plot, playDays: number): number {
  const stage = plotStage(plot, playDays)
  if (stage >= RIPE_STAGE) return 0
  return (stage + 1) * seedOf(plot.seed).daysPerStage - plotGrown(plot, playDays)
}

/** 씨앗 심기 — 열린 빈 밭이고 금화가 충분할 때만. 아니면 그대로 돌려준다.
 *  sign 을 넘기면(화면 — 낱말이 없으면 null) 팻말 별 규칙 밭이 된다(signDays: []). 넘기지 않으면 옛 모양 그대로. */
export function plant(state: GardenState, plot: number, seed: SeedId, playDays: number, balance: number, sign?: string | null): GardenState {
  const info = SEEDS.find(item => item.id === seed)
  if (!info || !Number.isInteger(plot) || plot < 0 || plot >= openPlots(state, playDays) || state.plots[plot] || balance < info.price) return state
  const plots = state.plots.slice()
  const word = typeof sign === 'string' ? cleanSignWord(sign) : null
  plots[plot] = sign === undefined ? { seed, plantedAt: playDays } : { seed, plantedAt: playDays, ...(word ? { sign: word } : {}), signDays: [] }
  return { ...state, plots, paid: state.paid + info.price }
}

/* ── 낱말 팻말 ─────────────────────────────── */

/** 별 3 이 열리는 데 필요한 「팻말을 맞힌 서로 다른 날」 수 */
export const SIGN_DAYS_FOR_TOP = 2
/** 밭 하나에 남겨 두는 맞힌 날 수(오래된 것부터 버린다 — 별 판정에는 2 면 충분하다) */
const SIGN_DAYS_KEEP = 16
const DATE_KEY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const SIGN_WORD = /^[a-z][a-z' -]{0,39}$/

/** 팻말 낱말 정리(소문자 영어 낱말만) — 아니면 null */
export function cleanSignWord(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const word = raw.trim().toLowerCase()
  return SIGN_WORD.test(word) ? word : null
}

/** 일 번호(1970-01-01 = 0) → 'YYYY-MM-DD'. 시계를 읽지 않는 달력 셈(civil-from-days) — 일 번호는 주입된 시각에서 온다. */
export function signDayKey(day: number): string {
  const { year, month, date } = civilOfDay(day)
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
}

/** 맞힌 날 목록에 하루 더하기(같은 날은 한 번 · 오름차순 · 최근 16일까지) */
export function addSignDay(days: readonly string[] | undefined, key: string): string[] {
  const list = cleanSignDays(days)
  if (!DATE_KEY.test(key)) return list
  return [...new Set([...list, key])].sort().slice(-SIGN_DAYS_KEEP)
}

/** 팻말을 맞힌 서로 다른 날 수(동기화로 같은 날이 겹쳐 와도 하루로 센다) */
export function signDayCount(plot: Pick<Plot, 'signDays'> | null | undefined): number {
  return new Set((plot?.signDays ?? []).filter(key => typeof key === 'string' && DATE_KEY.test(key))).size
}

/** 팻말 별 규칙 밭인가(signDays 가 있다) */
export function usesSignRule(plot: Pick<Plot, 'signDays'> | null | undefined): boolean {
  return Array.isArray(plot?.signDays)
}

/** 오늘(day) 이미 팻말에 답했나 */
export function signTriedToday(plot: Plot | null | undefined, day: number): boolean {
  return !!plot && plot.signTry === day
}

/** 팻말 낱말 고르기 — 다른 밭 팻말과 겹치지 않는 낱말을 먼저(prefer 목록 = 다시 만날 낱말이 있으면 그중에서), salt 로 정해진다(무작위 아님) */
export function pickSignWord(pool: readonly string[], used: readonly string[], salt: number, prefer: readonly string[] = []): string | null {
  const words = [...new Set(pool.map(cleanSignWord).filter((word): word is string => !!word))]
  if (!words.length) return null
  const fresh = words.filter(word => !used.includes(word))
  const preferred = fresh.filter(word => prefer.includes(word))
  const list = preferred.length ? preferred : fresh.length ? fresh : words
  const s = Number.isFinite(salt) ? Math.abs(Math.floor(salt)) : 0
  return list[s % list.length]
}

/** 한 밭의 팻말 낱말 우선 순서(고정): 다시 만날 낱말(prefer) 먼저, 각 무리 안에서 salt 만큼 돌린다(무작위 아님).
 *  밭마다 이 순서에서 「아직 아무도 안 쓴 첫 낱말」을 고른다 — 다른 밭이 자기 제안 낱말을 꽂아도 이 밭의 답은 바뀌지 않는다. */
function signOrder(words: readonly string[], salt: number, prefer: readonly string[]): string[] {
  const s = Number.isFinite(salt) ? Math.abs(Math.floor(salt)) : 0
  const rotate = (list: readonly string[]) => (list.length ? [...list.slice(s % list.length), ...list.slice(0, s % list.length)] : [])
  return [...rotate(words.filter(word => prefer.includes(word))), ...rotate(words.filter(word => !prefer.includes(word)))]
}

/** 순서에서 겹침이 가장 적은 낱말 — 먼저 strict(쓰인 것 모두)를 피하고, 모자라면 loose(꽂힌 것)만 피하고, 그래도 없으면 첫 낱말 */
function firstFree(order: readonly string[], strict: ReadonlySet<string>, loose: ReadonlySet<string>): string | null {
  return order.find(word => !strict.has(word)) ?? order.find(word => !loose.has(word)) ?? order[0] ?? null
}

export interface SignPlanOptions {
  /** 다시 만날 낱말(먼저 꽂는다) */
  prefer?: readonly string[]
  /** 꽂힌 낱말을 그대로 보여 줄 수 있나(예: 그림이 있는 낱말) — 아니면 그 밭은 제안 낱말을 받는다 */
  valid?: (word: string) => boolean
  /** 팻말 제안이 필요한 밭인가(예: 아직 다 자라지 않은 밭) — 아니면 제안하지 않는다(null) */
  active?: (plot: Plot, index: number) => boolean
}

const signPoolWords = (pool: readonly string[]) => [...new Set(pool.map(cleanSignWord).filter((word): word is string => !!word))]
const plantedSign = (plot: Plot | null | undefined) => (plot?.sign ? cleanSignWord(plot.sign) : null)

/**
 * 밭마다 팻말 낱말(꽂힌 것 · 없으면 오늘 꽂을 제안). 밭 순서대로 정하며, 앞 밭에 제안된 낱말과 다른 밭에 꽂힌 낱말은
 * 뒤 밭에서 빼고 고른다 — 아직 꽂지 않은 밭끼리 같은 낱말(milk 두 밭)이 나오지 않는다. 낱말이 모자랄 때만 겹친다.
 * 안정성: 한 밭이 자기 제안 낱말을 꽂아도 다른 밭의 제안은 그대로다(밭마다 고정 순서에서 첫 빈 낱말을 고르므로).
 * salt 는 밭 번호 + 심은 날(심을 때 쓰는 signWordForPlanting 과 같다).
 */
export function signSuggestions(plots: readonly (Plot | null)[], pool: readonly string[], options: SignPlanOptions = {}): (string | null)[] {
  const { prefer = [], valid = () => true, active = () => true } = options
  const words = signPoolWords(pool)
  const planted = new Set(plots.flatMap(plot => { const word = plantedSign(plot); return word ? [word] : [] }))
  const suggested = new Set<string>()
  return plots.map((plot, index) => {
    if (!plot) return null
    const sign = plantedSign(plot)
    if (sign && valid(sign)) return sign
    if (!active(plot, index) || !words.length) return null
    const word = firstFree(signOrder(words, index + plot.plantedAt, prefer), new Set([...planted, ...suggested]), planted)
    if (word) suggested.add(word)
    return word
  })
}

/**
 * 지금 심는 밭(index · 심는 날 playDays)에 꽂을 낱말. 다른 밭에 꽂힌 낱말과 다른 밭의 지금 제안 낱말을 모두 피해서 고른다 —
 * 심어도 다른 밭의 팻말 제안이 바뀌지 않는다. 낱말이 모자랄 때만 겹친다. 그림 있는 낱말이 없으면 null.
 */
export function signWordForPlanting(plots: readonly (Plot | null)[], index: number, playDays: number, pool: readonly string[], options: SignPlanOptions = {}): string | null {
  const words = signPoolWords(pool)
  if (!words.length) return null
  const others = plots.map((plot, at) => (at === index ? null : plot))
  const current = signSuggestions(others, pool, options)
  const planted = new Set(others.flatMap(plot => { const word = plantedSign(plot); return word ? [word] : [] }))
  const taken = new Set([...planted, ...current.filter((word): word is string => !!word)])
  return firstFree(signOrder(words, index + playDays, options.prefer ?? []), taken, planted)
}

/** 팻말 듣고 고르는 그림 3개(정답 포함): 아이가 기억한 다른 낱말을 먼저, 모자라면 catalog 에서. salt 로 자리가 정해진다. 보기가 모자라면 있는 만큼 */
export function signChoices(word: string, pool: readonly string[], catalog: readonly string[], salt: number): string[] {
  const s = Number.isFinite(salt) ? Math.abs(Math.floor(salt)) : 0
  const rotate = (list: readonly string[]) => (list.length ? [...list.slice(s % list.length), ...list.slice(0, s % list.length)] : [])
  const mine = rotate([...new Set(pool)].filter(item => item !== word))
  const more = rotate([...new Set(catalog)].filter(item => item !== word && !mine.includes(item)))
  const others = [...mine, ...more].slice(0, 2)
  const list = [...others]
  list.splice(s % (others.length + 1), 0, word)
  return list
}

/**
 * 팻말에 답하며 물 주기(첫 응답 하나만 — 오늘 이미 답한 밭은 그대로). 자라는 밭만.
 * - 물: 오늘 아직이면 준다. 품질 점수는 오늘 놀았고 팻말을 맞혔을 때만 +1(팻말 규칙 밭). 옛 밭은 옛 규칙(놀았으면 +1).
 * - 맞히면 그날 날짜를 signDays 에 적는다(팻말 규칙 밭). 틀리면 물만 — 잃는 것 없음.
 * - sign: 팻말 낱말이 아직 없는 밭에 꽂는다(이미 있으면 그대로).
 */
export function waterWithSign(state: GardenState, plot: number, day: number, playedToday: boolean, playDays: number, correct: boolean, sign?: string | null): GardenState {
  const current = state.plots[plot]
  if (!current || !Number.isInteger(day) || day < 0 || current.signTry === day || plotStage(current, playDays) >= RIPE_STAGE) return state
  const signRule = usesSignRule(current)
  let next: Plot = { ...current, signTry: day }
  const word = current.sign ?? cleanSignWord(sign)
  if (word) next.sign = word
  if (current.wateredDay !== day) {
    const cap = seedOf(current.seed).daysPerStage * RIPE_STAGE
    const scored = playedToday && (!signRule || correct)
    const quality = Math.min(cap, (current.quality ?? 0) + (scored ? 1 : 0))
    next = { ...next, wateredDay: day, ...(quality > 0 ? { quality } : {}) }
  }
  if (signRule && correct) next.signDays = addSignDay(current.signDays, signDayKey(day))
  const plots = state.plots.slice()
  plots[plot] = next
  return { ...state, plots }
}

function cleanSignDays(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter((key): key is string => typeof key === 'string' && DATE_KEY.test(key)))].sort().slice(-SIGN_DAYS_KEEP)
}

function starLevel(stars: number): FlowerStars {
  return Math.min(MAX_STARS, Math.max(1, Math.floor(Number.isFinite(stars) ? stars : 1))) as FlowerStars
}

/** 거둘 때 받는 금화(별에 따라). 별 1: 씨앗값 − 판 값(팔면 본전) · 별 2: + gain/5(올림) · 별 3: + gain */
export function harvestCoins(id: SeedId, stars: number): number {
  const seed = seedOf(id)
  const level = starLevel(stars)
  const extra = level === 3 ? seed.gain : level === 2 ? Math.ceil(seed.gain / 5) : 0
  return seed.price - seed.sell + extra
}

/** 한 송이의 이득: 거둔 금화 + 시장 판 값 − 씨앗값(별 1 = 0) */
export function flowerProfit(id: SeedId, stars: number): number {
  return harvestCoins(id, stars) + flowerSellPrice(id) - seedOf(id).price
}

/** 한 번 거둘 때 씨앗값을 넘는 몫의 최댓값(저장값 정리 상한) */
const MAX_HARVEST_BONUS = Math.max(...SEEDS.map(seed => harvestCoins(seed.id, MAX_STARS) - seed.price))

/** 거두기 — 다 자란 밭만. 꽃병에 꽃을 더하고 별에 따른 금화를 준다(씨앗값까지는 refunded, 넘는 몫은 earned).
 *  새 색 꽃은 금화·꽃병 대신 꽃 도감에 한 송이 더한다(씨앗값이 없었으니 돌려받을 것도 없다). */
export function harvest(state: GardenState, plot: number, playDays: number): GardenState {
  const current = state.plots[plot]
  if (!current || plotStage(current, playDays) < RIPE_STAGE) return state
  const plots = state.plots.slice()
  plots[plot] = null
  if (current.hue) {
    const book = { ...(state.book ?? {}) }
    book[current.hue] = Math.min(BOOK_LIMIT, (book[current.hue] ?? 0) + 1)
    return { ...state, plots, book }
  }
  const stars = plotStars(current)
  const coins = harvestCoins(current.seed, stars)
  const back = Math.min(coins, seedOf(current.seed).price)
  const vaseStars = [...vaseStarList(state), stars].slice(-VASE_LIMIT)
  const full = [...state.vase, current.seed]
  const vaseOld = rollVase(state.vaseOld, full.slice(0, Math.max(0, full.length - VASE_LIMIT)))
  return {
    ...state, plots, vase: full.slice(-VASE_LIMIT), vaseStars, ...(vaseOld ? { vaseOld } : {}),
    refunded: state.refunded + back,
    earned: (state.earned ?? 0) + (coins - back),
    harvests: Math.max(state.harvests ?? 0, state.vase.length) + 1,
  }
}

/** 새 색 꽃을 거둘 때 듣고 고르는 그림 3개(정답 포함 · 색 이름을 들어야 고를 수 있다) — salt 로 정해진다 */
export function hybridChoices(id: HybridId, salt: number): HybridId[] {
  const others = HYBRIDS.map(item => item.id).filter(item => item !== id)
  const n = others.length
  const s = Number.isFinite(salt) ? Math.abs(Math.floor(salt)) : 0
  const first = s % n
  const list: HybridId[] = [others[first], others[(first + 3) % n]]
  list.splice(s % 3, 0, id)
  return list
}

/** 다 핀 날(논 날 번호) — 기능 놀이 한 날만큼 앞당겨진다 */
export function ripeDay(plot: Plot): number {
  return plot.plantedAt + Math.max(0, growNeed(plot.seed) - (plot.boost ?? 0))
}

/** 교배할 수 있는 부모: 씨앗 꽃 · 다 핌 · 별 3 · 아직 새싹을 내지 않음 */
function canParent(plot: Plot | null | undefined, playDays: number): plot is Plot {
  return !!plot && !plot.hue && !plot.bred && plotStage(plot, playDays) >= RIPE_STAGE && plotStars(plot) === MAX_STARS
}

export interface BreedPair {
  /** 두 부모 밭 번호(a < b) */
  a: number
  b: number
  hybrid: HybridId
  /** 새싹이 돋는 논 날(둘 다 핀 다음 논 날) */
  day: number
  /** 새싹이 돋을 빈 밭(두 부모 중 하나의 이웃 · 가장 앞 칸) — 없으면 null(빈 밭이 생길 때까지 기다린다) */
  target: number | null
}

/** 지금 맺어진 짝들(밭 번호 순서로 정한다 — 한 꽃은 한 짝에만, 한 빈 밭은 한 새싹에만) */
export function breedPairs(state: GardenState, playDays: number): BreedPair[] {
  const count = openPlots(state, playDays)
  const used = new Set<number>()
  const taken = new Set<number>()
  const pairs: BreedPair[] = []
  for (let a = 0; a < count; a += 1) {
    const first = state.plots[a]
    if (used.has(a) || !canParent(first, playDays)) continue
    for (const b of plotNeighbors(a, count)) {
      const second = state.plots[b]
      if (b < a || used.has(b) || !canParent(second, playDays)) continue
      const hybrid = crossResult(first.seed, second.seed)
      if (!hybrid) continue
      const room = [...plotNeighbors(a, count), ...plotNeighbors(b, count)].filter(index => !state.plots[index] && !taken.has(index)).sort((x, y) => x - y)
      const target = room.length ? room[0] : null
      if (target !== null) taken.add(target)
      used.add(a); used.add(b)
      pairs.push({ a, b, hybrid: hybrid.id, day: Math.max(ripeDay(first), ripeDay(second)) + 1, target })
      break
    }
  }
  return pairs
}

/** 새 색 꽃 새싹 돋기 — 둘 다 핀 다음 논 날이 되었고 옆에 빈 밭이 있는 짝마다 한 번. 새싹은 돋는 날 새싹(1단계)으로 보인다.
 *  바뀐 것이 없으면 같은 state 를 돌려준다. */
export function sproutHybrids(state: GardenState, playDays: number): GardenState {
  const ready = breedPairs(state, playDays).filter(pair => pair.target !== null && playDays >= pair.day)
  if (!ready.length) return state
  const plots = state.plots.slice()
  for (const pair of ready) {
    const hybrid = hybridOf(pair.hybrid)
    plots[pair.a] = { ...plots[pair.a]!, bred: true }
    plots[pair.b] = { ...plots[pair.b]!, bred: true }
    plots[pair.target!] = { seed: hybrid.seed, plantedAt: Math.max(0, Math.max(pair.day, playDays) - seedOf(hybrid.seed).daysPerStage), hue: hybrid.id }
  }
  return { ...state, plots }
}

/** 꽃 도감: 새 색 꽃마다 거둔 수 */
export function bookCounts(state: GardenState): Record<HybridId, number> {
  return Object.fromEntries(HYBRIDS.map(item => [item.id, count(state.book?.[item.id])])) as Record<HybridId, number>
}

/** 거둘 때 듣고 고르는 그림 3개(정답 포함) — salt(밭 번호·일 번호)로 정해진다(무작위 아님). 연습이며 성장에 산입하지 않는다. */
export function harvestChoices(seed: SeedId, salt: number): SeedId[] {
  const others = SEEDS.map(item => item.id).filter(id => id !== seed)
  const n = others.length
  const s = Number.isFinite(salt) ? Math.abs(Math.floor(salt)) : 0
  const first = s % n
  const list: SeedId[] = [others[first], others[(first + 2) % n]]
  list.splice(s % 3, 0, seed)
  return list
}

/** 오늘(day) 이미 물 준 밭인가 */
export function wateredToday(plot: Plot | null, day: number): boolean {
  return !!plot && plot.wateredDay === day
}

/** 물 주기 — 자라는 중인 밭에 하루 한 번. 자라게 하지는 않는다. 오늘 놀았으면(playedToday) 품질 점수 +1. */
export function water(state: GardenState, plot: number, day: number, playedToday: boolean, playDays: number): GardenState {
  const current = state.plots[plot]
  if (!current || !Number.isInteger(day) || current.wateredDay === day || plotStage(current, playDays) >= RIPE_STAGE) return state
  const cap = seedOf(current.seed).daysPerStage * RIPE_STAGE
  const quality = Math.min(cap, (current.quality ?? 0) + (playedToday ? 1 : 0))
  const plots = state.plots.slice()
  plots[plot] = { ...current, wateredDay: day, ...(quality > 0 ? { quality } : {}) }
  return { ...state, plots }
}

/** 오늘 물 준 밭 수 / 심은 밭 수 */
export function wateredCount(state: GardenState, day: number): { watered: number; planted: number } {
  const planted = state.plots.filter(Boolean)
  return { watered: planted.filter(plot => wateredToday(plot, day)).length, planted: planted.length }
}

/** 꽃 별(1~3): 자라는 데 필요한 논 날 중 물 준 논 날의 비율 — 1번 이상 2별, 2/3 이상 3별.
 *  기능 놀이 한 날(boost)만큼 자라는 논 날이 줄므로 필요한 논 날도 그만큼 줄여 센다(기능 놀이를 해서 별이 깎이지 않게).
 *  팻말 규칙 밭(signDays 있음)은 팻말을 서로 다른 두 날 맞혀야 별 3 이 열린다(그 전에는 2 에서 멈춘다). */
export function plotStars(plot: Plot): FlowerStars {
  const points = plot.quality ?? 0
  const need = Math.max(1, growNeed(plot.seed) - (plot.boost ?? 0))
  if (points * 3 >= need * 2) return usesSignRule(plot) && signDayCount(plot) < SIGN_DAYS_FOR_TOP ? 2 : 3
  return points >= 1 ? 2 : 1
}

/** 오늘 기능별 놀이 수(growth.skills[skill].today) */
export type SkillToday = Partial<Record<Skill, number>>

/** 오늘 이 밭에 기능 놀이 한 칸이 더해졌나 */
export function boostedToday(plot: Plot | null, day: number): boolean {
  return !!plot && plot.boostDay === day
}

/** 정원 정리(화면을 열 때·기록이 바뀔 때 한 번): 결정적 규칙만 적용한다. 바뀐 것이 없으면 같은 state 를 돌려준다.
 *  1) 기능 놀이 한 칸: 자라는 밭마다, 심은 뒤 논 날이 있고(playDays > plantedAt) 오늘 그 기능 놀이를 했으면 하루 한 번 +1.
 *  2) 다다른 단계(peak)를 적는다 — 이후 논 날 수가 줄어든 기록이 와도 거꾸로 가지 않는다.
 *  3) 새 색 꽃 새싹(sproutHybrids).
 *  4) 오늘 날씨를 맞혔으면(weatherDay = day) 자라는 밭에 오늘 물을 준다(이미 준 밭은 그대로). */
export function settleGarden(state: GardenState, playDays: number, day: number, today: SkillToday, playedToday: boolean): GardenState {
  const plots = state.plots.slice()
  let changed = false
  for (let index = 0; index < plots.length; index += 1) {
    const plot = plots[index]
    if (!plot) continue
    let next = plot
    const growing = plotStage(plot, playDays) < RIPE_STAGE
    if (growing && Number.isInteger(day) && playDays > plot.plantedAt && (today[plotSkill(plot)] ?? 0) > 0 && plot.boostDay !== day) {
      next = { ...next, boost: Math.min(growNeed(plot.seed), (plot.boost ?? 0) + 1), boostDay: day }
    }
    const stage = plotStage(next, playDays)
    if (stage > (next.peak ?? 0)) next = { ...next, peak: stage }
    if (next !== plot) { plots[index] = next; changed = true }
  }
  let out: GardenState = changed ? { ...state, plots } : state
  out = sproutHybrids(out, playDays)
  if (out.weatherDay === day) out = waterAll(out, day, playedToday, playDays)
  return out
}

/** 자라는 밭 모두에 오늘 물 주기(이미 준 밭·다 핀 밭은 그대로) */
function waterAll(state: GardenState, day: number, playedToday: boolean, playDays: number): GardenState {
  return state.plots.reduce<GardenState>((acc, _, index) => water(acc, index, day, playedToday, playDays), state)
}

/** 날씨(뽑기 아님 — 일 번호로 정해진다). 눈은 겨울(12~2월)에만 온다. */
export type Weather = 'sunny' | 'rainy' | 'snowy' | 'windy'
export const WEATHER: Record<Weather, { english: string; name: string }> = {
  sunny: { english: 'sunny', name: '맑음' },
  rainy: { english: 'rainy', name: '비' },
  snowy: { english: 'snowy', name: '눈' },
  windy: { english: 'windy', name: '바람' },
}
export const WEATHERS: readonly Weather[] = ['sunny', 'rainy', 'snowy', 'windy']
/** 계절마다 날씨 차례표(같은 날씨가 두 번이면 그만큼 자주 온다) */
const SEASON_WEATHER: Record<'winter' | 'spring' | 'summer' | 'autumn', readonly Weather[]> = {
  winter: ['sunny', 'snowy', 'windy', 'snowy', 'sunny'],
  spring: ['sunny', 'rainy', 'windy', 'sunny'],
  summer: ['sunny', 'rainy', 'rainy', 'windy', 'sunny'],
  autumn: ['sunny', 'windy', 'rainy', 'sunny', 'windy'],
}

/** 일 번호(1970-01-01 = 0) → 연·월·일. 시계를 읽지 않는 달력 셈(civil-from-days). */
function civilOfDay(day: number): { year: number; month: number; date: number } {
  const z = (Number.isFinite(day) ? Math.floor(day) : 0) + 719468
  const era = Math.floor(z / 146097)
  const doe = z - era * 146097
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365)
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const month = mp < 10 ? mp + 3 : mp - 9
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, date: doy - Math.floor((153 * mp + 2) / 5) + 1 }
}

/** 일 번호(1970-01-01 = 0) → 달(1~12). 시계를 읽지 않는 달력 셈(civil-from-days). */
export function monthOfDay(day: number): number {
  return civilOfDay(day).month
}

/** 그날 날씨 — 같은 날이면 늘 같은 날씨(확률 없음) */
export function gardenWeather(day: number): Weather {
  const n = Number.isFinite(day) ? Math.floor(day) : 0
  const month = monthOfDay(n)
  const list = month === 12 || month <= 2 ? SEASON_WEATHER.winter : month <= 5 ? SEASON_WEATHER.spring : month <= 8 ? SEASON_WEATHER.summer : SEASON_WEATHER.autumn
  // 황금비 곱셈 해시 — 이웃한 날끼리도 고르게 흩어진다
  const hash = Math.imul(n, 0x9e3779b1) >>> 0
  return list[Math.floor((hash / 0x100000000) * list.length)]
}

/** 날씨 듣고 고르는 그림 4개(정답 포함 · 일 번호로 자리가 바뀐다) */
export function weatherChoices(day: number): Weather[] {
  const n = Number.isFinite(day) ? Math.abs(Math.floor(day)) : 0
  const shift = n % WEATHERS.length
  return [...WEATHERS.slice(shift), ...WEATHERS.slice(0, shift)]
}

/** 오늘 날씨를 맞혔나 */
export function weatherSolved(state: GardenState, day: number): boolean {
  return state.weatherDay === day
}

/** 날씨 그림 고르기 — 오늘 날씨와 같으면 오늘을 적고 자라는 밭에 물을 준다. 틀리면 그대로(잃는 것 없음). */
export function solveWeather(state: GardenState, day: number, pick: Weather, playedToday: boolean, playDays: number): GardenState {
  if (!Number.isInteger(day) || day < 0 || pick !== gardenWeather(day)) return state
  const marked = state.weatherDay === day ? state : { ...state, weatherDay: day }
  return waterAll(marked, day, playedToday, playDays)
}

/** 네 화단(기능별): 자라는 꽃 수 · 이번 주·오늘 놀이 수 · 이번 주 놀이로 정한 화단 높이(0~3, 가장 많이 한 기능 = 3) */
export interface GardenBed { skill: Skill; planted: number; week: number; today: number; level: 0 | 1 | 2 | 3 }
export function gardenBeds(state: GardenState, skills: Record<Skill, { week: number; today: number }>): GardenBed[] {
  const safe = (value: number) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0)
  const max = Math.max(0, ...SKILLS.map(skill => safe(skills[skill]?.week ?? 0)))
  return SKILLS.map(skill => {
    const week = safe(skills[skill]?.week ?? 0)
    const level = (week === 0 || max === 0 ? 0 : Math.max(1, Math.ceil((3 * week) / max))) as GardenBed['level']
    return { skill, planted: state.plots.filter(plot => plot && plotSkill(plot) === skill).length, week, today: safe(skills[skill]?.today ?? 0), level }
  })
}

/**
 * 살아 있는 정원 손님(나비·벌·무당벌레) — 장식 뽑기가 아니라 아이의 기록이 부른다. 성장·금화·숙달에 산입하지 않는다.
 * 핀 꽃(영어로 논 날로만 자란다) 수 · 별 3 핀 꽃(서로 다른 두 날 팻말 맞히기 · 논 날 물 주기) · 오늘 영어 놀이 · 그날 날씨로만 정해진다(확률 없음).
 * - 핀 꽃이 없으면 아무도 오지 않는다. 눈 오는 날은 모두 숨는다.
 * - 비 오는 날은 무당벌레 한 마리만 잎 아래에서 비를 피한다.
 * - 나비(맑은 날만): 핀 꽃 2송이마다 1마리(올림) + 별 3 핀 꽃마다 1마리 더, 최대 3.
 * - 벌(맑음·바람): 오늘 영어로 논 날에만 온다 — 핀 꽃 3송이마다 1마리(올림), 최대 2.
 * - 무당벌레(맑음·바람): 핀 꽃이 3송이 이상이면 1마리.
 * - 모두 합쳐 최대 MAX_VISITORS.
 */
export type GardenVisitorKind = 'butterfly' | 'bee' | 'ladybug'
export const GARDEN_VISITOR: Record<GardenVisitorKind, { english: string; name: string }> = {
  butterfly: { english: 'butterfly', name: '나비' },
  bee: { english: 'bee', name: '벌' },
  ladybug: { english: 'ladybug', name: '무당벌레' },
}
export const MAX_VISITORS = 5
export interface VisitorRecord {
  /** 다 핀 꽃 중 별 3 꽃 수 */
  topStars?: number
  /** 오늘 영어 놀이를 했나(실제 기록) */
  playedToday?: boolean
}
export function gardenVisitors(bloomed: number, weather: Weather, record: VisitorRecord = {}): GardenVisitorKind[] {
  const safe = (value: number | undefined) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0)
  const open = safe(bloomed)
  if (open === 0 || weather === 'snowy') return []
  if (weather === 'rainy') return ['ladybug']
  const top = Math.min(open, safe(record.topStars))
  const butterflies = weather === 'sunny' ? Math.min(3, Math.ceil(open / 2) + top) : 0
  const bees = record.playedToday ? Math.min(2, Math.ceil(open / 3)) : 0
  const ladybugs = open >= 3 ? 1 : 0
  const list: GardenVisitorKind[] = [
    ...Array.from({ length: butterflies }, () => 'butterfly' as const),
    ...Array.from({ length: bees }, () => 'bee' as const),
    ...Array.from({ length: ladybugs }, () => 'ladybug' as const),
  ]
  return list.slice(0, MAX_VISITORS)
}

/** 다 핀 꽃 수 · 그중 별 3 꽃 수(손님을 부르는 기록) */
export function bloomCounts(state: GardenState, playDays: number): { bloomed: number; topStars: number } {
  const ripe = state.plots.filter((plot): plot is Plot => !!plot && plotStage(plot, playDays) >= RIPE_STAGE)
  return { bloomed: ripe.length, topStars: ripe.filter(plot => plotStars(plot) >= MAX_STARS).length }
}

/** 꽃병 꽃마다의 별(옛 저장값은 1) */
export function vaseStarList(state: GardenState): FlowerStars[] {
  return state.vase.map((_, index) => state.vaseStars?.[index] ?? 1)
}

/** 꽃병 꽃 종류별 가장 높은 별 */
export function vaseBestStars(state: GardenState): Record<SeedId, FlowerStars> {
  const best = Object.fromEntries(SEEDS.map(seed => [seed.id, 1])) as Record<SeedId, FlowerStars>
  const stars = vaseStarList(state)
  state.vase.forEach((id, index) => { if (stars[index] > best[id]) best[id] = stars[index] })
  return best
}

/** 꾸미기 놓기: 가진(owned) 정원 아이템만. 다른 칸에 있으면 옮기고, 칸에 있던 것은 가방으로. */
export function placeGardenDecor(state: GardenState, slot: number, id: DecorationId, owned: readonly DecorationId[]): GardenState {
  if (!isGardenDecor(id) || !owned.includes(id) || slot < 0 || slot >= GARDEN_DECOR_SLOTS) return state
  const decor = gardenDecor(state).map(item => (item === id ? null : item))
  decor[slot] = id
  return { ...state, decor }
}

/** 꾸미기 치우기: 칸을 비운다(아이템은 가방으로) */
export function pickGardenDecor(state: GardenState, slot: number): GardenState {
  const decor = gardenDecor(state)
  if (slot < 0 || slot >= GARDEN_DECOR_SLOTS) return state
  decor[slot] = null
  return { ...state, decor }
}

/** 꾸미기 줄(4칸으로 맞춤) */
export function gardenDecor(state: GardenState): (DecorationId | null)[] {
  return Array.from({ length: GARDEN_DECOR_SLOTS }, (_, index) => state.decor?.[index] ?? null)
}

/** 정원 가방: 가진 정원 아이템 중 줄에 놓지 않은 것 */
export function gardenBag(state: GardenState, owned: readonly DecorationId[]): DecorationId[] {
  const used = new Set(gardenDecor(state))
  return owned.filter(id => isGardenDecor(id) && !used.has(id))
}

/** 정원에 쓴 금화(돌려받은 금화를 뺀 순지출) — 지갑이 뺀다 */
export function gardenSpent(state: GardenState): number {
  return Math.max(0, state.paid - state.refunded)
}

/** 거둘 때 씨앗값보다 더 받은 금화(이득) — 지갑이 수입으로 더한다 */
export function gardenEarned(state: GardenState): number {
  return count(state.earned)
}

/** 잘라 낸 꽃을 종류별 누계에 더한다. 더할 것도 이전 누계도 없으면 undefined(저장 모양을 바꾸지 않는다). */
function rollVase(old: Partial<Record<SeedId, number>> | undefined, dropped: readonly SeedId[]): Partial<Record<SeedId, number>> | undefined {
  if (!dropped.length) return old
  const out = { ...(old ?? {}) }
  for (const id of dropped) out[id] = (out[id] ?? 0) + 1
  return out
}

/** 꽃병의 꽃 종류별 수(잘라 낸 꽃 누계 포함 — 판매·주문이 쓸 수 있는 전체) */
export function vaseCounts(state: GardenState): Record<SeedId, number> {
  const counts = Object.fromEntries(SEEDS.map(seed => [seed.id, state.vaseOld?.[seed.id] ?? 0])) as Record<SeedId, number>
  for (const id of state.vase) counts[id] += 1
  return counts
}

function isSeed(value: unknown): value is SeedId {
  return SEEDS.some(seed => seed.id === value)
}
function count(value: unknown): number {
  return Number.isInteger(value) && (value as number) >= 0 ? (value as number) : 0
}

/** 저장값 정리: 아는 씨앗·정수 값만, 밭은 12칸으로 맞추고(옛 6칸 값은 뒤를 빈칸으로), 순지출이 남은 밭 값보다 작아지지 않게 한다. */
export function cleanGarden(saved: unknown): GardenState {
  if (!saved || typeof saved !== 'object') return EMPTY_GARDEN
  const raw = saved as Partial<Record<keyof GardenState, unknown>>
  const list: unknown[] = Array.isArray(raw.plots) ? raw.plots : []
  const plots = Array.from({ length: MAX_PLOTS }, (_, index): Plot | null => {
    const item = list[index] as Partial<Plot> | null | undefined
    if (!item || typeof item !== 'object' || !isSeed(item.seed) || !Number.isInteger(item.plantedAt) || (item.plantedAt as number) < 0) return null
    const plot: Plot = { seed: item.seed, plantedAt: item.plantedAt as number }
    if (Number.isInteger(item.wateredDay)) plot.wateredDay = item.wateredDay as number
    const quality = Math.min(count(item.quality), seedOf(item.seed).daysPerStage * RIPE_STAGE)
    if (quality > 0) plot.quality = quality
    // 새 색 꽃은 규칙표의 모양과 맞을 때만(아니면 그 칸을 비운다 — 씨앗값 없는 칸이 금화를 만들지 않게)
    if (item.hue !== undefined) {
      if (!isHybrid(item.hue) || hybridOf(item.hue).seed !== item.seed) return null
      plot.hue = item.hue
    }
    if (item.bred === true && !plot.hue) plot.bred = true
    // 기능 놀이 칸·다다른 단계: 정수만, 자람 칸 수·꽃 단계 안에서(옛 저장값은 없다 → 넣지 않는다)
    const boost = Math.min(count(item.boost), growNeed(item.seed))
    if (boost > 0) plot.boost = boost
    if (Number.isInteger(item.boostDay) && (item.boostDay as number) >= 0) plot.boostDay = item.boostDay as number
    const peak = Math.min(count(item.peak), RIPE_STAGE)
    if (peak > 0) plot.peak = peak
    // 낱말 팻말: 소문자 영어 낱말만 · 맞힌 날은 'YYYY-MM-DD' 만(겹친 날은 하나로) · 배열이 아니면 옛 밭(옛 별 규칙)
    const sign = cleanSignWord(item.sign)
    if (sign) plot.sign = sign
    if (Array.isArray(item.signDays)) plot.signDays = cleanSignDays(item.signDays)
    if (Number.isInteger(item.signTry) && (item.signTry as number) >= 0) plot.signTry = item.signTry as number
    return plot
  })
  const rawVase: unknown[] = Array.isArray(raw.vase) ? raw.vase : []
  const rawStars: unknown[] = Array.isArray(raw.vaseStars) ? raw.vaseStars : []
  const valid = rawVase.map((id, index) => ({ id, star: rawStars[index] })).filter((item): item is { id: SeedId; star: unknown } => isSeed(item.id))
  const kept = valid.slice(-VASE_LIMIT)
  const vase = kept.map(item => item.id)
  // 잘라 낸 꽃 누계: 저장된 누계 + 상한을 넘은 옛 목록. 거둔 횟수를 넘지 않게(깨진 값으로 꽃이 생기지 않게) 아래에서 묶는다
  const rawOld = raw.vaseOld && typeof raw.vaseOld === 'object' ? raw.vaseOld as Record<string, unknown> : {}
  const storedOld: Partial<Record<SeedId, number>> = {}
  for (const seed of SEEDS) { const n = count(rawOld[seed.id]); if (n > 0) storedOld[seed.id] = n }
  const rolledOld = rollVase(Object.keys(storedOld).length ? storedOld : undefined, valid.slice(0, valid.length - kept.length).map(item => item.id))
  const vaseStars = kept.map(item => (item.star === 2 || item.star === 3 ? item.star : 1) as FlowerStars)
  const refunded = count(raw.refunded)
  // 거둔 횟수는 꽃병 수 이상, 이득은 거둔 횟수 × 한 번의 최대 이득까지만(깨진 값으로 금화가 생기지 않게)
  const oldTotal = Object.values(rolledOld ?? {}).reduce((sum, n) => sum + (n ?? 0), 0)
  const harvests = Math.max(count(raw.harvests), vase.length + oldTotal)
  const earned = Math.min(count(raw.earned), harvests * MAX_HARVEST_BONUS)
  // 깨진 값으로 금화가 생기지 않게: 지불 누계는 최소한 지금 밭의 씨앗 값 + 돌려받은 금화 이상
  const floor = plots.reduce((sum, item) => sum + (item && !item.hue ? seedOf(item.seed).price : 0), 0) + refunded
  const rawDecor: unknown[] = Array.isArray(raw.decor) ? raw.decor : []
  const decor = Array.from({ length: GARDEN_DECOR_SLOTS }, (_, index) => {
    const id = rawDecor[index]
    return isGardenDecor(id) && rawDecor.indexOf(id) === index ? id : null
  })
  const clean: GardenState = { plots, vase, vaseStars, paid: Math.max(count(raw.paid), floor), refunded, earned, harvests, decor }
  if (rolledOld) clean.vaseOld = rolledOld
  const rawBook = raw.book && typeof raw.book === 'object' ? raw.book as Record<string, unknown> : {}
  const book: Partial<Record<HybridId, number>> = {}
  for (const item of HYBRIDS) { const n = Math.min(BOOK_LIMIT, count(rawBook[item.id])); if (n > 0) book[item.id] = n }
  if (Object.keys(book).length) clean.book = book
  if (raw.seenPlots !== undefined) clean.seenPlots = Math.min(MAX_PLOTS, Math.max(PLOT_COUNT, count(raw.seenPlots)))
  if (Number.isInteger(raw.weatherDay) && (raw.weatherDay as number) >= 0) clean.weatherDay = raw.weatherDay as number
  return clean
}

/** 꽃 한 송이를 시장에서 팔 때 받는 금화(고정). 별에 따른 차이는 거둘 때 받는 금화(harvestCoins)에 있다.
 *  시장은 판 수만 기록하므로 이 값을 바꾸면 지난 판매 수입도 바뀐다 — 옛 값(옛 돌려받기 금화의 절반)을 그대로 둔다. */
export function flowerSellPrice(id: SeedId): number {
  return seedOf(id).sell
}

/** 꽃병에서 아직 팔거나 선물하지 않은 꽃 수(종류별) — used 는 시장이 기록한 판/선물한 수 */
export function vaseAvailable(state: GardenState, used: Partial<Record<SeedId, number>>): Record<SeedId, number> {
  const counts = vaseCounts(state)
  for (const seed of SEEDS) counts[seed.id] = Math.max(0, counts[seed.id] - (used[seed.id] ?? 0))
  return counts
}
