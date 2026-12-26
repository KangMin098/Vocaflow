// scripts/kids/voice/queue/queue.mjs
// Q4 대기열(설계 §2.3·§2.4): 대기열 파일·상태·우선순위·하루 몫(생산·고침·시험)·429 멈춤·실패 요청 반 쪼개기·고침 묶음·날마다 한 줄 기록.
// 순수 함수(파일 읽고 쓰기는 load/save 만). 요청 수 셈은 recordCall 한 곳 — run.mjs 가 실제 호출 직전에 꼭 한 번 부른다.
import fs from 'node:fs'
import path from 'node:path'

import { assemble } from './assemble.mjs'
import { PROBE_KIND, blockedReason } from './targets.mjs'
import { HERE } from './config.mjs'

export const QUEUE_FILE = path.join(HERE, 'queue.json')
export const LEDGER_FILE = path.join(HERE, 'ledger.json')
export const INBOX_FILE = path.join(HERE, 'inbox.json')

/** 항목 상태: queued → sent → done | fix(조각 일부 고침으로) | failed(쪼갤 수 없음) · blocked(막힌 종류, 보내지 않음) · split(반으로 쪼개져 대체됨) */
export const STATES = ['queued', 'sent', 'done', 'fix', 'failed', 'blocked', 'split']
export const LANES = ['production', 'fix', 'test']

export const emptyQueue = () => ({ version: 1, approved: null, items: [], days: {}, log: [] })

/** 파일이 없을 때만 fallback. 있는데 못 읽거나(Windows EPERM/EBUSY — 막 rename 된 큰 파일) 깨졌으면 짧게 다시 읽고, 그래도 안 되면 던진다.
 * 21차: 예전엔 어떤 오류든 fallback 을 돌려줘, 장부 fallback(잠금 전에 읽은 옛 장부)이 그대로 다시 쓰여 다른 run 의 변경(뜻 바뀐 문장 다시 넣기)이 사라질 수 있었다. */
export function readJsonFile(file, fallback, { tries = 20, waitMs = 100 } = {}) {
  for (let i = 0; ; i++) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) {
      if (e.code === 'ENOENT') return fallback
      if (i >= tries) throw new Error(`${path.basename(file)} 를 읽지 못함(${e.code ?? e.name}) — 옛 값으로 덮지 않으려 멈춤`)
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, waitMs)
    }
  }
}
export function writeJsonFile(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 1) + '\n')
  // Windows: 다른 프로세스가 잠깐 읽고 있으면 rename 이 EPERM/EBUSY — 짧게 기다렸다 다시(19차 · 거두기 반복 중 한 번 남).
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return } catch (e) {
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code) || i >= 20) throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
    }
  }
}

/** 한도 날: 한국 시간 reset_hour 에 바뀐다. now = Date(주입). 반환 'YYYY-MM-DD'(그 한도 날이 시작된 한국 날짜). */
export function quotaDay(now, resetHourKst = 17) {
  const kst = new Date(now.getTime() + 9 * 3600e3 - resetHourKst * 3600e3)
  return kst.toISOString().slice(0, 10)
}

export function day(q, key) {
  const d = (q.days[key] ??= { tts_calls: { production: 0, fix: 0, test: 0 }, listen_calls: 0, stopped: null, made_seconds: 0, passed: 0, failed: 0 })
  d.group_calls ??= {}
  return d
}

/** 무리(group)별 하루 상한 — 길 몫 안의 작은 몫. 지금은 낱말(cfg.word_daily_max)만. 없으면 Infinity. */
export function groupCap(cfg, group) {
  if (group === 'word' && Number.isFinite(cfg.word_daily_max)) return cfg.word_daily_max
  return Infinity
}
const groupLeft = (q, key, group, cfg) => groupCap(cfg, group) - (day(q, key).group_calls[group] ?? 0)

/** 대기열에 넣기. 막힌 조각이 있는 요청은 blocked 상태로 남기고 보내지 않는다. 같은 id 는 다시 넣지 않는다.
 * 이미 대기·전송 중인 항목에 든 열쇠(글+목소리+말투+모델)는 새 요청에서 뺀다 — 다시 묶여 요청 id 가 달라져도 같은 열쇠를 두 번 보내지 않는다. */
