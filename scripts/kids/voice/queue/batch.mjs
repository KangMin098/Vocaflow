// scripts/kids/voice/queue/batch.mjs
// 배치 길(열리는 책 18차 · 2026-12-25 사용자 「비용 효율을 고려하여 배치로 진행」) — Gemini Batch API(batchGenerateContent)로 소리를 만들고
// 거둔 소리는 대화형 run 과 같은 finishItem(무음 자르기·받아 적기·하나씩 다시 받아 적기·검증·고침 묶음·쪽 잇기)으로 검증한다.
// - 값: 배치는 대화형의 절반 값 · 대화형 하루 100회 몫과 따로 센다(day.batch). 대화형 몫(tts_calls)은 건드리지 않는다.
// - 요청 모양(가이드 검토 2026-12-25, reviews/r18/tts-batch/ab2): 문장마다 part 하나 · 말투는 part 의 speechMetadata.style(정본 말투 전문 그대로) ·
//   마지막 빼고 끝에 쉼 표시. 글에 말투 지시를 넣지 않는다(3.8 TTS 는 글을 그대로 읽는다).
// - 비용 전략: 목소리 하나인 승인 대기 항목만 배치(목소리 둘 = 대화형 run) · 배치에서 두 번 잃은 항목(작업 실패·만료)은 대화형으로 돌린다 ·
//   한 작업 jobSize 요청(결과가 한 응답에 오므로 크기를 묶는다) · 제출 전 예상 초·금액 출력.
// - 상태: 보낸 항목 state 'sent' + item.batch = 작업 이름(대화형 pickToday 는 queued 만 고르므로 겹치지 않는다). q.batches[] 에 작업 기록.
// 열쇠는 헤더로만 보내고 출력하지 않는다. 시계·fetch·finish 는 주입(시험).
import { riffPcm } from '../gemini-tts.mjs'
import { day, quotaDay } from './queue.mjs'

export const API = 'https://generativelanguage.googleapis.com/v1beta'
export const BATCH_TRIES_MAX = 2
const DONE_OK = 'BATCH_STATE_SUCCEEDED'
const DONE_BAD = ['BATCH_STATE_FAILED', 'BATCH_STATE_CANCELLED', 'BATCH_STATE_EXPIRED']

/** generateContent 몸통(목소리 하나). 문장 = part 하나 + speechMetadata.style. */
export function batchBody(item, cfg) {
  if (item.voices.length !== 1) throw new Error(`배치는 목소리 하나만: ${item.id}`)
  const last = item.segments.length - 1
  return {
    contents: [{ role: 'user', parts: item.segments.map((s, i) => ({ text: i < last ? `${s.text} ${cfg.pause_mark}` : s.text, speechMetadata: { style: s.style } })) }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: item.voices[0] } } } },
  }
}

/** 배치에 보낼 수 있는가: 승인 · 대기 · 목소리 하나 · 배치에서 잃은 횟수 상한 미만. */
export const batchEligible = (it) => it.state === 'queued' && it.approved === true && it.voices?.length === 1 && (it.batch_tries ?? 0) < BATCH_TRIES_MAX

/** 보낼 차례(순수). order = run 과 같은 차례 비교(책 끝내기 차례). */
export function pickBatch(q, { order = null, max = Infinity, allowNew = false } = {}) {
  // 책 항목: 그 책 길이 batch 면 보냄 · 새 책(길 없음)은 allowNew(90% 관문 · 시범)일 때만 · interactive 책은 안 보냄. 책 아닌 항목도 allowNew 일 때만.
  const laneOk = (it) => { if (!it.book_id) return allowNew; const l = bookLane(q, it.book_id); return l === 'batch' || (l == null && allowNew) }
  const sorted = q.items.filter((it) => batchEligible(it) && laneOk(it))
    .sort((a, b) => (order ? order(a, b) : 0) || a.priority - b.priority || (a.added ?? '').localeCompare(b.added ?? '') || a.id.localeCompare(b.id))
  return (order?.reorder ? order.reorder(sorted) : sorted).slice(0, max)
}

/** 예상(계획 표시): 요청 · 초 · 배치 값(대화형 값의 절반). */
export function batchEstimate(items, cfg) {
  const seconds = items.reduce((a, i) => a + (i.seconds ?? 0), 0)
  const full = seconds * cfg.tokens_per_second * cfg.dollars_per_million / 1e6
  return { requests: items.length, segments: items.reduce((a, i) => a + i.segments.length, 0), seconds: Math.round(seconds), dollars_batch: Math.round(full * 50) / 100, dollars_interactive: Math.round(full * 100) / 100 }
}

const chunks = (a, n) => { const out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out }

