// scripts/kids/voice/queue/run.mjs
// 대기열 돌리기 — 실제 TTS 호출이 일어나는 유일한 길(cli.mjs run 이 부른다). 승인된 항목만, 그날 몫만, 7초 간격, 429 면 그날 멈춤.
// 한 클립 한 요청 길(gemini-tts.mjs)은 그대로 두고 그 위에 얹는다: loadKey·toWav·listen 을 다시 쓴다.
// 통과한 조각만 파일·장부에 쓴다(검증 실패 조각은 파일·장부·꾸러미 어디에도 들어가지 않는다). DB 쓰기 없음. 키는 출력하지 않는다.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { listen, loadKey, toWav } from '../gemini-tts.mjs'
import { requestBody } from './assemble.mjs'
import { ROOT } from './config.mjs'
import { canSend, dailyLine, day, enqueueFixes, halve, pickToday, quotaDay, recordCall, stopFor429 } from './queue.mjs'
import { cutWithFallback, floatToPcm, joinPage, parseTimes, pcmToFloat, rangesFromTimes, slice, timesPrompt } from './split.mjs'
import { parseNumbered, transcribePrompt, verifyRequest } from './verify.mjs'

const API = 'https://generativelanguage.googleapis.com/v1beta'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')

/** 한 번만 보낸다(다시 두드리지 않는다). 반환 { status, json }. */
async function postOnce(url, body, key) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch { /* 본문이 JSON 이 아니면 아래에서 실패로 다룬다 */ }
  return { status: res.status, json, detail: text.slice(0, 200) }
}