export function enqueue(q, requests, at) {
  const have = new Set(q.items.map((i) => i.id))
  const live = new Set(q.items.filter((i) => i.state === 'queued' || i.state === 'sent').flatMap((i) => i.segments.map((s) => s.key)).filter(Boolean))
  let added = 0, skipped = 0, blocked = 0
  for (const req of requests) {
    if (have.has(req.id)) { skipped++; continue }
    const segs = req.segments.filter((s) => !s.key || !live.has(s.key))
    if (!segs.length) { skipped++; continue }
    const r = segs.length === req.segments.length ? req : { ...req, segments: segs.map((s, j) => ({ ...s, n: j + 1 })), seconds: Math.round(req.seconds * segs.length / req.segments.length * 10) / 10, voices: [...new Set(segs.map((s) => s.voice))], styles: [...new Set(segs.map((s) => s.style))] }
    for (const s of segs) if (s.key) live.add(s.key)
    const why = r.segments.map(blockedReason).find(Boolean)
    q.items.push({ ...r, state: why ? 'blocked' : 'queued', ...(why ? { blocked: why } : {}), tries: 0, added: at, history: [] })
    have.add(r.id)
    why ? blocked++ : added++
  }
  return { added, skipped, blocked }
}

export const remaining = (q, key, lane, cfg) => cfg.budget[lane] - day(q, key).tts_calls[lane]

/** 생산·고침 몫을 한 줄로 쓸 때 같이 쓰는 길(시험 몫은 따로). */
export const SHARED_LANES = ['production', 'fix']
/** 이 요청이 쓸 몫의 길(10차 share): 제 길 몫이 있으면 제 길, share 면 생산↔고침 다른 길, 없으면 null. left = 길별 남은 몫. */
export function budgetLane(left, lane, share = false) {
  if (left[lane] > 0) return lane
  if (share && SHARED_LANES.includes(lane)) { const other = SHARED_LANES.find((l) => l !== lane); if (left[other] > 0) return other }
  return null
}

/** 오늘 보낼 차례(보내기 전 계획). order(선택)로 차례를 먼저 건다. 길마다 제 몫 안에서만 — 시험은 시험 몫만, 생산 몫을 쓰지 못한다. 429 로 멈춘 날은 빈 목록.
 * share(10차 책 끝내기 차례): 생산·고침 몫을 한 줄로 — 차례 앞 요청이 제 길 몫이 없으면 다른 길(생산↔고침) 몫을 쓴다. 하루 합은 그대로. */
export function pickToday(q, key, cfg, order = null, { share = false, skip = null } = {}) {
  const d = day(q, key)
  if (d.stopped) return []
  const left = Object.fromEntries(LANES.map((l) => [l, Math.max(0, remaining(q, key, l, cfg))]))
  const gLeft = {}
  const out = []
  // order(선택) = stock-order.mjs stockComparator(재고 차례) 또는 book-order.mjs bookOrderComparator(책 끝내기 차례). 없으면 옛 차례 그대로.
  const sorted = q.items.filter((i) => i.state === 'queued' && !(skip && skip(i))).sort((a, b) => (order ? order(a, b) : 0) || a.priority - b.priority || a.added?.localeCompare?.(b.added ?? '') || a.id.localeCompare(b.id))
  // order.reorder(선택 · 26차 book-order front): 정렬 뒤 길별 자리 안에서만 앞당김 — 길별 자리 수가 같아 몫 쓰기는 그대로.
  for (const it of order?.reorder ? order.reorder(sorted) : sorted) {
    gLeft[it.group] ??= Math.max(0, groupLeft(q, key, it.group, cfg))
    const lane = budgetLane(left, it.lane, share)
    if (lane && gLeft[it.group] > 0) { out.push(it); left[lane]--; gLeft[it.group]-- }
  }
  return out
}

/** 보낼 수 있는가(429 멈춤·길 몫·무리 몫·하루 한도). group 은 선택. */
export function canSend(q, key, lane, cfg, group = null) {
  const d = day(q, key)
  if (d.stopped) return false
  const total = LANES.reduce((a, l) => a + d.tts_calls[l], 0)
  return remaining(q, key, lane, cfg) > 0 && total < cfg.daily_limit && (group == null || groupLeft(q, key, group, cfg) > 0)
}

/** 실제 TTS 호출 하나를 센다 — 호출 직전에 꼭 한 번. 몫을 넘으면 예외(보내지 않는다). */
export function recordCall(q, key, lane, cfg, group = null) {
  if (!canSend(q, key, lane, cfg, group)) throw new Error(`몫 없음: ${key} ${lane}${group ? `/${group}` : ''}`)
  const d = day(q, key)
  d.tts_calls[lane]++
  if (group) d.group_calls[group] = (d.group_calls[group] ?? 0) + 1
}

/** 429: 그날은 멈춘다. 그 요청은 세어진 채로 다시 대기(다음 날). */
export function stopFor429(q, key, item) {
  day(q, key).stopped = '429'
  item.state = 'queued'
  item.history.push({ day: key, event: '429' })
}

