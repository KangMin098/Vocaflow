// scripts/kids/voice/queue/book-order.mjs
// 10차(2026-12-23 사용자 지시) — 「책을 끝내는 순서」. 순수 함수(파일·네트워크 없음).
// 차례 파일 book-order.json(대기열 옆 · 런타임 자료)이 있으면 cli run 이 이 차례를 쓴다(--stock 을 주면 재고 차례).
//   ranks: 책 id → 차례(작을수록 먼저) · keys: 조각 열쇠 → 차례(다른 책 요청에 든 문장을 기다리는 책의 차례로 앞당김)
//   nonbook_rank: 책 없는 조각(낱말·이끎·수 세기) · other_rank: 차례 표에 없는 책 · story_offset: 이야기 벌은 또렷한 벌 뒤(같은 책 차례 + 이 값)
//   share_lanes: 생산·고침 몫을 한 줄로(제 길 몫이 없으면 다른 길 몫을 쓴다) · retry_same_day: 같은 문장 하루 보내기 상한(실패 문장 바로 뒤 다시 보냄)
//   front(26차 · 선택): 요청 id 또는 조각 id 목록 — 든 요청을 「제 길」 자리의 맨 앞으로(목록 순서). 길별 자리 수·위치는 그대로라
//     몫 쓰기(share 포함)가 같다 → 다른 길(생산) 차례는 바뀌지 않고, 그 길의 맨 뒤 요청만 다음 날로 밀린다. 다시 보낸 요청(-tN)도 조각 id 로 따라온다.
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

/** front 목록에서의 자리(요청 id 또는 조각 id 가운데 가장 앞) — 없으면 -1. */
export function frontIndex(it, order) {
  const f = order?.front
  if (!Array.isArray(f) || !f.length) return -1
  const hits = [it?.id, ...(it?.segments ?? []).map((s) => s?.id)].map((x) => (x == null ? -1 : f.indexOf(x))).filter((i) => i >= 0)
  return hits.length ? Math.min(...hits) : -1
}

/** 정렬된 차례에서 front 요청을 제 길 자리의 맨 앞으로 옮긴다(길별 자리는 그대로 · 다른 길은 손대지 않음). 새 배열. */
export function applyFront(sorted, order) {
  if (!Array.isArray(order?.front) || !order.front.length) return sorted
  const out = sorted.slice()
  for (const lane of new Set(sorted.map((i) => i.lane))) {
    const pos = [], mine = []
    sorted.forEach((it, i) => { if (it.lane === lane) { pos.push(i); mine.push(it) } })
    const front = mine.filter((it) => frontIndex(it, order) >= 0).sort((a, b) => frontIndex(a, order) - frontIndex(b, order))
    if (!front.length) continue
    ;[...front, ...mine.filter((it) => frontIndex(it, order) < 0)].forEach((it, k) => { out[pos[k]] = it })
  }
  return out
}

/** pickToday 에 넘길 비교 함수 — 차례가 같으면 0(원래 차례로 넘어간다). front 가 있으면 .reorder(정렬 뒤 applyFront)를 단다. */
export function bookOrderComparator(order) {
  const memo = new WeakMap()
  const r = (it) => { if (!memo.has(it)) memo.set(it, itemRank(it, order)); return memo.get(it) }
  const cmp = (a, b) => r(a) - r(b)
  if (Array.isArray(order.front) && order.front.length) cmp.reorder = (sorted) => applyFront(sorted, order)
  return cmp
}

/** 차례 파일 검사 — 모양이 틀리면 이유 문자열, 맞으면 null. */
export function bookOrderProblem(order) {
  if (!order || order.version !== BOOK_ORDER_VERSION) return 'version'
  if (!order.ranks || typeof order.ranks !== 'object') return 'ranks'
  for (const v of Object.values(order.ranks)) if (!Number.isFinite(v)) return 'rank_not_number'
  for (const v of Object.values(order.keys ?? {})) if (!Number.isFinite(v)) return 'key_rank_not_number'
  if (order.front != null && !(Array.isArray(order.front) && order.front.every((x) => typeof x === 'string' && x))) return 'front'
  if (order.retry_same_day != null && !(Number.isInteger(order.retry_same_day) && order.retry_same_day >= 0 && order.retry_same_day <= 2)) return 'retry_same_day'
  return null
}
