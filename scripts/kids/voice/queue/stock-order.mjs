// scripts/kids/voice/queue/stock-order.mjs
// A4 — 생산 차례를 재고 차이로 정한다(PLAY_METHOD_ALIGNMENT_DESIGN §4 · 어드민 지시 A4). 순수 함수(파일·네트워크 없음).
// 입력 = scripts/play/stock/band-stock.mts 의 JSON(/admin/play 구간별 재고와 같은 함수).
//   1) 개발 기준 최소값과의 차이가 큰 구간의 책부터(같으면 비율)
//   2) 같은 구간이면 낭독이 일부 문장만 통과한 책을 새 책보다 먼저
//   3) 그다음 원래 차례(priority → added → id)
// 책이 없는 항목(수 이어 세기·이끎·낱말)은 priority 1(약속된 계약 클립)이면 책보다 앞, 그 밖은 책 뒤. 낱말은 무리 몫(word_daily_max)이 따로 막는다.

/** 구간 차례 — gapDev 큰 순, 같으면 gapDev/min 큰 순. 반환 Map<band, rank(0부터)>. */
export function bandRanks(stock) {
  const rows = [...(stock?.rows ?? [])].sort((a, b) => b.gapDev - a.gapDev || b.gapDev / b.min - a.gapDev / a.min)
  return new Map(rows.map((r, i) => [r.band, i]))
}

/** 낭독이 일부만 통과 — 두 벌 합계 조각 중 하나 이상 있고 전부는 아님. */
export const partialNarration = (n) => !!n && n.sentences > 0 && n.clearDone + n.storyDone > 0 && n.clearDone + n.storyDone < n.sentences * 2

/** 재고 JSON → 책별 { rank, partial }. 구간이 여럿이면 가장 앞선 구간. 구간 없는 책은 rank = 구간 수(맨 뒤). */
export function stockRanks(stock) {
  const ranks = bandRanks(stock)
  const books = new Map()
  for (const b of stock?.bookBands ?? []) {
    const r = Math.min(ranks.size, ...b.bands.map((x) => ranks.get(x) ?? ranks.size))
    books.set(b.bookId, { rank: r, partial: partialNarration(b.narration) })
  }
  return { bands: ranks, books, worst: [...ranks.entries()].find(([, r]) => r === 0)?.[0] ?? null }
}

const itemBooks = (it) => [...new Set((it.segments ?? []).map((s) => s.book_id).filter(Boolean))]

/** 항목 정렬 열쇠 [단계, 구간 차례, 일부 통과 아님(0/1)]. */
export function itemKey(it, ranks) {
  const ids = itemBooks(it)
  if (!ids.length) return it.priority === 1 ? [0, 0, 0] : [2, 0, 0]
  let rank = ranks.bands.size, partial = false
  for (const id of ids) {
    const b = ranks.books.get(id)
    if (!b) continue
    if (b.rank < rank) { rank = b.rank; partial = b.partial } else if (b.rank === rank) partial ||= b.partial
  }
  return [1, rank, partial ? 0 : 1]
}

/** pickToday 에 넘길 비교 함수 — 열쇠가 같으면 0(원래 차례로 넘어간다). */
export function stockComparator(ranks) {
  return (a, b) => {
    const x = itemKey(a, ranks), y = itemKey(b, ranks)
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]
    return 0
  }
}

/**
 * 하루에 낭독이 완성된 책 — 두 벌이 그 책의 되풀이 아닌 모든 문장에 생긴 날(가장 늦은 made).
 * directions = 연출표 목록(narration-directions.json · stem-ten-directions.json). 반환 { 'YYYY-MM-DD': [book_id…] } 와 아직 안 된 책 수.
 */
export function booksCompletedByDay(ledger, directions) {
  const have = new Map()
  for (const c of Object.values(ledger?.clips ?? {})) {
    if (!c.book_id || !c.sentence || !c.set) continue
    const k = `${c.book_id}/${c.set}/${c.sentence}`
    if (!have.has(k) || have.get(k) > c.made) have.set(k, c.made)
  }
  const byDay = {}
  let open = 0
  for (const d of directions) {
    const ids = d.sentences.filter((s) => !s.refrain_of).map((s) => s.id)
    if (!ids.length) continue
    let last = ''
    let done = true
    for (const id of ids) for (const set of ['clear', 'story']) {
      const m = have.get(`${d.book_id}/${set}/${id}`)
      if (!m) { done = false; break } else if (m > last) last = m
    }
    if (done) (byDay[last] ??= []).push(d.book_id)
    else open++
  }
  return { byDay, open }
}

/** 진행 기록 첫 줄 — 「하루 낭독 완성 책 수」. days 는 최근 날 수. */
export function completionLine(result, days = 7) {
  const keys = Object.keys(result.byDay).sort().slice(-days)
  const total = Object.values(result.byDay).reduce((a, v) => a + v.length, 0)
  return `하루 낭독 완성(두 벌·모든 문장) 책 수: ${keys.length ? keys.map((k) => `${k} ${result.byDay[k].length}`).join(' · ') : '아직 0'} · 누적 ${total} · 미완 ${result.open}`
}