async function listenModel(key) {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } })
  const names = ((await res.json()).models ?? []).map((m) => m.name.replace(/^models\//, ''))
  return names.filter((n) => /^gemini-[\d.]+-flash$/.test(n)).sort().reverse()[0] || names.find((n) => /flash/.test(n) && !/tts|image|live|audio/.test(n))
}

function decodeAudio(json) {
  const audio = (json?.steps ?? []).flatMap((s) => s.content ?? []).find((c) => c.type === 'audio' && c.data)
  if (!audio) return null
  const buf = Buffer.from(audio.data, 'base64')
  if (buf.subarray(0, 4).toString() === 'RIFF') return { pcm: buf.subarray(44), rate: buf.readUInt32LE(24) }
  return { pcm: buf, rate: Number(((audio.mime_type ?? '').match(/rate=(\d+)/) ?? [0, 24000])[1]) }
}

async function generate(model, parts, key) {
  const r = await postOnce(`${API}/models/${model}:generateContent`, { contents: [{ parts }], generationConfig: { temperature: 0 } }, key)
  if (r.status !== 200) throw new Error(`받아 적기 HTTP ${r.status}`)
  return (r.json?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim()
}

/**
 * 대기열 한 날 돌리기. deps 로 시계·저장·로그를 주입한다.
 * 승인(item.approved === true)이 없는 항목은 보내지 않는다. VOICE_GEN_APPROVED=1 이 없으면 시작하지 않는다.
 */
export async function runDay(q, ledger, cfg, { now = () => new Date(), save, log = console.log, env = process.env } = {}) {
  if (env.VOICE_GEN_APPROVED !== '1') throw new Error('생성 잠김: VOICE_GEN_APPROVED=1 필요')
  const key = loadKey()
  if (!key) throw new Error('Gemini 키 없음')
  const qd = quotaDay(now(), cfg.reset_hour_kst)
  const listenName = await listenModel(key)
  const todo = pickToday(q, qd, cfg).filter((i) => i.approved === true)
  log(`한도 날 ${qd} · 보낼 차례 ${todo.length} · 받아 적기 ${listenName}`)
  let first = true
  for (const item of todo) {
    if (!canSend(q, qd, item.lane, cfg)) continue
    if (!first) await sleep(cfg.spacing_ms)
    first = false
    recordCall(q, qd, item.lane, cfg) // 실제 호출 직전에 한 번 — 요청 수 = 실제 호출 수
    item.state = 'sent'
    item.history.push({ at: now().toISOString(), event: 'sent', day: qd })
    let res
    try { res = await postOnce(`${API}/interactions`, requestBody(item, cfg), key) } catch (e) { res = { status: 0, detail: String(e.message ?? e) } }
    if (res.status === 429) { stopFor429(q, qd, item); save(); log(`429 — ${qd} 멈춤`); break }
    const audio = res.status === 200 ? decodeAudio(res.json) : null
    if (!audio) { halve(q, item, `HTTP ${res.status} ${res.detail ?? ''}`.trim(), now().toISOString()); save(); continue }
    await finishItem(q, ledger, cfg, item, audio, { key, listenName, qd, now })
    save()
  }
  const line = dailyLine(q, qd, cfg)
  q.log = [...q.log.filter((l) => !l.startsWith(qd)), line]
  save()
  log(line)
  return line
}

async function finishItem(q, ledger, cfg, item, { pcm, rate }, { key, listenName, qd, now }) {
  const d = day(q, qd)
  const samples = pcmToFloat(pcm)
  d.made_seconds += samples.length / rate
  const n = item.segments.length
  let cut = cutWithFallback(samples, rate, n, [cfg.silence_seconds, ...(cfg.silence_fallback_seconds ?? [])])
  if (!cut.ok && n > 1) {
    d.listen_calls++
    const heardTimes = parseTimes(await generate(listenName, [{ inlineData: { mimeType: 'audio/wav', data: toWav(pcm, rate).wav.toString('base64') } }, { text: timesPrompt(item.segments.map((s) => s.text)) }], key).catch(() => ''))
    cut = rangesFromTimes(heardTimes, n, samples.length / rate)
  }
  if (!cut.ok) {
    d.failed += n
    item.state = 'fix'; item.why = cut.why ?? 'split_mismatch'
    enqueueFixes(q, item.segments, cfg, now().toISOString())
    markApproved(q, item)
    return
  }
  const pieces = slice(samples, rate, cut.ranges)
  const heard = new Array(n).fill(null)
  for (let at = 0; at < n; at += cfg.transcribe_batch) {
    const part = pieces.slice(at, at + cfg.transcribe_batch)
    const wavs = part.map((p) => toWav(floatToPcm(p), rate).wav)
    d.listen_calls++
    const text = await generate(listenName, [...wavs.map((w) => ({ inlineData: { mimeType: 'audio/wav', data: w.toString('base64') } })), { text: transcribePrompt(part.length) }], key).catch(() => '')
    let lines = parseNumbered(text, part.length)
    if (!lines) { // 번호가 어긋나면 하나씩
      lines = []
      for (const w of wavs) { d.listen_calls++; lines.push(await listen(w, { lang: 'en' }, { listen: listenName }, key).catch(() => null)) }
    }
    lines.forEach((l, i) => { heard[at + i] = l })
  }
  const verdicts = verifyRequest(item, pieces, rate, heard, cfg)
  const failed = []
  const made = now().toISOString().slice(0, 10)
  verdicts.forEach((v, i) => {
    const seg = item.segments[i]
    if (!v.pass) { failed.push({ ...seg, why: v.reasons }); return }
    const { wav, seconds } = toWav(floatToPcm(pieces[i]), rate)
    const file = path.join(seg.out.startsWith('/') ? path.join(ROOT, 'apps/web/public') : ROOT, seg.out)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, wav)
    ledger.clips[seg.key] = { id: seg.id, aliases: seg.aliases ?? [], out: seg.out, sha256: sha(wav), seconds: Math.round(seconds * 100) / 100, model: cfg.model, voice: seg.voice, style: seg.style, made, request: item.id, n: seg.n, ...(seg.book_id ? { book_id: seg.book_id, set: seg.set, sentence: seg.sentence } : {}) }
  })
  d.passed += verdicts.length - failed.length
  d.failed += failed.length
  item.verdicts = verdicts.map((v) => ({ id: v.id, pass: v.pass, reasons: v.reasons }))
  item.state = failed.length ? 'fix' : 'done'
  if (failed.length) { enqueueFixes(q, failed, cfg, now().toISOString()); markApproved(q, item) }
  // 또렷한 낭독은 한 요청이 책 차례 그대로라 바로 잇는다. 이야기 낭독은 인물 목소리로 요청이 갈리므로
  // 그 쪽의 모든 문장이 (어느 요청에서든) 통과해 장부에 들었을 때 클립 파일을 문장 차례대로 잇는다.
  if (!failed.length && item.group === 'narration' && item.set === 'clear') writePages(ledger, item, pieces, rate, cfg)
  else if (item.group === 'narration' && item.set === 'story') writeStoryPages(q, ledger, item, cfg)
}

const pageOf = (sentence) => Number(String(sentence).slice(1, 3))

/**
 * 이야기 낭독 쪽 중 문장이 다 모인 것(순수). 대기열 전체에서 같은 책·벌·쪽 문장을 모아 order 차례로 놓고,
 * 모든 문장이 장부 clips 에 있을 때만 돌려준다(요청이 여럿으로 갈려도 된다). 반환 [{ page, clips }].
 */
export function readyStoryPages(q, ledger, book_id, set = 'story', pages = null) {
  const want = new Map()
  for (const it of q.items) for (const s of it.segments ?? []) {
    if (s.book_id !== book_id || s.set !== set || !s.sentence) continue
    const p = pageOf(s.sentence)
    if (pages && !pages.has(p)) continue
    if (!want.has(p)) want.set(p, new Map())
    want.get(p).set(s.sentence, s.order ?? 0)
  }
  const clips = Object.values(ledger?.clips ?? {}).filter((c) => c.book_id === book_id && c.set === set)
  const out = []
  for (const [page, sentences] of [...want].sort((a, b) => a[0] - b[0])) {
    const order = [...sentences].sort((a, b) => a[1] - b[1] || String(a[0]).localeCompare(String(b[0])))
    const got = order.map(([sentence]) => clips.find((c) => c.sentence === sentence))
    if (got.every(Boolean)) out.push({ page, clips: got })
  }
  return out
}

/** WAV(PCM16 모노) 버퍼 → { samples, rate }. */
export function readWav(buf) {
  let at = 12, rate = 24000
  while (at + 8 <= buf.length) {
    const id = buf.toString('ascii', at, at + 4), size = buf.readUInt32LE(at + 4)
    if (id === 'fmt ') rate = buf.readUInt32LE(at + 12)
    if (id === 'data') return { samples: pcmToFloat(Buffer.from(buf.subarray(at + 8, at + 8 + size))), rate }
    at += 8 + size + (size % 2)
  }
  throw new Error('wav_data_missing')
}

/** 이야기 낭독 쪽 소리(순수에 가깝게 — 읽기만 주입). 반환 [{ key, record, wav }]. */
export function storyPageRecords(q, ledger, item, cfg, read) {
  const touched = new Set(item.segments.map((s) => pageOf(s.sentence)))
  return readyStoryPages(q, ledger, item.book_id, 'story', touched).map(({ page, clips }) => {
    let rate = 24000
    const pieces = clips.map((c) => { const w = readWav(read(c.out)); rate = w.rate; return w.samples })
    const joined = joinPage(pieces, rate, cfg.page_gap_seconds)
    const { wav } = toWav(floatToPcm(joined.samples), rate)
    const out = `/kids/media/narr/${item.book_id}/page-${String(page).padStart(2, '0')}-story.wav`
    const record = { out, sha256: sha(wav), seconds: Math.round(joined.seconds * 100) / 100, sentences: clips.map((c) => c.sentence), starts: joined.starts, requests: clips.map((c) => c.request), request: item.id, model: cfg.model, style: clips[0].style }
    return { key: `${item.book_id}/story/${page}`, record, wav }
  })
}

function writeStoryPages(q, ledger, item, cfg) {
  for (const { key, record, wav } of storyPageRecords(q, ledger, item, cfg, (out) => fs.readFileSync(path.join(ROOT, 'apps/web/public', out)))) {
    const file = path.join(ROOT, 'apps/web/public', record.out)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, wav)
    ;(ledger.pages ??= {})[key] = record
  }
}

