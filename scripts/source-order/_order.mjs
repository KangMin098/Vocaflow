// scripts/source-order/_order.mjs — 원천 자리 주문(source_slot_order) 집행의 순수 판단(DB · 파일 없음 · 시험 대상)
//
// 옛 작업 E 집필 길(D:/workspace/vocaflow-csat-redesign-20261114/_h/write · e8-*):
//   입력 = 집필 계획(chunks/<무리>/PLAN.json 의 글 자리: level H1|H2|H3 · target_type · seed · target_requirement)
//   출력 = out/<무리>/articles/*.article.json + E8_RESULT.json { planned, passed, rate, by_level } + JUDGE.json(되읽기 판정).
//   씨앗 · 설계 · 집필 · 되읽기는 Codex/에이전트가 돈다(e8-orders-r* → e8-continue). 이 도구는 그 입력(요청)을 만들고 결과를 주문에 되돌린다.

export const BAND_LEVEL = Object.freeze({ hak1: 'H1', hak2: 'H2', top: 'H3', below: 'M2' })

/** 주문 고르기 — --id 면 그 주문(write · queued 여야), --next 면 가장 오래된 write · queued. 없으면 { error }. */
export function pickOrder(orders, { id = null, next = false } = {}) {
  const writable = (o) => o.kind === 'write' && o.status === 'queued'
  if (id) {
    const o = orders.find((x) => x.id === id)
    if (!o) return { error: 'not_found' }
    if (!writable(o)) return { error: `not_writable(${o.kind}/${o.status})` }
    return { order: o }
  }
  if (next) {
    const o = [...orders].filter(writable).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || String(a.id).localeCompare(String(b.id)))[0]
    return o ? { order: o } : { error: 'no_queued_write' }
  }
  return { error: 'need_id_or_next' }
}

/** 집필 요청 — 작업 E 실행기에 넘길 값. 무리 이름은 주문 id 에서 정해진다(재실행 안전: 같은 주문 → 같은 요청). */
export function buildWriteRequest(order) {
  const level = BAND_LEVEL[order.band]
  if (!level) throw new Error(`band ${order.band} 에 수준이 없다`)
  return {
    order_id: order.id,
    group: `order-${String(order.id).slice(0, 8)}`,
    band: order.band,
    level,
    target_type: order.type,
    count: order.target_count,
    stop_rule: order.stop_rule ?? { min_pass_rate: 0.6, max_fail_rounds: 2 },
    note: order.note ?? null,
  }
}

/**
 * 결과 되돌리기 — 이미 넣은 무리는 건너뛰고(재실행 안전) 새 무리마다 라운드 하나를 더한다.
 *   prev: 지금 progress({ done, rounds:[{ group, pass_rate, planned, passed }] })
 *   results: [{ group, planned, passed }] (E8_RESULT.json 에서)
 * 반환: { progress, added } — done = 통과 글 누계(target_count 까지 셈은 하지 않는다 · 상태 판단은 nextStatus).
 */
export function mergeRounds(prev, results) {
  const rounds = Array.isArray(prev?.rounds) ? [...prev.rounds] : []
  const seen = new Set(rounds.map((r) => r.group))
  let added = 0
  for (const r of results) {
    if (!r?.group || seen.has(r.group)) continue
    const planned = Number(r.planned) || 0
    const passed = Number(r.passed) || 0
    if (planned <= 0) continue
    rounds.push({ group: r.group, planned, passed, pass_rate: Math.round((passed / planned) * 1000) / 1000 })
    seen.add(r.group)
    added++
  }
  return { progress: { ...(prev ?? {}), done: rounds.reduce((s, r) => s + r.passed, 0), rounds }, added }
}

/** DB source_slot_order_should_stop 와 같은 규칙(화면 · 미리보기용 — 최종 판정은 DB 가 한다). */
export function shouldStop(stopRule, progress) {
  const min = Number(stopRule?.min_pass_rate ?? 0.6)
  const k = Math.max(Number.parseInt(stopRule?.max_fail_rounds ?? 2, 10) || 2, 1)
  const rounds = Array.isArray(progress?.rounds) ? progress.rounds : []
  if (rounds.length < k) return false
  return rounds.slice(-k).every((r) => r?.pass_rate != null && Number(r.pass_rate) < min)
}

/** 다음 상태 — 멈춤 규칙 > 목표 도달(done) > 계속(running). */
export function nextStatus(order, progress) {
  if (shouldStop(order.stop_rule, progress)) return 'stopped'
  if ((progress?.done ?? 0) >= order.target_count) return 'done'
  return 'running'
}
