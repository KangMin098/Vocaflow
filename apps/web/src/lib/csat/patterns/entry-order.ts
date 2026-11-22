// apps/web/src/lib/csat/patterns/entry-order.ts
//
// B5 들어오기 — 응답지 오답 목록의 「무엇부터」 순서와 까닭 한 줄(순수 함수 · CSAT_ANALYSIS_V2).
// 순서: 다시 볼 화면이 있는 문항 → 놓친 곳을 따라가 볼 수 있는 문항 → 응시자 정답률 구간이 높은데 틀린 문항 → 번호.
// 정답률 숫자는 서버 안에서만 구간(말)으로 바꾼다 — 반환값에 숫자를 싣지 않는다(공통 계약 §6).

import { itemDxHref } from '../diagnosis/item-link'

/** 응시자 정답률 구간 — 화면에는 말로만 나간다 */
export type RateBand = 'high' | 'mid' | 'low'

export const BAND_WORD: Record<RateBand, string> = {
  high: '많은 응시자가 맞힌 문항',
  mid: '응시자 절반쯤이 맞힌 문항',
  low: '많은 응시자가 틀린 문항',
}

/** 정답률(0~1) → 구간. 자료가 없거나 범위 밖이면 null */
export function rateBand(rate: number | null | undefined): RateBand | null {
  if (rate == null || !Number.isFinite(rate) || rate < 0 || rate > 1) return null
  if (rate >= 0.7) return 'high'
  if (rate >= 0.4) return 'mid'
  return 'low'
}

export interface EntryInput {
  no: number
  itemId: string | null
}

export interface EntryRow {
  no: number
  /** 1부터 — 먼저 볼 순서 */
  rank: number
  walkable: boolean
  band: RateBand | null
  /** 왜 이 자리인가 한 줄 */
  reason: string
}

const BAND_ORDER: Record<RateBand, number> = { high: 0, mid: 1, low: 2 }

export function entryReason(hasScreen: boolean, walkable: boolean, band: RateBand | null): string {
  if (!hasScreen) return '다시 볼 화면이 아직 없는 문항이라 뒤에 두었어요.'
  const bandText = band ? `${BAND_WORD[band]}이에요` : '응시자 정답률 자료가 없어요'
  if (walkable) return `놓친 곳을 한 단계씩 따라가 볼 수 있어요 · ${bandText}.`
  if (band === 'high') return '많은 응시자가 맞힌 문항이라 되찾기 쉬운 점수예요.'
  return `${bandText}.`
}

/**
 * 오답을 먼저 볼 순서로. `walkable` = 따라가 보기가 열린 번호, `rate` = 번호 → 응시자 정답률(서버 전용).
 * 같은 구간 안에서는 정답률 높은 순, 마지막은 번호 순 — 결과는 입력 순서와 무관하게 같다.
 */
export function orderEntry(wrongs: readonly EntryInput[], walkable: ReadonlySet<number>, rate: ReadonlyMap<number, number>): EntryRow[] {
  const rows = wrongs.map((w) => {
    const hasScreen = w.itemId !== null
    const walk = hasScreen && walkable.has(w.no)
    const r = rate.get(w.no)
    const band = rateBand(r)
    return { no: w.no, hasScreen, walk, band, r: band ? (r as number) : -1 }
  })
  rows.sort((a, b) =>
    (a.hasScreen ? 0 : 1) - (b.hasScreen ? 0 : 1)
    || (a.walk ? 0 : 1) - (b.walk ? 0 : 1)
    || (a.band ? BAND_ORDER[a.band] : 3) - (b.band ? BAND_ORDER[b.band] : 3)
    || b.r - a.r
    || a.no - b.no)
  return rows.map((x, i) => ({ no: x.no, rank: i + 1, walkable: x.walk, band: x.band, reason: entryReason(x.hasScreen, x.walk, x.band) }))
}

export interface WeakCellInput {
  typeId: string
  answered: number
  correct: number
}

export interface WeakCellWrong {
  typeId: string
  itemId: string | null
  no: number
  sessionId: string
  examLabel?: string
}

export interface WeakCellLink {
  typeId: string
  answered: number
  correct: number
  /** 그 유형의 내 오답 가운데 다시 볼 화면이 있는 수 */
  wrongWithScreen: number
  /** 그 칸의 내 오답 목록(진단 보드) */
  href: string
  /** 그 칸의 다시 볼 오답 문항 화면 — 최근 기록부터 최대 3 */
  items: { href: string; label: string }[]
}

/**
 * 학습지도 약한 칸 → 그 칸(유형)의 내 오답 기출. 칸은 **실제 다시 볼 오답이 있는 유형**에서 고른다(최소 문항 수로 거른
 * 「약한 유형」 셋만 보면 오답과 맞지 않는 칸 하나만 남는다 — F 놓침4). 다시 볼 오답 많은 순 → 정답률 낮은 순 → 유형 id.
 * `wrongs` 는 최근 기록부터(report.wrongAll 순서) — 문항 링크도 그 순서.
 */
export function weakCellLinks(types: readonly WeakCellInput[], wrongs: readonly WeakCellWrong[], base: string, limit = 3): WeakCellLink[] {
  const stat = new Map(types.map((t) => [t.typeId, t]))
  const byType = new Map<string, WeakCellWrong[]>()
  for (const w of wrongs) {
    if (!w.itemId || !w.typeId) continue
    const list = byType.get(w.typeId) ?? []
    if (!list.some((x) => x.itemId === w.itemId)) list.push(w)
    byType.set(w.typeId, list)
  }
  const rateOf = (id: string) => { const t = stat.get(id); return t && t.answered > 0 ? t.correct / t.answered : 1 }
  return [...byType.entries()]
    .sort(([a, x], [b, y]) => y.length - x.length || rateOf(a) - rateOf(b) || (a < b ? -1 : a > b ? 1 : 0))
    .slice(0, limit)
    .map(([typeId, list]) => {
      const t = stat.get(typeId)
      return {
        typeId,
        answered: t?.answered ?? list.length,
        correct: t?.correct ?? 0,
        wrongWithScreen: list.length,
        href: `${base}?tab=records&view=wrong&type=${encodeURIComponent(typeId)}`,
        items: list.slice(0, 3).map((w) => ({ href: itemDxHref(w.itemId as string, w.sessionId), label: w.examLabel ? `${w.examLabel} ${w.no}번` : `${w.no}번` })),
      }
    })
}