async function call(fetchImpl, url, key, body) {
  const res = await fetchImpl(url, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch { /* 아래에서 실패로 */ }
  return { status: res.status, json, detail: text.slice(0, 200) }
}

/** 제출. 작업 만들기가 거절되면 그 묶음은 대기 그대로(보낸 것으로 표시하지 않는다)하고 멈춘다. */
export async function submitBatches(q, cfg, { key, items, jobSize = 20, now = () => new Date(), save = () => {}, log = console.log, fetchImpl = fetch } = {}) {
  q.batches ??= []
  const qd = quotaDay(now(), cfg.reset_hour_kst)
  const made = []
  for (const group of chunks(items, jobSize)) {
    const display = `vf-tts-${qd}-${q.batches.length + 1}`
    const body = { batch: { display_name: display, input_config: { requests: { requests: group.map((it) => ({ request: batchBody(it, cfg), metadata: { key: it.id } })) } } } }
    const r = await call(fetchImpl, `${API}/models/${cfg.model}:batchGenerateContent`, key, body)
    if (r.status !== 200 || !r.json?.name) { log(`배치 만들기 거절 HTTP ${r.status} ${r.detail ?? ''} — 멈춤(이 묶음 ${group.length} 대기 그대로)`); break }
    const at = now().toISOString()
    const rec = { name: r.json.name, display, at, day: qd, model: cfg.model, ids: group.map((i) => i.id), state: 'pending', collected: [] }
    q.batches.push(rec)
    for (const it of group) { it.state = 'sent'; it.batch = rec.name; it.history.push({ at, event: 'batch_sent', day: qd, batch: rec.name }) }
    const d = day(q, qd); d.batch ??= { jobs: 0, requests: 0, collected: 0 }; d.batch.jobs++; d.batch.requests += group.length
    made.push(rec)
    save()
    log(`배치 ${display} · 요청 ${group.length}`)
  }
  return made
}

/** 작업 결과 줄들 [{ key, response, error }] — 안에 든 결과 또는 결과 파일(JSONL). */
async function resultsOf(job, key, fetchImpl) {
  const inl = job.response?.inlinedResponses?.inlinedResponses
  if (Array.isArray(inl)) return inl.map((x) => ({ key: x.metadata?.key, response: x.response, error: x.error }))
  const file = job.response?.responsesFile
  if (!file) return []
  const res = await fetchImpl(`https://generativelanguage.googleapis.com/download/v1beta/${file}:download?alt=media`, { headers: { 'x-goog-api-key': key } })
  return (await res.text()).split('\n').filter(Boolean).map((l) => { const x = JSON.parse(l); return { key: x.key ?? x.metadata?.key, response: x.response, error: x.error } })
}

/** 응답의 소리(RIFF 면 data 덩이만). 없으면 null. */
export function batchAudio(response) {
  const part = response?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
  if (!part) return null
  const buf = Buffer.from(part.inlineData.data, 'base64')
  if (buf.subarray(0, 4).toString() === 'RIFF') return riffPcm(buf)
  return { pcm: buf, rate: Number(((part.inlineData.mimeType ?? '').match(/rate=(\d+)/) ?? [0, 24000])[1]) }
}

/** 잃은 항목 되돌리기: 다시 대기 · batch_tries++(상한이면 대화형 차례로). */
function returnItem(it, why, at) {
  it.state = 'queued'; delete it.batch
  it.batch_tries = (it.batch_tries ?? 0) + 1
  it.history.push({ at, event: 'batch_lost', why })
}

/**
 * 거두기. 끝난 작업만 — 성공이면 항목마다 finish(소리) → 검증(대화형과 같은 길) · 소리 없으면 halve(대화형과 같음).
 * finish 가 'stop'(받아 적기 429)을 던지면 그 항목은 sent 그대로 두고 멈춘다 — 다음 거두기가 같은 작업에서 이어 간다.
 * deps: finish(item, audio) · halve(item, why) · isStop(e).
 */
export async function collectBatches(q, { key, resetHour = 17, maxItems = Infinity, now = () => new Date(), save = () => {}, log = console.log, fetchImpl = fetch, finish, halve, isStop = () => false } = {}) {
  const out = { pending: 0, done: 0, lost: 0, collected: 0, no_audio: 0, stopped: false, more: false }
  let handled = 0
  for (const rec of (q.batches ?? []).filter((b) => b.state === 'pending')) {
    const r = await call(fetchImpl, `${API}/${rec.name}`, key)
    if (r.status !== 200) { log(`배치 ${rec.display} 조회 HTTP ${r.status} — 다음에`); out.pending++; continue }
    const state = r.json?.metadata?.state ?? r.json?.state
    const at = now().toISOString()
    if (DONE_BAD.includes(state)) {
      for (const id of rec.ids) { const it = q.items.find((i) => i.id === id); if (it?.state === 'sent' && it.batch === rec.name) { returnItem(it, state, at); out.lost++ } }
      rec.state = 'lost'; rec.why = state; rec.closed = at; save(); log(`배치 ${rec.display} ${state} — 항목 대기로`)
      continue
    }
    if (!r.json?.done || state !== DONE_OK) { out.pending++; log(`배치 ${rec.display} ${state ?? '?'} — 기다림`); continue }
    const rows = await resultsOf(r.json, key, fetchImpl)
    const qd = quotaDay(now(), resetHour)
    for (const id of rec.ids) {
      if (rec.collected.includes(id)) continue
      // 한 번에 거둘 수 상한 — 잠금을 오래 잡지 않게(다른 명령이 사이에 들어올 수 있게). 남은 것은 다음 거두기가 같은 작업에서 이어 간다.
      if (handled >= maxItems) { out.more = true; out.pending++; return out }
      handled++
      const it = q.items.find((i) => i.id === id)
      if (!it || it.state !== 'sent' || it.batch !== rec.name) { rec.collected.push(id); continue }
      const row = rows.find((x) => x.key === id)
      const audio = row ? batchAudio(row.response) : null
      if (!audio) {
        it.history.push({ at, event: 'batch_no_audio', batch: rec.name })
        if (row) { halve(it, `batch ${row.error?.message ?? row.response?.candidates?.[0]?.finishReason ?? 'no_audio'}`.slice(0, 160)) } else returnItem(it, 'missing_in_result', at)
        rec.collected.push(id); out.no_audio++; save(); continue
      }
      try { await finish(it, audio) } catch (e) {
        if (!isStop(e)) throw e
        it.history.push({ at: now().toISOString(), event: 'listen_429', day: qd, batch: rec.name })
        out.stopped = true; save(); log(`받아 적기 429 — 거두기 멈춤(${it.id} 다음에 이어서)`)
        return out
      }
      delete it.batch
      it.history.push({ at: now().toISOString(), event: 'batch_collected', batch: rec.name })
      rec.collected.push(id); out.collected++
      const d = day(q, qd); d.batch ??= { jobs: 0, requests: 0, collected: 0 }; d.batch.collected++
      save()
    }
    rec.state = 'done'; rec.closed = now().toISOString(); out.done++; save()
    log(`배치 ${rec.display} 거둠 ${rec.collected.length}/${rec.ids.length}`)
  }
  return out
}

// ── 책마다 한 길(보완 10.2 · 19차) ───────────────────────────────────────────
// 한 책 안에서는 한 길로 만든 클립만 쓴다. 책 길 = q.book_lanes 결정 → 없으면 대화형으로 보낸 적 있으면 interactive → 배치로 보낸 적 있으면 batch → 아니면 null(새 책).
// 배치 통과율이 대화형 기준보다 margin(10%p) 넘게 낮은 책은 대화형으로 돌린다: 그 책의 배치 클립·쪽은 장부에서 옆(aside_batch · aside_pages)으로 옮기고(지우지 않음)
// 그 문장들을 대화형 생산 요청으로 다시 넣는다(승인 범위 안 같은 문장 · approved 이어받음).
export const isBatchItem = (it) => (it.history ?? []).some((h) => h.event === 'batch_sent')
const sentInteractive = (it) => (it.history ?? []).some((h) => h.event === 'sent')

export function bookLane(q, bookId) {
  const d = q.book_lanes?.[bookId]
  if (d?.lane) return d.lane
  const mine = q.items.filter((i) => i.book_id === bookId)
  if (mine.some(sentInteractive)) return 'interactive'
  if (mine.some(isBatchItem)) return 'batch'
  return null
}

/** 통과율(첫 시도 = 생산 길 요청의 판정). */
export function passRate(items) {
  let p = 0, n = 0
  for (const i of items) for (const v of i.verdicts ?? []) { n++; if (v.pass) p++ }
  return { p, n, rate: n ? p / n : null }
}

/** 배치 전체 첫 시도 통과율 — 새 책·책 아닌 항목을 배치로 보낼지(90% 관문). */
export const batchFirstPass = (q) => passRate(q.items.filter((i) => isBatchItem(i) && i.lane === 'production' && i.verdicts))

/** 대화형 기준: 최근 days 한도 날의 대화형 생산 요청 첫 시도 통과율(또렷한 벌). */
export function interactiveBaseline(q, days) {
  return passRate(q.items.filter((i) => !isBatchItem(i) && i.set === 'clear' && i.lane === 'production' && i.verdicts && (i.history ?? []).some((h) => h.event === 'sent' && days.includes(h.day))))
}

/**
 * 책 길 계획(순수). baseline = 대화형 통과율(0~1). 반환 [{ book_id, title, from, lane, rate, p, n, aside_clips, aside_pages, requeue }].
 * - 배치 길 책: 배치 요청이 모두 거둬졌을 때만 판정(sent 남으면 건너뜀). rate < baseline − margin → interactive.
 * - 대화형 길 책인데 장부에 배치 클립이 든 책(섞임) → 배치 클립을 옆으로 · 그 문장 대화형으로.
 */
export function laneDecisions(q, ledger, { baseline, margin = 0.1 } = {}) {
  const batchReq = new Set(q.items.filter(isBatchItem).map((i) => i.id))
  const books = [...new Set(q.items.filter((i) => i.book_id && isBatchItem(i)).map((i) => i.book_id))]
  const out = []
  for (const id of books) {
    if (q.book_lanes?.[id]?.decided) continue
    const mine = q.items.filter((i) => i.book_id === id)
    const bItems = mine.filter(isBatchItem)
    if (bItems.some((i) => i.state === 'sent' && i.batch)) continue
    const from = bookLane(q, id)
    const r = passRate(bItems.filter((i) => i.lane === 'production' && i.verdicts))
    const lane = from === 'interactive' ? 'interactive' : (r.rate != null && r.rate < baseline - margin ? 'interactive' : 'batch')
    const row = { book_id: id, title: bItems[0].title ?? null, from, lane, rate: r.rate == null ? null : Math.round(r.rate * 1000) / 1000, p: r.p, n: r.n, aside_clips: [], aside_pages: [], requeue: [] }
    if (lane === 'interactive') {
      row.aside_clips = Object.entries(ledger.clips ?? {}).filter(([, c]) => c.book_id === id && batchReq.has(c.request)).map(([k]) => k).sort()
      const aside = new Set(row.aside_clips)
      row.aside_pages = Object.entries(ledger.pages ?? {}).filter(([k, p]) => k.startsWith(`${id}/`) && (p.requests ?? [p.request]).some((x) => batchReq.has(x))).map(([k]) => k).sort()
      const live = new Set(mine.filter((i) => i.state === 'queued' || i.state === 'sent').flatMap((i) => i.segments.map((s) => s.key)))
      const seen = new Set()
      for (const it of bItems) for (const s of it.segments) {
        if (seen.has(s.key) || live.has(s.key)) continue
        if (ledger.clips?.[s.key] && !aside.has(s.key)) continue
        seen.add(s.key); row.requeue.push(s.key)
      }
      row.requeue.sort()
    }
    out.push(row)
  }
  return out.sort((a, b) => a.book_id.localeCompare(b.book_id))
}

/** 책 길 적용(장부·대기열 파일만 · 지우지 않음). assembleFn·enqueueFn·retryFn 주입(assemble.mjs·queue.mjs). */
export function applyLanes(q, ledger, plan, cfg, { at, assembleFn, enqueueFn, retryFn }) {
  q.book_lanes ??= {}
  const segOf = new Map()
  for (const it of q.items.filter(isBatchItem)) for (const s of it.segments) if (!segOf.has(s.key)) segOf.set(s.key, s)
  let requeued = 0
  for (const row of plan) {
    q.book_lanes[row.book_id] = { lane: row.lane, decided: true, rate: row.rate, p: row.p, n: row.n, at, rule: 'PLAY_METHOD_ALIGNMENT_DESIGN 보완 10.2' }
    if (row.lane !== 'interactive') continue
    ledger.aside_batch ??= {}; ledger.aside_pages ??= {}
    for (const k of row.aside_clips) { if (ledger.clips[k]) { ledger.aside_batch[k] = { ...ledger.clips[k], aside_at: at }; delete ledger.clips[k] } }
    for (const k of row.aside_pages) { if (ledger.pages?.[k]) { ledger.aside_pages[k] = { ...ledger.pages[k], aside_at: at }; delete ledger.pages[k] } }
    if (!row.requeue.length) continue
    const segs = row.requeue.map((k) => { const { n, ...s } = segOf.get(k); return { ...s, lane: 'production' } })
    const reqs = retryFn(q, assembleFn(segs, cfg))
    enqueueFn(q, reqs, at)
    const ids = new Set(reqs.map((r) => r.id))
    for (const it of q.items) if (ids.has(it.id)) { it.approved = true; it.history.push({ at, event: 'lane_switch', to: 'interactive', why: `배치 통과율 ${row.rate} — 보완 10.2` }) }
    requeued += row.requeue.length
  }
  return { books: plan.length, interactive: plan.filter((r) => r.lane === 'interactive').length, requeued }
}
