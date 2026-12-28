// scripts/source-order/_order.mjs — 원천 자리 주문(source_slot_order) 집행의 순수 판단(DB · 파일 없음 · 시험 대상)
//
// 옛 작업 E 집필 길(D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_h/write · e8-*):
//   입력 = 집필 계획(chunks/<무리>/PLAN.json 의 글 자리: level H1|H2|H3 · target_type · seed · target_requirement)
//   출력 = out/<무리>/articles/*.article.json + E8_RESULT.json { planned, passed, rate, by_level } + JUDGE.json(되읽기 판정).
//   씨앗 · 설계 · 집필 · 되읽기는 Codex/에이전트가 돈다(e8-orders-r* → e8-continue). 이 도구는 그 입력(요청)을 만들고 결과를 주문에 되돌린다.

import { spanFit } from './_order-fit.mjs'

export const BAND_LEVEL =Object.freeze({ hak1: 'H1', hak2: 'H2', top: 'H3', below: 'M2' })

/** 주문 고르기 — --id 면 그 주문(kind · queued 여야), --next 면 가장 오래된 그 kind · queued. 없으면 { error }. */
export function pickOrder(orders, { id = null, next = false, kind = 'write' } = {}) {
  const writable = (o) => o.kind === kind && o.status === 'queued'
  if (id) {
    const o = orders.find((x) => x.id === id)
    if (!o) return { error: 'not_found' }
    if (!writable(o)) return { error: `not_writable(${o.kind}/${o.status})` }
    return { order: o }
  }
  if (next) {
    const o = [...orders].filter(writable).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || String(a.id).localeCompare(String(b.id)))[0]
    return o ? { order: o } : { error: `no_queued_${kind}` }
  }
  return { error: 'need_id_or_next' }
}

