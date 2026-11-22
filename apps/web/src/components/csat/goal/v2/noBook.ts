// apps/web/src/components/csat/goal/v2/noBook.ts
//
// 교재 0권 자리의 다음 행동 하나(검수 16:45 ②) — 새 화면(screenV2)에서만 쓴다.
//   이웃 교재가 있으면 → 「비슷한 교재 「이름」 로 먼저」(주 행동 = 그 교재 넣기)
//   없고 그 기준 · 자리의 기출이 있으면 → 「지금은 기출 n문항으로」(주 행동 = 그 자리 기출 목록 /csat/browse?type=<가장 많은 유형>&level=<자리 난도>
//     · 고1 · 고2 기준은 &kind=hakpyeong&grade=N 을 더해 n 과 같은 시험만 · 검수 17:27 ③)
//   그 자리 기출이 0문항이면 → 같은 과제의 다른 난도에서 가장 많은 유형 전체 목록(난도 없이)
//   그것도 없으면 → 앱 밖 연습 한 줄(링크 없음)
// 기출 수 · 유형은 cell-type-mix.data.json(bank.cellTypeMix) 그대로 — 상수가 아니다.
import { cellTypeMix, kiceTypeLabel, type CellOffer } from '@/lib/csat/map/v5/bank'
import { parseCell, type Basis, type CellId } from '@/lib/csat/map/v5/definition'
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
  const p = parseCell(cell)
  const exam = basis === 'g1' || basis === 'g2' ? `&kind=hakpyeong&grade=${basis === 'g1' ? 1 : 2}` : ''
  if (items >= 1 && mix[0] && p) {
    return { kind: 'past', says: `교재 준비 중 · 지금은 기출 ${items}문항으로`, href: `/csat/browse?type=${encodeURIComponent(mix[0].type)}&level=${p.level}${exam}`, cta: `${kiceTypeLabel(mix[0].type)} 기출 보기`, items }
  }
  // 그 난도에 문항이 없으면 — 같은 과제의 다른 난도 구성에서 가장 많은 유형 전체(난도 없이)
  const wide = p ? new Map<string, number>() : null
  if (p && wide) for (const lv of [1, 2, 3, 4]) for (const m of cellTypeMix(basis, `${p.task}-D${lv}` as CellId)) wide.set(m.type, (wide.get(m.type) ?? 0) + m.n)
  const top = wide ? [...wide].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] : undefined
  if (top) {
    return { kind: 'past', says: `교재 준비 중 · 이 난도 기출은 없어요 — 같은 유형 기출 ${top[1]}문항으로`, href: `/csat/browse?type=${encodeURIComponent(top[0])}${exam}`, cta: `${kiceTypeLabel(top[0])} 기출 보기`, items: 0 }
  }
  return { kind: 'outside', says: '교재 준비 중 · 이 자리는 기출도 적어요 — 앱 밖에서 비슷한 유형을 연습해요' }
}
