// scripts/kids/voice/queue/book-order.mjs
// 10차(2026-12-23 사용자 지시) — 「책을 끝내는 순서」. 순수 함수(파일·네트워크 없음).
// 차례 파일 book-order.json(대기열 옆 · 런타임 자료)이 있으면 cli run 이 이 차례를 쓴다(--stock 을 주면 재고 차례).
//   ranks: 책 id → 차례(작을수록 먼저) · keys: 조각 열쇠 → 차례(다른 책 요청에 든 문장을 기다리는 책의 차례로 앞당김)
//   nonbook_rank: 책 없는 조각(낱말·이끎·수 세기) · other_rank: 차례 표에 없는 책 · story_offset: 이야기 벌은 또렷한 벌 뒤(같은 책 차례 + 이 값)
//   share_lanes: 생산·고침 몫을 한 줄로(제 길 몫이 없으면 다른 길 몫을 쓴다) · retry_same_day: 같은 문장 하루 보내기 상한(실패 문장 바로 뒤 다시 보냄)
// 한 요청의 차례 = 그 조각들 차례 가운데 가장 앞. 같은 차례 안에서는 원래 차례(priority → added → id).

export const BOOK_ORDER_VERSION = 1

/** 조각 하나의 차례. */
export function segmentRank(s, order) {
  const other = order.other_rank ?? 1e6
  if (!s?.book_id) return order.nonbook_rank ?? other
  const own = order.ranks?.[s.book_id] ?? other
  if (s.set === 'story') return (order.story_offset ?? 2e6) + own
  const byKey = s.key != null ? order.keys?.[s.key] : undefined
  return byKey != null ? Math.min(byKey, own) : own
}

/** 요청 하나의 차례 = 조각 차례의 최소. 조각이 없으면 other_rank. */
export function itemRank(it, order) {
  const segs = it?.segments ?? []
  if (!segs.length) return order.other_rank ?? 1e6
  return Math.min(...segs.map((s) => segmentRank(s, order)))
}

/** pickToday 에 넘길 비교 함수 — 차례가 같으면 0(원래 차례로 넘어간다). */
export function bookOrderComparator(order) {
  const memo = new WeakMap()
  const r = (it) => { if (!memo.has(it)) memo.set(it, itemRank(it, order)); return memo.get(it) }
  return (a, b) => r(a) - r(b)
}

/** 차례 파일 검사 — 모양이 틀리면 이유 문자열, 맞으면 null. */
export function bookOrderProblem(order) {
  if (!order || order.version !== BOOK_ORDER_VERSION) return 'version'
  if (!order.ranks || typeof order.ranks !== 'object') return 'ranks'
  for (const v of Object.values(order.ranks)) if (!Number.isFinite(v)) return 'rank_not_number'
  for (const v of Object.values(order.keys ?? {})) if (!Number.isFinite(v)) return 'key_rank_not_number'
  if (order.retry_same_day != null && !(Number.isInteger(order.retry_same_day) && order.retry_same_day >= 0 && order.retry_same_day <= 2)) return 'retry_same_day'
  return null
}