/** 고침 묶음 새 항목은 승인된 항목에서 나왔으면 승인을 이어받는다(조각 모두 승인 항목 출신). */
function markApproved(q, item) {
  if (item.approved !== true) return
  const keys = new Set(item.segments.map((s) => s.key))
  for (const it of q.items) if (it.state === 'queued' && it.approved == null && it.segments.every((s) => keys.has(s.key))) it.approved = true
}

/** 쪽 소리로 다시 잇기 + 문장 시각(낭독 요청이 모두 통과했을 때). */
function writePages(ledger, item, pieces, rate, cfg) {
  const byPage = new Map()
  item.segments.forEach((s, i) => { const p = Number(String(s.sentence).slice(1, 3)); if (!byPage.has(p)) byPage.set(p, []); byPage.get(p).push({ s, piece: pieces[i] }) })
  for (const [page, list] of byPage) {
    const joined = joinPage(list.map((x) => x.piece), rate, cfg.page_gap_seconds)
    const { wav } = toWav(floatToPcm(joined.samples), rate)
    const out = `/kids/media/narr/${item.book_id}/page-${String(page).padStart(2, '0')}-${item.set}.wav`
    const file = path.join(ROOT, 'apps/web/public', out)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, wav)
    ;(ledger.pages ??= {})[`${item.book_id}/${item.set}/${page}`] = { out, sha256: sha(wav), seconds: Math.round(joined.seconds * 100) / 100, sentences: list.map((x) => x.s.sentence), starts: joined.starts, request: item.id, model: cfg.model, style: list[0].s.style }
  }
}
