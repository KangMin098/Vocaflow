// apps/web/src/components/csat/goal/v2/noBook.ts
//
// 교재 0권 자리의 다음 행동 하나(검수 16:45 ②) — 새 화면(screenV2)에서만 쓴다.
//   이웃 교재가 있으면 → 「비슷한 교재 「이름」 로 먼저」(주 행동 = 그 교재 넣기)
//   없고 그 기준 · 자리의 기출이 있으면 → 「지금은 기출 n문항으로」(주 행동 = 그 자리에 가장 많은 유형의 기출 목록 /csat/browse?type=)
//   기출도 0~1문항이면 → 앱 밖 연습 한 줄(링크 없음)
// 기출 수 · 유형은 cell-type-mix.data.json(bank.cellTypeMix) 그대로 — 상수가 아니다.
import { cellTypeMix, kiceTypeLabel, type CellOffer } from '@/lib/csat/map/v5/bank'
import type { Basis, CellId } from '@/lib/csat/map/v5/definition'
import { bookTitle } from '@/lib/csat/map/v5/plain-words'

export type NoBookNext =
  | { kind: 'neighbor'; says: string; offer: CellOffer }
  | { kind: 'past'; says: string; href: string; cta: string; items: number }
  | { kind: 'outside'; says: string }

/** 한 권도 정확히 닿지 않는 자리인가 — 교재가 없거나 보이는 교재가 모두 이웃 단 */
export const noExactBook = (offers: readonly CellOffer[]): boolean => offers.every((o) => o.tier === 'neighbor')

export function noBookNext(basis: Basis, cell: CellId, offers: readonly CellOffer[]): NoBookNext {
  const near = offers.find((o) => o.tier === 'neighbor' && !o.finished)
  if (near) return { kind: 'neighbor', says: `교재 준비 중 · 비슷한 교재 「${bookTitle(near.title)}」 로 먼저`, offer: near }
  const mix = cellTypeMix(basis, cell)
  const items = mix.reduce((a, m) => a + m.n, 0)
  if (items >= 2 && mix[0]) {
    return { kind: 'past', says: `교재 준비 중 · 지금은 기출 ${items}문항으로`, href: `/csat/browse?type=${encodeURIComponent(mix[0].type)}`, cta: `${kiceTypeLabel(mix[0].type)} 기출 보기`, items }
  }
  return { kind: 'outside', says: '교재 준비 중 · 이 자리는 기출도 적어요 — 앱 밖에서 비슷한 유형을 연습해요' }
}
