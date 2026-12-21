// scripts/kids/voice/queue/stock-order.mjs
// A4 → B4(2026-12-21 「열리는 책」 지시) — 생산 차례를 재고와 채우는 차례로 정한다. 순수 함수(파일·네트워크 없음).
// 입력 = scripts/play/stock/band-stock.mts 의 JSON(/admin/play 구간별 재고와 같은 함수).
// 차례(B4): ① 또렷한 벌이 일부만 통과한 책의 남은 문장 ② 구간 가(섬 1) 새 책 또렷한 벌 ③ 구간 나 ④ 그 밖 구간 또렷한 벌 ⑤ 이야기 벌.
// 같은 무리 안에서는 채우는 차례(가 → 나 → 다 → 라 섬 6 → 열린 바다)가 앞선 구간 → 원래 차례(priority → added → id).
// 책이 없는 항목(수 이어 세기·이끎·낱말)은 priority 1(약속된 계약 클립)이면 책보다 앞, 그 밖은 책 뒤. 낱말은 무리 몫(word_daily_max)이 따로 막는다.

export const FILL_ORDER = ['ga', 'na', 'da', 'ra_island', 'ra_sea']

/** 구간 차례 — 채우는 차례(보완 3). 재고 표에 없는 구간은 뒤. 반환 Map<band, rank(0부터)>. */
export function bandRanks(stock) {
  const have = new Set((stock?.rows ?? []).map((r) => r.band))
  return new Map(FILL_ORDER.filter((b) => have.has(b)).map((b, i) => [b, i]))
}

/** 또렷한 벌이 일부만 통과 — 하나 이상 있고 전부는 아님. */
export const partialClear = (n) => !!n && n.sentences > 0 && n.clearDone > 0 && n.clearDone < n.sentences
/** (옛 이름 — 두 벌 합계 기준) */
export const partialNarration = (n) => !!n && n.sentences > 0 && n.clearDone + n.storyDone > 0 && n.clearDone + n.storyDone < n.sentences * 2

/** 재고 JSON → 책별 { rank, partial(또렷한 벌 일부), band }. 구간이 여럿이면 가장 앞선 구간. 구간 없는 책은 rank = 구간 수(맨 뒤). */
export function stockRanks(stock) {
  const ranks = bandRanks(stock)
  const books = new Map()
  for (const b of stock?.bookBands ?? []) {
    const r = Math.min(ranks.size, ...b.bands.map((x) => ranks.get(x) ?? ranks.size))
    books.set(b.bookId, { rank: r, partial: partialClear(b.narration), band: [...ranks.entries()].find(([, i]) => i === r)?.[0] ?? null })
  }
  const focus = (stock?.focus && ranks.has(stock.focus)) ? stock.focus : FILL_ORDER.find((b) => ranks.has(b)) ?? null
  return { bands: ranks, books, focus, worst: stock?.worst ?? null }
}

const itemBooks = (it) => [...new Set((it.segments ?? []).map((s) => s.book_id).filter(Boolean))]
const itemSet = (it) => ((it.segments ?? []).some((s) => s.set === 'clear') ? 'clear' : (it.segments ?? []).some((s) => s.set === 'story') ? 'story' : null)

/** 항목 정렬 열쇠 [무리, 구간 차례]. 무리: 0 계약 클립 · 1 또렷한 벌 일부 책 · 2 가 · 3 나 · 4 그 밖 또렷한 · 5 이야기 벌 · 6 그 밖. */
export function itemKey(it, ranks) {
  const ids = itemBooks(it)
  if (!ids.length) return it.priority === 1 ? [0, 0] : [6, 0]
  let best = null
  for (const id of ids) {
    const b = ranks.books.get(id)
    if (b && (!best || b.rank < best.rank || (b.rank === best.rank && b.partial))) best = b
  }
  const rank = best?.rank ?? ranks.bands.size
  if (itemSet(it) === 'story') return [5, rank]
  if (best?.partial) return [1, rank]
  if (best?.band === 'ga') return [2, rank]
  if (best?.band === 'na') return [3, rank]
  return [4, rank]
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

/**
 * 열린 책 기록(B4) — 재고 JSON 의 개발 열림(unmet 빈 책)을 날짜별로 남긴다(같은 날 다시 세면 덮어씀). 순수: 새 history 를 돌려준다.
 * history = { 'YYYY-MM-DD': { open: [bookId…], byBand: { ga: n, … } } }
 */
export function recordOpen(history, date, stock) {
  const open = (stock?.bookBands ?? []).filter((b) => b.unmet.length === 0)
  const byBand = Object.fromEntries((stock?.rows ?? []).map((r) => [r.band, r.dev]))
  return { ...history, [date]: { open: open.map((b) => b.bookId).sort(), byBand } }
}

/** 그날 새로 열린 책 수 — 앞선 기록 날짜에 없던 책. 앞선 기록이 없으면 null(모름). */
export function openedOn(history, date) {
  const days = Object.keys(history).sort()
  const i = days.indexOf(date)
  if (i <= 0) return null
  const prev = new Set(history[days[i - 1]].open)
  return history[date].open.filter((id) => !prev.has(id)).length
}

const BAND_KO = { ga: '가', na: '나', da: '다', ra_island: '라 섬6', ra_sea: '라 열린 바다' }

/**
 * 진행 기록 첫 줄(B4) — 오늘 쓴 요청 수 · 통과 조각 비율 · 오늘 열리게 된 책 수 · 구간별 누계.
 * d = 대기열 하루 기록(queue.mjs day), history = recordOpen 결과.
 */
export function openBooksLine(date, d, history) {
  const used = d ? Object.values(d.tts_calls ?? {}).reduce((a, n) => a + n, 0) : 0
  const pieces = d ? d.passed + d.failed : 0
  const rate = pieces ? `${Math.round((d.passed / pieces) * 100)}%(${d.passed}/${pieces})` : '모름'
  const opened = history[date] ? openedOn(history, date) : null
  const by = history[date]?.byBand ?? {}
  return `${date} · 요청 ${used} · 통과 조각 ${rate} · 오늘 열린 책 ${opened ?? '모름'} · 개발 열림 누계 ${Object.entries(by).map(([b, n]) => `${BAND_KO[b] ?? b} ${n}`).join(' · ') || '모름'}`
}