/** 실패한 요청을 반으로 쪼갠다(조각 1개면 failed). 새 항목은 같은 길·우선순위로 대기. */
export function halve(q, item, why, at) {
  item.tries++
  item.history.push({ at, event: 'fail', why })
  if (item.segments.length < 2) { item.state = 'failed'; item.why = why; return [] }
  const mid = Math.ceil(item.segments.length / 2)
  const parts = [item.segments.slice(0, mid), item.segments.slice(mid)].map((segs, i) => ({
    ...item, id: `${item.id}-${i === 0 ? 'a' : 'b'}`, segments: segs.map((s, j) => ({ ...s, n: j + 1 })), seconds: Math.round(item.seconds * segs.length / item.segments.length * 10) / 10,
    voices: [...new Set(segs.map((s) => s.voice))], styles: [...new Set(segs.map((s) => s.style))], state: 'queued', tries: 0, added: at, history: [{ at, event: 'split_from', from: item.id }],
  }))
  item.state = 'split'
  q.items.push(...parts)
  return parts
}

/** 고침 묶음: 검증 실패 조각들을 목소리·말투별로 고침 길(fix) 요청으로 다시 묶어 넣는다. */
export function enqueueFixes(q, failedSegments, cfg, at) {
  // 낱소리 시험(phoneme_probe)은 받아 적기 대조가 늘 어긋난다 — 다시 보내지 않는다(판정은 따로).
  failedSegments = failedSegments.filter((s) => s.kind !== PROBE_KIND)
  if (!failedSegments.length) return { added: 0 }
  const segs = failedSegments.map(({ n, ...s }) => ({ ...s, lane: s.lane === 'test' ? 'test' : 'fix', group: s.group === 'narration' ? 'narration' : s.group, priority: s.priority }))
  return enqueue(q, retryIds(q, assemble(segs, cfg)), at)
}

/**
 * 고침 요청 id 는 조각 열쇠로 정해진다 — 같은 문장이 고침에서 또 실패하면 같은 id 가 되어 enqueue 가 「이미 있음」으로 버렸다
 * (10차 2026-12-23 확인: 그 문장은 대기열에서 영영 빠졌다). 이미 있는 id 면 시도 번호를 붙인다(`<id>-t2`, `-t3` …).
 */
export function retryIds(q, requests) {
  const have = new Set(q.items.map((i) => i.id))
  return requests.map((r) => {
    if (!have.has(r.id)) { have.add(r.id); return r }
    let n = 2
    while (have.has(`${r.id}-t${n}`)) n++
    const id = `${r.id}-t${n}`
    have.add(id)
    return { ...r, id }
  })
}

/** 남은 일과 예상 끝나는 날. 생산·고침·시험 길마다 남은 요청 ÷ 하루 몫, 가장 늦은 날. */
export function projection(q, key, cfg) {
  const left = Object.fromEntries(LANES.map((l) => [l, q.items.filter((i) => i.lane === l && i.state === 'queued').length]))
  const words = q.items.filter((i) => i.group === 'word' && i.state === 'queued').length
  const wordDays = Number.isFinite(groupCap(cfg, 'word')) ? Math.ceil(words / Math.max(1, groupCap(cfg, 'word'))) : 0
  const days = Math.max(0, wordDays, ...LANES.map((l) => Math.ceil(left[l] / Math.max(1, cfg.budget[l]))))
  if (!days) return { left, days, finish: key }
  // 오늘 몫이 다 쓰였거나 멈췄으면 내일부터 센다. 오늘 몫이 남았으면 오늘이 첫날(남은 몫은 다 찼다고 보지 않고 하루로 센다).
  const todayOpen = !day(q, key).stopped && LANES.some((l) => left[l] && remaining(q, key, l, cfg) > 0)
  const d = new Date(`${key}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + (todayOpen ? 0 : 1) + days - 1)
  return { left, days, finish: d.toISOString().slice(0, 10) }
}

/** 날마다 한 줄 기록. */
export function dailyLine(q, key, cfg) {
  const d = day(q, key)
  const used = LANES.reduce((a, l) => a + d.tts_calls[l], 0)
  const p = projection(q, key, cfg)
  return `${key} · 요청 ${used}(생산 ${d.tts_calls.production}·고침 ${d.tts_calls.fix}·시험 ${d.tts_calls.test}) · 받아 적기 ${d.listen_calls} · 만든 ${Math.round(d.made_seconds)}초 · 통과 조각 ${d.passed} · 실패 조각 ${d.failed}${d.stopped ? ` · 멈춤 ${d.stopped}` : ''} · 남은 요청 ${p.left.production + p.left.fix + p.left.test} · 예상 끝 ${p.finish}`
}

/** 승인 범위 열쇠 — 대기열 범위(요청 id 목록)가 바뀌면 다른 열쇠가 된다. */
export function scopeOf(q) {
  const ids = q.items.filter((i) => i.state === 'queued' && i.lane !== 'fix').map((i) => i.id).sort()
  return ids
}
