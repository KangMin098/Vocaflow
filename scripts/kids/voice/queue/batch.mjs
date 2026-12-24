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
export function pickBatch(q, { order = null, max = Infinity } = {}) {
  return q.items.filter(batchEligible)
    .sort((a, b) => (order ? order(a, b) : 0) || a.priority - b.priority || (a.added ?? '').localeCompare(b.added ?? '') || a.id.localeCompare(b.id))
    .slice(0, max)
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
export async function collectBatches(q, { key, resetHour = 17, now = () => new Date(), save = () => {}, log = console.log, fetchImpl = fetch, finish, halve, isStop = () => false } = {}) {
  const out = { pending: 0, done: 0, lost: 0, collected: 0, no_audio: 0, stopped: false }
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