/** 집필 요청 — 작업 E 실행기에 넘길 값. 무리 이름은 주문 id 에서 정해진다(재실행 안전: 같은 주문 → 같은 요청). */
export function buildWriteRequest(order, { count = null, round = 1 } = {}) {
  const level = BAND_LEVEL[order.band]
  if (!level) throw new Error(`band ${order.band} 에 수준이 없다`)
  const base = `order-${String(order.id).slice(0, 8)}`
  return {
    order_id: order.id,
    // 라운드 2 부터는 무리 이름에 -r<N> 을 붙여 앞 라운드 파일과 겹치지 않게 한다.
    group: round > 1 ? `${base}-r${round}` : base,
    band: order.band,
    level,
    target_type: order.type,
    // 작은 묶음(--count) — 주문 전체가 아니라 이번 라운드 편수만.
    count: count ?? order.target_count,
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
    // read 라운드는 pass_rate 를 직접 준다(띠 안 비율 · readRound) — 없으면 통과/계획.
    rounds.push({ ...r, group: r.group, planned, passed, pass_rate: r.pass_rate != null ? Number(r.pass_rate) : Math.round((passed / planned) * 1000) / 1000 })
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

// ── read 주문(원천을 읽어서 채움) ─────────────────────────────────────────────
// 판정 길(작업 G census · 원장 1.1): census-export1_1(무리 LIST) → 깊은 읽기 실행 → census-ledger-export → source-ledger-load
//   → 띠 판정(v21-judge) → _f/long-a/band-rows-any → ledger-band-load. 이 도구는 고를 글 목록(ids 파일)을 만들고, 적재 뒤 수율을 라운드로 되돌린다.

/** 읽기 무리 이름 — 같은 주문 · 같은 라운드 → 같은 이름. */
export const readGroup = (order, round = 1) => `order-${String(order.id).slice(0, 8)}-r${round}`

/**
 * 원장에 판정이 없는 글 고르기 — 권리 사용 가능(copyright_safe_in_kr) · 표시 전용 아님 · 본문 있음 · 보관 아님 · 그 원천.
 *   rows: [{ id, source, source_id, status, copyright_safe_in_kr, display_only, has_content }] · judged: Set(원장에 있는 글 id)
 * 순서는 id 차례(재실행 안전 — 같은 DB → 같은 목록). 빠진 까닭은 수로 돌려준다.
 */
export function selectReadCandidates(rows, judged, { source, count }) {
  const drop = {}
  const no = (k) => void (drop[k] = (drop[k] ?? 0) + 1)
  const out = []
  for (const r of [...rows].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
    if (out.length >= count) break
    if (r.source !== source) { no('other_source'); continue }
    if (r.status === 'archived') { no('archived'); continue }
    if (judged.has(r.id)) { no('already_judged'); continue }
    if (r.copyright_safe_in_kr !== true) { no('rights'); continue }
    if (r.display_only) { no('display_only'); continue }
    if (!r.has_content) { no('empty_body'); continue }
    out.push({ id: r.id, source_id: r.source_id })
  }
  return { picked: out, dropped: drop }
}

/**
 * 거름 초안(paper-filter ORDER_DRAFT.json 의 articles)에서 고르기 — 초안 차례 그대로 · 같은 관문(selectReadCandidates 와 같음)을 다시 건다.
 *   draft: [{ id, source, source_id, candidates:[[from, to, words]…] }] · rows/judged 는 selectReadCandidates 와 같음.
 *   초안 글이 DB 에 없거나 source_id 가 다르면 not_in_db / source_id_changed 로 센다(조용히 빼지 않고 수로 돌려줌).
 *   picked 에는 후보 문단 번호(candidate_paras)를 같이 싣는다.
 */
export function selectReadFromDraft(rows, judged, draft, { source, count }) {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const drop = {}
  const no = (k) => void (drop[k] = (drop[k] ?? 0) + 1)
  const out = []
  for (const d of draft) {
    if (out.length >= count) break
    const r = byId.get(d.id)
    if (d.source !== source) { no('other_source'); continue }
    if (!r) { no('not_in_db'); continue }
    if (r.source_id !== d.source_id) { no('source_id_changed'); continue }
    const { picked, dropped } = selectReadCandidates([r], judged, { source, count: 1 })
    if (!picked.length) { for (const k of Object.keys(dropped)) no(k); continue }
    out.push({ ...picked[0], candidate_paras: (d.candidates ?? []).map((c) => [...c]) })
  }
  return { picked: out, dropped: drop }
}

/** 읽기 요청(ids 파일 꼴 = census-export1_1 의 ids_file: { batch, count, rows:[{id, source_id}] } + 주문 꼬리표). */
export function buildReadRequest(order, picked, round = 1) {
  if (!order.source) throw new Error('read 주문에 source 가 없다')
  return { batch: readGroup(order, round), order_id: order.id, source: order.source, band: order.band, target_type: order.type, count: picked.length, rows: picked }
}

/**
 * 읽기 라운드 — 그 무리 글들의 적재 결과로.
 *   stats: { group, articles(요청 글 수), judged(원장에 든 글), passage_spans, band_spans(그 band · in/edge · 해시 일치), typed_spans(그 중 as_type = 주문 유형) }
 * pass_rate = band_spans / passage_spans(지문 구간 중 그 띠 안 비율) · 판정이 하나도 없으면 null 라운드(아직 적재 전 — 넣지 않는다).
 */
export function readRound(stats) {
  if (!stats || !(stats.judged > 0)) return null
  const passage = Number(stats.passage_spans) || 0
  return {
    group: stats.group, planned: Number(stats.articles) || 0, judged: stats.judged, passage_spans: passage,
    passed: Number(stats.band_spans) || 0, typed: Number(stats.typed_spans) || 0,
    pass_rate: passage > 0 ? Math.round(((Number(stats.band_spans) || 0) / passage) * 1000) / 1000 : 0,
  }
}

/** 조달 길 — 주문 note 의 route=P1~P6(없으면 null · 결과 표에 쓰지 않는다). */
export function routeOfNote(note) {
  const m = /\broute\s*=\s*(P[1-6])\b/.exec(String(note ?? ''))
  return m ? m[1] : null
}

const BAND_RANK = { below: 0, hak1: 1, hak2: 2, top: 3, above: 4 }
/**
 * 읽기 라운드 → source_slot_order_result 한 행(admin_source_route_pass_rates 가 읽음).
 *   inserted = 지문 구간 수 · passed = 주문 띠 in · edge 구간 · 나머지는 닫힌 탈락 코드로:
 *   주문 띠보다 낮은 띠 → band_too_easy · 높은 띠(above 포함) → band_too_hard · 주문 띠인데 out → other · 띠 판정 없음 → other.
 *   유형 자리에 실제로 붙은 수(typed)는 결과 표에 따로 칸이 없고 닫힌 코드에 type_mismatch 가 없어(DB CHECK) note 에 「typed=n/passed」 로 남긴다.
 *   bands: [{ exam_band, band_fit }](그 무리 지문 구간의 띠 판정 · 해시 일치분). round = 주문 progress.rounds 안 차례(1부터) — 같은 라운드는 같은 행(멱등).
 *   W6(_order-fit): spec(specForOrder) 와 fitOf(bands 와 같은 차례의 { mode, register, structure })를 주면 띠 통과 구간을 갈래 · 구조 요건으로 한 번 더 보고
 *     안 맞음 까닭 genre_mismatch · structure_missing 을 reject_codes 에 더한다. passed 는 띠 통과 그대로(길별 통과율 정의 유지) — 그래서 이 두 코드는
 *     「띠는 통과했지만 규격 밖」인 수이고, 끝까지 맞는 수는 note 의 fit=n/passed · 판정 없는 수는 genre?= · struct?= 로 남긴다(지어내지 않음).
 */
export function readResultRow(order, { round, passageSpans, bands, typed, group, spec, fitOf }) {
  const route = routeOfNote(order.note)
  if (!route) return { row: null, why: 'no_route_in_note' }
  const codes = {}
  const add = (k, n = 1) => void (codes[k] = (codes[k] ?? 0) + n)
  const want = BAND_RANK[order.band]
  let passed = 0
  const fit = { pass: 0, genre: 0, structure: 0 }
  bands.forEach((b, i) => {
    if (b.exam_band === order.band && (b.band_fit === 'in' || b.band_fit === 'edge')) {
      passed++
      if (!fitOf) return
      const f = spanFit(order, spec ?? null, { band: b, ...(fitOf[i] ?? {}) })
      if (f.code) add(f.code)
      else fit.pass++
      for (const u of f.unjudged) fit[u]++
      return
    }
    const r = BAND_RANK[b.exam_band]
    if (r == null || b.exam_band === order.band) add('other')
    else add(r < want ? 'band_too_easy' : 'band_too_hard')
  })
  const missing = Math.max(0, passageSpans - bands.length)
  if (missing) add('other', missing)
  return {
    row: { order_id: order.id, round, route, inserted: passageSpans, passed, reject_codes: codes, note: `group=${group} · typed=${typed}/${passed} (${order.type})${fitOf ? ` · fit=${fit.pass}/${passed} · genre?=${fit.genre} · struct?=${fit.structure}${spec ? '' : ' · spec?'}` : ''}` },
    why: null,
  }
}
