// apps/web/src/lib/play-factory/material-inventory.ts
/**
 * 레벨(섬)별 재료 재고(PLAY_MOTTO_DESIGN §8.2) — 순수 집계. 레벨 열이 없어 elements.level 로 센다(PROGRESS R5).
 * 세는 법(출발값):
 *   central    = 일곱 재료가 모두 있는 꾸러미(materialReadiness.central)
 *   today      = 소리·글·질문이 있는 꾸러미(materialReadiness.today)
 *   listenSets = 낭독 소리와 내용 질문이 모두 있는 꾸러미 한 권 = 듣기 묶음 하나
 *   outputTasks= 다시 말하기 그림 + 문형 + 허용 문장 수(말하기·쓰기 그림 과제 한 개씩)
 * 반려(rejected) 꾸러미는 세지 않는다. 같은 책의 여러 개정은 최신 하나만 센다.
 */
import { MIN_INVENTORY, STAIRS, materialReadiness, type InventoryKey } from '@/lib/play-content/motto'
import { bundleMaterials, type PlayBookBundleElements } from './book-bundle'

export interface InventoryBundle { book_id: string; revision: number; status: string; elements: Partial<PlayBookBundleElements> }
export interface LevelInventory { level: number; counts: Record<InventoryKey, number>; shortage: InventoryKey[] }
export interface MaterialInventory { levels: LevelInventory[]; unleveled: number; minimum: typeof MIN_INVENTORY }

const KEYS = Object.keys(MIN_INVENTORY) as InventoryKey[]

export function aggregateMaterialInventory(bundles: readonly InventoryBundle[]): MaterialInventory {
  const latest = new Map<string, InventoryBundle>()
  for (const b of bundles) {
    if (b.status === 'rejected') continue
    const prev = latest.get(b.book_id)
    if (!prev || b.revision > prev.revision) latest.set(b.book_id, b)
  }
  const levels = new Map<number, Record<InventoryKey, number>>(STAIRS.map(level => [level, { central: 0, today: 0, listenSets: 0, outputTasks: 0 }]))
  let unleveled = 0
  for (const b of latest.values()) {
    const level = b.elements?.level
    const row = typeof level === 'number' ? levels.get(level) : undefined
    if (!row) { unleveled += 1; continue }
    const materials = bundleMaterials(b.elements)
    const ready = materialReadiness(materials)
    if (ready.central) row.central += 1
    if (ready.today) row.today += 1
    if (!ready.missing.includes('narration') && !ready.missing.includes('questions')) row.listenSets += 1
    row.outputTasks += (ready.missing.includes('retell') ? 0 : materials.retell!.length) + (ready.missing.includes('patterns') ? 0 : materials.patterns!.length) + (materials.allowed_sentences?.filter(s => typeof s === 'string' && s.trim()).length ?? 0)
  }
  return {
    levels: [...levels.entries()].map(([level, counts]) => ({ level, counts, shortage: KEYS.filter(key => counts[key] < MIN_INVENTORY[key]) })),
    unleveled,
    minimum: MIN_INVENTORY,
  }
}
