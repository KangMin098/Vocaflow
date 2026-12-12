// apps/web/src/lib/play-content/shop-rotation.ts
// 이번 주 특가 — 주 번호로 정해지는 3개(뽑기·확률 구매 없음). 같은 주에는 누구에게나 같은 3개, 20% 할인.
// 주 번호·일 번호는 인자로 받는다. 산 값(paid)을 기록해 지갑 계산이 실제 낸 금화와 맞게 한다.

import { DECORATIONS, type DecorationId } from './decorations'
import { PRICES } from './coins'

export const SALE_COUNT = 3
export const SALE_DISCOUNT = 0.2

/** 일 번호(pet-care dayNumber) → 주 번호(월요일 시작, growth 의 주 계산과 같다) */
export function weekOfDay(day: number): number {
  return Math.floor((day + 3) / 7)
}

/** 이번 주 남은 날(오늘 포함, 1~7) */
export function saleDaysLeft(day: number): number {
  return 7 - (((day + 3) % 7) + 7) % 7
}

export function salePrice(price: number): number {
  return Math.max(1, Math.round(price * (1 - SALE_DISCOUNT)))
}

/** 특가 후보: 상점에서 파는(이벤트가 아닌) 아이템 전부 — 보유 여부와 무관해 주중에 바뀌지 않는다 */
const POOL: readonly DecorationId[] = DECORATIONS.filter(decoration => decoration.rule.kind !== 'event').map(decoration => decoration.id).sort()

export interface SaleItem { id: DecorationId; price: number; salePrice: number }

/** 주 번호로 정해지는 특가 3개(결정적) */
export function weeklySale(week: number): SaleItem[] {
  const pool = [...POOL]
  let seed = ((Math.floor(week) * 2654435761) >>> 0) || 1
  const picked: DecorationId[] = []
  while (picked.length < Math.min(SALE_COUNT, POOL.length)) {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
    picked.push(pool.splice(seed % pool.length, 1)[0])
  }
  return picked.map(id => {
    const tier = DECORATIONS.find(decoration => decoration.id === id)!.tier
    return { id, price: PRICES[tier], salePrice: salePrice(PRICES[tier]) }
  })
}

/** 저장된 낸 값 정리: 아는 아이템·0 이상 정수만 */
export function cleanPaid(saved: unknown): Partial<Record<DecorationId, number>> {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}
  const out: Partial<Record<DecorationId, number>> = {}
  for (const [id, value] of Object.entries(saved as Record<string, unknown>)) {
    if (DECORATIONS.some(decoration => decoration.id === id) && typeof value === 'number' && Number.isInteger(value) && value >= 0) out[id as DecorationId] = value
  }
  return out
}
