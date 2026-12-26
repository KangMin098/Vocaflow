// scripts/kids/voice/queue/plan-enqueue.mjs
// 계획 파일 넣기(27차 · 2026-12-25 조율 승인 4): 리뷰 계획 json 의 segments[] 를 생산 길로 대기열에 넣는다. 순수 함수 — 파일은 cli 가 읽고 쓴다.
// - 계획 파일 sha 는 cli 가 바이트로 대조한다(--confirm-sha). 여기서는 조각을 검사한다.
// - 막힌 종류(BLOCKED_KINDS · 낱소리 시험 · 한국어)는 하나라도 있으면 통째 거절 — 일부만 넣지 않는다.
// - 조각 key 를 다시 셈해 계획 값과 다르면 거절(글·목소리·말투·모델이 계획과 다르다는 뜻). 모델은 지금 설정과 같아야 한다.
// - 장부(통과)·대기/전송 중 열쇠는 뺀다(assemble 의 dedupe + enqueue 의 live). 새로 든 요청만 승인 표시(approved_by = 지시 이름).
import { assemble, dedupe, segmentKey } from './assemble.mjs'
import { enqueue } from './queue.mjs'
import { BLOCKED_KINDS, PROBE_KIND, blockedReason } from './targets.mjs'

const FIELDS = ['id', 'out', 'group', 'kind', 'priority', 'lang', 'text', 'voice', 'style', 'model', 'order']

/** 계획 → 생산 길 조각(순수). 거절 사유가 있으면 예외. */
export function planSegments(plan, cfg) {
  const segs = plan?.segments
  if (!Array.isArray(segs) || !segs.length) throw new Error('계획 파일에 segments 가 없다')
  const why = []
  const ids = new Set()
  const out = segs.map((s, i) => {
    const seg = Object.fromEntries(FIELDS.filter((f) => s[f] !== undefined).map((f) => [f, s[f]]))
    seg.lane = 'production'
    seg.priority = Number.isFinite(s.priority) ? s.priority : 2
    seg.order ??= i
    const tag = s.id ?? `#${i}`
    if (!s.id || !s.text || !s.voice || !s.model || !s.kind || !s.group) why.push(`${tag}: id·text·voice·model·kind·group 필요`)
    if (ids.has(s.id)) why.push(`${tag}: id 중복`)
    ids.add(s.id)
    if (BLOCKED_KINDS.has(s.kind) || s.kind === PROBE_KIND) why.push(`${tag}: 막힌 종류 ${s.kind}`)
    const blocked = blockedReason(seg)
    if (blocked) why.push(`${tag}: ${blocked}`)
    if (s.lane && s.lane !== 'production') why.push(`${tag}: 계획 길 ${s.lane} — 생산 길만`)
    if (cfg?.model && s.model !== cfg.model) why.push(`${tag}: 모델 ${s.model} ≠ 설정 ${cfg.model}`)
    seg.key = segmentKey(seg)
    if (s.key && s.key !== seg.key) why.push(`${tag}: key 다시 셈 불일치`)
    return seg
  })
  if (why.length) throw new Error(`계획 넣기 거절 — ${why.join(' · ')}`)
  return out
}

/**
 * 대기열에 넣기(q 를 바꾼다). by = 승인 출처(사용자·조율 지시 이름).
 * 반환 { added, skipped, blocked, reused, ids, expected, requests } — expected 는 계획 json requests[].id(있으면), ids 는 실제 새로 든 요청.
 */
export function enqueuePlan(q, plan, ledgerClips, cfg, at, by) {
  if (!by) throw new Error('승인 출처(--by)가 필요하다')
  const segs = planSegments(plan, cfg)
  const { fresh, reused } = dedupe(segs, ledgerClips ?? {})
  const requests = fresh.length ? assemble(fresh, cfg) : []
  const before = new Set(q.items.map((i) => i.id))
  const res = enqueue(q, requests, at)
  const ids = []
  for (const it of q.items) {
    if (before.has(it.id) || it.state !== 'queued') continue
    it.approved = true
    it.approved_by = by
    it.history.push({ at, event: 'enqueue_plan', by, plan: plan.kind ?? null })
    ids.push(it.id)
  }
  return { ...res, reused: reused.length, ids, expected: (plan.requests ?? []).map((r) => r.id), requests: requests.map((r) => ({ id: r.id, lane: r.lane, priority: r.priority, group: r.group, segments: r.segments.length })) }
}
