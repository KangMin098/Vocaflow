// apps/web/src/lib/learner/hub-book-pick.ts
//
// `/hub` 책 띠의 **레벨 근접 선택** — 순수 함수(서버 전용 의존 없음, 단위 테스트 대상).
//
// 왜: 최신 발행 12권을 그대로 세우면 새로 온 중학생이 C1 고전(데카메론 · 차라투스트라)부터 본다.
//   학습자 V-Level 을 알면 그 CEFR 띠에서 가까운 책을 먼저, 모르면(미진단) A2–B1 을 먼저 세운다.
//   같은 거리 안에서는 입력 순서(= 최신 발행 순)를 그대로 지킨다 — 「최근」 은 동률 해소 기준이다.

const CEFR_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const

/** CEFR 문자열 → 0..5. 모르는 값·null 은 null. */
export function cefrRank(cefr: string | null | undefined): number | null {
  if (!cefr) return null
  const i = (CEFR_ORDER as readonly string[]).indexOf(cefr.trim().toUpperCase())
  return i < 0 ? null : i
}

/**
 * V-Level(0–11) → CEFR 순위. `cefrToVLevel`(A1=1 · A2=2 · B1=4 · B2=6 · C1=8 · C2=10)의 역방향 띠.
 * null·음수는 미진단으로 본다(0 = V0 진단자 → A1 띠).
 */
export function vLevelToCefrRank(vLevel: number | null | undefined): number | null {
  if (typeof vLevel !== 'number' || !Number.isFinite(vLevel) || vLevel < 0) return null
  if (vLevel <= 1) return 0
  if (vLevel <= 3) return 1
  if (vLevel <= 5) return 2
  if (vLevel <= 7) return 3
  if (vLevel <= 9) return 4
  return 5
}

/** 미진단 학습자의 기본 선호 띠 — A2–B1. */
const DEFAULT_BAND: readonly [number, number] = [1, 2]

/** 레벨이 없는 책은 어느 띠에도 가깝다고 말할 수 없다 — 가장 뒤로. */
const UNKNOWN_DISTANCE = 99

/**
 * `books` 는 최신 발행 순으로 들어온다. 학습자 띠와의 CEFR 거리 오름차순으로 다시 세우고
 * (거리 ≤ 1 이 먼저 오게 된다) 동률은 원래 순서(최신)를 유지해 `limit` 권을 돌려준다.
 */
/** CEFR 순위 → V-Level(`cefrToVLevel` 과 같은 값: A1=1 · A2=2 · B1=4 · B2=6 · C1=8 · C2=10). */
const CEFR_V = [1, 2, 4, 6, 8, 10] as const

/**
 * 학습자 칸 거르기에 쓰는 책 칸 — 혼자 읽는 칸(readable_from_v), 없으면 난이도 지수(book_v_level),
 * 그것도 없으면 CEFR 띠의 V 값. 셋 다 없으면 null.
 */
export function bookRung(b: { readableFromV?: number | null; bookVLevel?: number | null; cefr?: string | null }): number | null {
  if (typeof b.readableFromV === 'number' && Number.isFinite(b.readableFromV)) return b.readableFromV
  if (typeof b.bookVLevel === 'number' && Number.isFinite(b.bookVLevel)) return b.bookVLevel
  const r = cefrRank(b.cefr)
  return r === null ? null : CEFR_V[r]
}

export function pickHubBooks<T extends { cefr: string | null; readableFromV?: number | null; bookVLevel?: number | null }>(
  books: readonly T[],
  learnerVLevel: number | null | undefined,
  limit = 12,
): T[] {
  const own = vLevelToCefrRank(learnerVLevel)
  // 학습자 칸을 알면 책 칸(readable_from_v, 없으면 book_v_level)이 칸 + 1 을 넘는 책은 뺀다 —
  // V4 학습자에게 C1·17시간 고전이 서던 결함(6막 2차 #14 · 3차 R3-2). 칸을 전혀 모르는 책도 뺀다
  // (readable_from_v 가 비어 통과한 Canterbury Tales). 남는 책이 없으면 빈 띠 — 화면이 줄을 숨긴다.
  const lv = typeof learnerVLevel === 'number' && Number.isFinite(learnerVLevel) && learnerVLevel >= 0 ? learnerVLevel : null
  const pool =
    lv === null
      ? books
      : books.filter((b) => {
          const r = bookRung(b)
          return r !== null && r <= lv + 1
        })
  const [lo, hi] = own === null ? DEFAULT_BAND : [own, own]
  const distance = (b: T): number => {
    const r = cefrRank(b.cefr)
    if (r === null) return UNKNOWN_DISTANCE
    if (r < lo) return lo - r
    if (r > hi) return r - hi
    return 0
  }
  return pool
    .map((b, i) => ({ b, i, d: distance(b) }))
    .sort((x, y) => x.d - y.d || x.i - y.i)
    .slice(0, limit)
    .map((x) => x.b)
}

/** 학습자 칸 상한을 질의 안에서 건다 — 최신 120권을 자른 뒤 거르면 맞는 책이 잘려 나간다(6막 3차 R3-2). */
export function rungOrFilter(vLevel: number | null): string | null {
  if (typeof vLevel !== 'number' || !Number.isFinite(vLevel) || vLevel < 0) return null
  const cap = Math.floor(vLevel) + 1
  return `readable_from_v.lte.${cap},and(readable_from_v.is.null,book_v_level.lte.${cap})`
}

/** 서재 카드(BookGridCard·BookSpotlight)와 같은 수준 표기 — cefr_band 우선, 없으면 cefr_level(6막 4차 R4-1). */
export function bookShelfCefr(r: { cefr_band?: string | null; cefr_level?: string | null }): string | null {
  return r.cefr_band ?? r.cefr_level ?? null
}
