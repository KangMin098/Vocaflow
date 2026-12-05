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
export function pickHubBooks<T extends { cefr: string | null; readableFromV?: number | null }>(
  books: readonly T[],
  learnerVLevel: number | null | undefined,
  limit = 12,
): T[] {
  const own = vLevelToCefrRank(learnerVLevel)
  // 학습자 칸을 알면 혼자 읽는 칸이 칸 + 1 을 넘는 책은 뺀다 — CEFR 띠가 같아도 V4 학습자에게
  // 6~32시간짜리 B1 고전만 서던 결함(6막 2차 #14). 칸을 모르는 책은 거를 근거가 없어 남긴다.
  const lv = typeof learnerVLevel === 'number' && Number.isFinite(learnerVLevel) && learnerVLevel >= 0 ? learnerVLevel : null
  const pool = lv === null ? books : books.filter((b) => typeof b.readableFromV !== 'number' || b.readableFromV <= lv + 1)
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
