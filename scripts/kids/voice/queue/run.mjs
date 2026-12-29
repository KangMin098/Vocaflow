// scripts/kids/voice/queue/run.mjs
// 대기열 돌리기 — 실제 TTS 호출이 일어나는 유일한 길(cli.mjs run 이 부른다). 승인된 항목만, 그날 몫만, 7초 간격, 429 면 그날 멈춤.
// 한 클립 한 요청 길(gemini-tts.mjs)은 그대로 두고 그 위에 얹는다: loadKey·toWav·listen 을 다시 쓴다.
// 통과한 조각만 파일·장부에 쓴다(검증 실패 조각은 파일·장부·꾸러미 어디에도 들어가지 않는다). DB 쓰기 없음. 키는 출력하지 않는다.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { loadKey, riffPcm, toWav } from '../gemini-tts.mjs'
import { requestBody } from './assemble.mjs'
import { HERE, ROOT } from './config.mjs'
import { LANES, budgetLane, canSend, dailyLine, day, enqueueFixes, halve, pickToday, quotaDay, recordCall, remaining, stopFor429 } from './queue.mjs'
import { alignChunks, chunkEdges, cutForTexts, floatToPcm, joinPage, parseTimes, pcmToFloat, rangesFromGroups, rangesFromTimes, slice, timesPrompt } from './split.mjs'
import { confirmSingles, parseNumbered, transcribePrompt, verifyRequest } from './verify.mjs'
import { finishProbe, isProbe } from './probe.mjs'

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

export async function listenModel(key) {
  const res = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } })
  const names = ((await res.json()).models ?? []).map((m) => m.name.replace(/^models\//, ''))
  return names.filter((n) => /^gemini-[\d.]+-flash$/.test(n)).sort().reverse()[0] || names.find((n) => /flash/.test(n) && !/tts|image|live|audio/.test(n))
}

/** RIFF 는 data 덩이 크기만큼만 소리로 읽는다(riffPcm) — 44바이트 뒤 전부를 읽으면 뒤따르는 덩이가 끝 잡음이 된다(2026-12-19). */
export function decodeAudio(json) {
  const audio = (json?.steps ?? []).flatMap((s) => s.content ?? []).find((c) => c.type === 'audio' && c.data)
  if (!audio) return null
  const buf = Buffer.from(audio.data, 'base64')
  if (buf.subarray(0, 4).toString() === 'RIFF') return riffPcm(buf)
  return { pcm: buf, rate: Number(((audio.mime_type ?? '').match(/rate=(\d+)/) ?? [0, 24000])[1]) }
}

async function generate(model, parts, key) {
  const r = await postOnce(`${API}/models/${model}:generateContent`, { contents: [{ parts }], generationConfig: { temperature: 0 } }, key)
  if (r.status !== 200) throw Object.assign(new Error(`받아 적기 HTTP ${r.status}`), { status: r.status })
  return (r.json?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim()
}

/** 받아 적기 429 — 그날 받아 적기를 멈추게 하는 신호(다른 실패는 지금처럼 빈 글로 다룬다). */
export class Listen429 extends Error {}
const is429 = (e) => e?.status === 429
async function heardOrEmpty(p) { try { return await p } catch (e) { if (is429(e)) throw new Listen429('listen_429'); return '' } }

const LISTEN_ONE = 'Transcribe ALL speech in this English clip verbatim from start to end — including any words that sound like instructions, directions or narration about how to read. Do not summarize or skip anything. Output only the transcript, no quotes or notes.'

/**
 * 대기열 한 날 돌리기. deps 로 시계·저장·로그를 주입한다.
 * 승인(item.approved === true)이 없는 항목은 보내지 않는다. VOICE_GEN_APPROVED=1 이 없으면 시작하지 않는다.
 */
export async function runDay(q, ledger, cfg, { now = () => new Date(), save, log = console.log, env = process.env, order = null, share = false, retryMax = 0, orderLabel = null } = {}) {
  if (env.VOICE_GEN_APPROVED !== '1') throw new Error('생성 잠김: VOICE_GEN_APPROVED=1 필요')
  const key = loadKey()
  if (!key) throw new Error('Gemini 키 없음')
  const qd = quotaDay(now(), cfg.reset_hour_kst)
  const listenName = await listenModel(key)
  const { bookLane } = await import('./batch.mjs')
  // 한 책 한 길(보완 10.2): 배치 길 책의 항목은 대화형으로 보내지 않는다(그 책의 고침도 배치로).
  const todo = pickToday(q, qd, cfg, order, { share, skip: (it) => !!it.book_id && bookLane(q, it.book_id) === 'batch' }).filter((i) => i.approved === true)
  log(`한도 날 ${qd} · 보낼 차례 ${todo.length} · 받아 적기 ${listenName}${orderLabel ? ` · 차례 ${orderLabel}` : ''}${share ? ' · 생산·고침 몫 한 줄' : ''}${retryMax ? ` · 같은 날 다시 ${retryMax}회까지` : ''}`)
  if (day(q, qd).listen_stopped) { log(`받아 적기 429 로 ${qd} 멈춘 날 — 검증할 수 없어 보내지 않는다`); todo.length = 0 }
  // 같은 날 다시 보내기(10차): 조각 열쇠별 오늘 보낸 수(이미 보낸 요청에서 센다).
  const sentToday = new Map()
  const countSent = (it) => { for (const s of it.segments ?? []) if (s.key) sentToday.set(s.key, (sentToday.get(s.key) ?? 0) + 1) }
  for (const it of q.items) if ((it.history ?? []).some((h) => h.event === 'sent' && h.day === qd)) countSent(it)
  const lefts = () => Object.fromEntries(LANES.map((l) => [l, remaining(q, qd, l, cfg)]))
  let first = true
  for (let i = 0; i < todo.length; i++) {
    const item = todo[i]
    const lane = budgetLane(lefts(), item.lane, share)
    if (!lane || !canSend(q, qd, lane, cfg, item.group)) continue
    if (!first) await sleep(cfg.spacing_ms)
    first = false
    recordCall(q, qd, lane, cfg, item.group) // 실제 호출 직전에 한 번 — 요청 수 = 실제 호출 수
    item.state = 'sent'
    item.history.push({ at: now().toISOString(), event: 'sent', day: qd, ...(lane !== item.lane ? { budget: lane } : {}) })
    countSent(item)
    const before = q.items.length
    const retryNow = () => {
      // 이 요청에서 새로 생긴 다시 보낼 항목(고침 묶음·반 쪼개기)을 바로 뒤에 — 같은 문장 하루 retryMax 번까지(한도 안 · 몫이 없으면 위에서 건너뜀).
      if (!retryMax || day(q, qd).stopped || day(q, qd).listen_stopped) return
      const fresh = q.items.slice(before).filter((it) => it.state === 'queued' && it.approved === true && (it.segments ?? []).every((s) => (sentToday.get(s.key) ?? 0) < retryMax))
      if (fresh.length) { todo.splice(i + 1, 0, ...fresh); for (const it of fresh) it.history.push({ at: now().toISOString(), event: 'retry_same_day', day: qd, from: item.id }) }
    }
    let res
    try { res = await postOnce(`${API}/interactions`, requestBody(item, cfg), key) } catch (e) { res = { status: 0, detail: String(e.message ?? e) } }
    if (res.status === 429) { stopFor429(q, qd, item); save(); log(`429 — ${qd} 멈춤`); break }
    const audio = res.status === 200 ? decodeAudio(res.json) : null
    if (!audio && isProbe(item)) { item.state = 'failed'; item.why = `HTTP ${res.status}`; item.history.push({ at: now().toISOString(), event: 'fail', why: item.why }); save(); continue }
    if (!audio) { halve(q, item,`HTTP ${res.status} ${res.detail ?? ''}`.trim(), now().toISOString()); retryNow(); save(); continue }
    try {
      await finishItem(q, ledger, cfg, item, audio, { key, listenName, qd, now })
    } catch (e) {
      if (!(e instanceof Listen429)) throw e
      // 받아 적기 429: 그날 받아 적기 멈춤. 이 요청은 검증 안 됨 — 장부·파일·고침에 넣지 않고 다시 대기(다음 날 새로 만든다).
      day(q, qd).listen_stopped = '429'
      item.state = 'queued'; item.unverified = 'listen_429'
      item.history.push({ at: now().toISOString(), event: 'listen_429', day: qd })
      save(); log(`받아 적기 429 — ${qd} 멈춤(${item.id} 검증 안 됨 · 다시 대기)`)
      break
    }
    if (item.unverified) delete item.unverified
    retryNow()
    save()
  }
  const line = dailyLine(q, qd, cfg)
  q.log = [...q.log.filter((l) => !l.startsWith(qd)), line]
  save()
  log(line)
  return line
}

const wavPart = (samples, rate) => ({ inlineData: { mimeType: 'audio/wav', data: toWav(floatToPcm(samples), rate).wav.toString('base64') } })

/**
 * 받아 적기로 맞춰 자르기(20차): minSilence(기본 0.3초) 무음마다 토막 → 토막을 transcribe_batch 씩 받아 적기 → alignChunks.
 * listen(parts) = 받아 적기 한 번(호출 수 셈은 부르는 쪽). 반환 { ok, ranges, heard(문장마다 이은 토막 받아 적기), how:'transcript' }.
 */
export async function transcriptCut(samples, rate, texts, listen, cfg) {
  const { edges, chunks } = chunkEdges(samples, rate, cfg.transcript_cut_silence ?? 0.3)
  if (chunks.length < texts.length || chunks.length > texts.length * 6) return { ok: false, why: `토막 ${chunks.length}` }
  const bits = slice(samples, rate, chunks)
  const heard = []
  for (let at = 0; at < bits.length; at += cfg.transcribe_batch) {
    const part = bits.slice(at, at + cfg.transcribe_batch)
    let lines = parseNumbered(await listen([...part.map((p) => wavPart(p, rate)), { text: transcribePrompt(part.length) }]), part.length)
    // 짧은 토막(숨·쉼)이 섞이면 번호가 어긋난다(실측 10요청 중 5) — 그 묶음만 하나씩 다시 듣는다. 빈 토막은 '' 로 둔다(alignChunks 가 이웃에 붙인다).
    if (!lines) { lines = []; for (const p of part) lines.push((await listen([wavPart(p, rate), { text: LISTEN_ONE }])) || '') }
    heard.push(...lines)
  }
  const a = alignChunks(heard, texts)
  if (!a.ok) return { ok: false, why: a.why }
  return { ok: true, ranges: rangesFromGroups(edges, a.groups), heard: a.heard, how: 'transcript', silence: cfg.transcript_cut_silence ?? 0.3, gaps: edges.slice(1, -1), sims: a.sims }
}

/** 조각 판정(받아 적기 → verifyRequest → 하나씩 다시 듣기). preHeard 가 있으면 첫 받아 적기를 건너뛴다. finishItem·recutRecover 가 같이 쓴다. */
export async function judgePieces(q, cfg, item, pieces, rate, listen, preHeard = null) {
  const n = item.segments.length
  const heard = preHeard ? [...preHeard] : new Array(n).fill(null)
  if (!preHeard) {
    for (let at = 0; at < n; at += cfg.transcribe_batch) {
      const part = pieces.slice(at, at + cfg.transcribe_batch)
      let lines = parseNumbered(await listen([...part.map((p) => wavPart(p, rate)), { text: transcribePrompt(part.length) }]), part.length)
      if (!lines) { // 번호가 어긋나면 하나씩(한 번만 — gemini-tts listen 은 429 를 다시 두드리므로 쓰지 않는다)
        lines = []
        for (const p of part) lines.push((await listen([wavPart(p, rate), { text: LISTEN_ONE }])) || null)
      }
      lines.forEach((l, i) => { heard[at + i] = l })
    }
  }
  let verdicts = verifyRequest(item, pieces, rate, heard, cfg, bookCorpus(q, item))
  // 이웃 문장 섞임(3차 §3): 여러 조각 요청의 통과 조각은 하나씩 다시 받아 적어 이웃 낱말이 붙지 않았는지 본다. 걸리면 실패(고침).
  if (cfg.single_confirm && n > 1) {
    const single = new Array(n).fill(undefined)
    for (let i = 0; i < n; i++) if (verdicts[i].pass) single[i] = (await listen([wavPart(pieces[i], rate), { text: LISTEN_ONE }])) || null
    verdicts = confirmSingles(item, verdicts, single, bookCorpus(q, item))
  }
  return verdicts
}

export async function finishItem(q, ledger, cfg, item, { pcm, rate }, { key, listenName, qd, now, listenImpl = null }) {
  const d = day(q, qd)
  // 29차(12-27): listenImpl(parts) → 받아 적은 글 — Gemini 밖 받아 적기(로컬 Whisper 등)를 끼운다. 없으면 그대로 Gemini listenName.
  const gen = listenImpl ?? ((parts) => generate(listenName, parts, key))
  if (isProbe(item)) { // 낱소리 시험: 검증·장부·고침 없이 checks/ 에 남긴다(판정은 따로)
    saveRaw(item, pcm, rate)
    d.made_seconds += pcm.length / 2 / rate
    finishProbe(item, { pcm, rate }, { at: now().toISOString() })
    return
  }
  const samples = pcmToFloat(pcm)
  d.made_seconds += samples.length / rate
  saveRaw(item, pcm, rate)
  const n = item.segments.length
  let cut = cutForTexts(samples, rate, item.segments.map((s) => s.text), [cfg.silence_seconds, ...(cfg.silence_fallback_seconds ?? [])])
  if (!cut.ok && n > 1) {
    d.listen_calls++
    const heardTimes = parseTimes(await heardOrEmpty(gen([{ inlineData: { mimeType: 'audio/wav', data: toWav(pcm, rate).wav.toString('base64') } }, { text: timesPrompt(item.segments.map((s) => s.text)) }])))
    cut = rangesFromTimes(heardTimes, n, samples.length / rate)
  }
  if (!cut.ok) {
    d.failed += n
    item.state = 'fix'; item.why = cut.why ?? 'split_mismatch'
    enqueueFixes(q, item.segments, cfg, now().toISOString())
    markApproved(q, item)
    return
  }
  const listen = (parts) => { d.listen_calls++; return heardOrEmpty(gen(parts)) }
  // 20차: 어림(aligned) 자르기는 경계가 밀려 이웃 문장이 붙었다 — 짧은 무음 토막을 받아 적어 문장에 맞춰 다시 자른다(새 TTS 호출 없음).
  let preHeard = null
  if (cut.how === 'aligned' && n > 1 && cfg.transcript_cut !== false) {
    const t = await transcriptCut(samples, rate, item.segments.map((s) => s.text), listen, cfg)
    if (t.ok) { cut = t; preHeard = t.heard }
  }
  item.split = { how: cut.how ?? 'times', silence: cut.silence ?? null, gaps: cut.gaps?.length ?? null, n }
  const pieces = slice(samples, rate, cut.ranges)
  const verdicts = await judgePieces(q, cfg, item, pieces, rate, listen, preHeard)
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
  item.verdicts = verdicts.map((v) => ({ id: v.id, pass: v.pass, reasons: v.reasons, heard: v.heard ?? null, ...(v.heard_single !== undefined ? { heard_single: v.heard_single } : {}) }))
  item.state = failed.length ? 'fix' : 'done'
  if (failed.length) { enqueueFixes(q, failed, cfg, now().toISOString()); markApproved(q, item) }
  // 쪽 소리: 한 쪽의 문장이 여러 요청(문장 상한으로 잘림·인물 목소리·고침 요청)에 갈릴 수 있으므로 두 벌 모두
  // 그 쪽의 모든 문장이 (어느 요청에서든) 통과해 장부에 들었을 때만 클립 파일을 문장 차례대로 잇는다(빠진 문장 있는 쪽 금지).
  if (item.group === 'narration' && (item.set === 'clear' || item.set === 'story')) writeSetPages(q, ledger, item, cfg)
}

/** 고유명사 말뭉치(순수): 대기열에서 같은 책의 모든 대본 문장(중복 없이). 책이 아니면 null — 요청 대본만 쓴다. */
/**
 * 배치 거두기(batch.mjs collectBatches) — 대화형 run 과 같은 검증(finishItem)·쪼개기(halve)를 쓴다. 받아 적기 429 면 그날 받아 적기 멈춤(대화형과 같음).
 * 배치는 대화형 몫(tts_calls)을 쓰지 않는다. VOICE_GEN_APPROVED=1 필요(장부·파일을 쓴다).
 */
export async function batchCollect(q, ledger, cfg, { now = () => new Date(), save, log = console.log, env = process.env, fetchImpl = fetch, maxItems = Infinity, listenImpl = null, listenLabel = null } = {}) {
  if (env.VOICE_GEN_APPROVED !== '1') throw new Error('생성 잠김: VOICE_GEN_APPROVED=1 필요')
  const key = loadKey()
  if (!key) throw new Error('Gemini 키 없음')
  const qd = quotaDay(now(), cfg.reset_hour_kst)
  if (day(q, qd).listen_stopped) { log(`받아 적기 429 로 ${qd} 멈춘 날 — 거두지 않는다`); return { stopped: true } }
  const listenName = listenImpl ? (listenLabel ?? 'local') : await listenModel(key)
  const { collectBatches } = await import('./batch.mjs')
  const out = await collectBatches(q, {
    key, resetHour: cfg.reset_hour_kst, now, save, log, fetchImpl, maxItems,
    finish: (it, audio) => finishItem(q, ledger, cfg, it, audio, { key, listenName, qd, now, listenImpl }),
    halve: (it, why) => halve(q, it, why, now().toISOString()),
    isStop: (e) => { if (e instanceof Listen429) { day(q, qd).listen_stopped = '429'; return true } return false },
  })
  save()
  return out
}

/**
 * 다시 자르기 되살림(20차 · 새 TTS 호출 0): 어림(aligned)으로 잘려 고침(fix)이 된 요청의 보관 원본(raw/<id>.wav)을
 * transcriptCut 으로 다시 자르고 같은 검증(judgePieces)을 한다. 새로 통과한 문장만(장부에 아직 없는 열쇠) 파일·장부에 쓰고,
 * 그 문장을 아직 보내지 않은(queued) 고침 요청에서 뺀다(다 빠지면 state 'superseded' · 지우지 않음). 보낸·끝난 고침은 건드리지 않는다.
 * 요청마다 item.recut 에 결과를 남겨 다시 돌지 않는다. 받아 적기 429 면 멈춘다(남은 것은 다음에). VOICE_GEN_APPROVED=1 필요(장부·파일).
 */
export async function recutRecover(q, ledger, cfg, { now = () => new Date(), save, log = console.log, env = process.env, maxItems = Infinity, dry = false, readRaw = (id) => fs.readFileSync(path.join(RAW_DIR, `${id}.wav`)) } = {}) {
  if (!dry && env.VOICE_GEN_APPROVED !== '1') throw new Error('생성 잠김: VOICE_GEN_APPROVED=1 필요')
  // 번호 어긋남으로만 못 한 요청은 한 번 더(하나씩 다시 듣기가 생겼다) — 그 밖에는 한 번만.
  const again = (i) => !i.recut || (i.recut.ok === false && /번호 어긋남/.test(i.recut.why ?? '') && !i.recut.retried)
  const cand = q.items.filter((i) => i.state === 'fix' && i.split?.how === 'aligned' && again(i) && i.segments.length > 1 && fs.existsSync(path.join(RAW_DIR, `${i.id}.wav`)))
  const out = { candidates: cand.length, done: 0, recovered: 0, fixes_trimmed: 0, fixes_superseded: 0, cut_fail: 0, stopped: false }
  if (dry) return out
  const key = loadKey()
  if (!key) throw new Error('Gemini 키 없음')
  const qd = quotaDay(now(), cfg.reset_hour_kst)
  const d = day(q, qd)
  if (d.listen_stopped) { log(`받아 적기 429 로 ${qd} 멈춘 날 — 하지 않는다`); return { ...out, stopped: true } }
  const listenName = await listenModel(key)
  const listen = (parts) => { d.listen_calls++; return heardOrEmpty(generate(listenName, parts, key)) }
  for (const item of cand.slice(0, maxItems)) {
    const at = now().toISOString()
    try {
      const { pcm, rate } = riffPcm(readRaw(item.id))
      const samples = pcmToFloat(pcm)
      const t = await transcriptCut(samples, rate, item.segments.map((s) => s.text), listen, cfg)
      if (!t.ok) { item.recut = { at, ok: false, why: t.why, ...(item.recut ? { retried: true } : {}) }; out.cut_fail++; out.done++; save?.(); continue }
      const pieces = slice(samples, rate, t.ranges)
      const verdicts = await judgePieces(q, cfg, item, pieces, rate, listen, t.heard)
      const before = new Map((item.verdicts ?? []).map((v) => [v.id, v.pass]))
      const made = at.slice(0, 10)
      const got = []
      verdicts.forEach((v, i) => {
        const seg = item.segments[i]
        if (!v.pass || before.get(v.id) === true || ledger.clips[seg.key]) return
        const { wav, seconds } = toWav(floatToPcm(pieces[i]), rate)
        const file = path.join(seg.out.startsWith('/') ? path.join(ROOT, 'apps/web/public') : ROOT, seg.out)
        fs.mkdirSync(path.dirname(file), { recursive: true })
        fs.writeFileSync(file, wav)
        ledger.clips[seg.key] = { id: seg.id, aliases: seg.aliases ?? [], out: seg.out, sha256: sha(wav), seconds: Math.round(seconds * 100) / 100, model: cfg.model, voice: seg.voice, style: seg.style, made, request: item.id, n: seg.n, recut: true, ...(seg.book_id ? { book_id: seg.book_id, set: seg.set, sentence: seg.sentence } : {}) }
        got.push(seg.key)
      })
      const keys = new Set(got)
      for (const f of q.items) {
        if (f.state !== 'queued' || f === item || !f.segments.some((s) => keys.has(s.key))) continue
        f.segments = f.segments.filter((s) => !keys.has(s.key))
        ;(f.history ??= []).push({ at, event: 'recut_trimmed', from: item.id })
        if (!f.segments.length) { f.state = 'superseded'; f.why = 'recut_recovered'; out.fixes_superseded++ } else out.fixes_trimmed++
      }
      item.recut = { at, ok: true, pass: verdicts.filter((v) => v.pass).length, of: verdicts.length, recovered: got.length, sims: t.sims.map((x) => Math.round(x * 100) / 100) }
      ;(item.history ??= []).push({ at, event: 'recut', recovered: got.length })
      d.recut_recovered = (d.recut_recovered ?? 0) + got.length
      out.recovered += got.length
      out.done++
      if (got.length && item.group === 'narration' && (item.set === 'clear' || item.set === 'story')) writeSetPages(q, ledger, item, cfg)
      log(`다시 자름 ${item.title ?? item.id}: 통과 ${item.recut.pass}/${item.recut.of} · 되살림 ${got.length}`)
      save?.()
    } catch (e) {
      if (e instanceof Listen429) { d.listen_stopped = '429'; out.stopped = true; save?.(); break }
      throw e
    }
  }
  save?.()
  return out
}

export function bookCorpus(q, item) {
  if (!item?.book_id) return null
  const out = new Set()
  for (const it of q.items ?? []) if (it.book_id === item.book_id) for (const s of it.segments ?? []) if (s.text) out.add(s.text)
  return [...out]
}

/** 받은 요청 소리 원본 보관(오프라인 다시 자르기·검증용, git 밖). 실패해도 진행은 막지 않는다. */
export const RAW_DIR = path.join(HERE, 'raw')
function saveRaw(item, pcm, rate) {
  try { fs.mkdirSync(RAW_DIR, { recursive: true }); fs.writeFileSync(path.join(RAW_DIR, `${item.id}.wav`), toWav(pcm, rate).wav) } catch { /* 보관 실패는 무시 */ }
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

/** WAV 바이트에서 실제 길이(초) — data 크기 / byte rate. 쓴 파일과 장부 seconds 가 어긋나지 않게(toWav 가 앞뒤 무음을 깎는다). */
export function wavSeconds(buf) {
  let at = 12, byteRate = 0
  while (at + 8 <= buf.length) {
    const id = buf.toString('ascii', at, at + 4), size = buf.readUInt32LE(at + 4)
    if (id === 'fmt ') byteRate = buf.readUInt32LE(at + 16)
    if (id === 'data') { if (!byteRate) break; return size / byteRate }
    at += 8 + size + (size % 2)
  }
  throw new Error('wav_data_missing')
}

/** 이어 붙인 쪽의 문장 시작(초)을 앞에서 깎인 길이만큼 당긴다 — 0 미만은 0, ms 반올림. */
export function shiftStarts(starts, lead = 0) {
  return starts.map((s) => Math.max(0, Math.round((s - (lead || 0)) * 1000) / 1000))
}

/** 낭독 쪽 소리(순수에 가깝게 — 읽기만 주입). set 은 item.set(없으면 story). 반환 [{ key, record, wav }]. */
export function storyPageRecords(q, ledger, item, cfg, read) {
  const set = item.set ?? 'story'
  const touched = new Set(item.segments.map((s) => pageOf(s.sentence)))
  return readyStoryPages(q, ledger, item.book_id, set, touched).map(({ page, clips }) =>
    joinRecord(item, set, page, clips, cfg, read))
}

/** 되풀이 문장은 승인된 연출표의 앞 문장을 다시 사용한다. 합성·저장 없이 완전한 쪽만 반환한다.
 * 반환한 record는 selectPages에서 같은 연출표와 최신 판정으로 다시 검사한다. */
export function refrainPageRecords(q, ledger, direction, cfg, read) {
  const book = direction.book_id
  const lines = direction.sentences
  const clips = new Map(Object.values(ledger.clips).filter(c => c.book_id === book && c.set === 'clear').map(c => [c.sentence, c]))
  const records = []
  for (const page of new Set(lines.filter(s => s.refrain_of).map(s => s.page))) {
    const wanted = lines.filter(s => s.page === page)
    const sources = wanted.map(s => {
      const first = s.refrain_of ? lines.find(t => t.id === s.refrain_of) : s
      if (!first?.say_text || first.refrain_of || first.say_text !== s.say_text || (s.refrain_of && lines.indexOf(first) >= lines.indexOf(s))) return null
      const c = clips.get(first.id)
      if (!c || !c.sha256 || !c.request) return null
      const request = q.items.find(t => t.id === c.request)
      const seg = request?.segments.find(t => t.id === c.id)
      if (seg?.text !== first.say_text || request.verdicts?.find(v => v.id === c.id)?.pass !== true) return null
      return c
    })
    if (!sources.every(Boolean)) continue
    const rec = joinRecord({ book_id: book, id: sources[0].request }, 'clear', page, sources, cfg, out => {
      const buf = read(out)
      if (sha(buf) !== sources.find(c => c.out === out).sha256) throw Error('refrain_clip_hash_mismatch')
      return buf
    })
    rec.record.sourceSentences = rec.record.sentences
    rec.record.sentences = wanted.map(s => s.id)
    rec.record.out = rec.record.out.replace(/\.wav$/, '-' + rec.record.sha256.slice(0, 12) + '.wav')
    records.push(rec)
  }
  return records
}

function joinRecord(item, set, page, clips, cfg, read) {
  let rate = 24000
  const pieces = clips.map((c) => { const w = readWav(read(c.out)); rate = w.rate; return w.samples })
  const joined = joinPage(pieces, rate, cfg.page_gap_seconds)
  const { wav, lead } = toWav(floatToPcm(joined.samples), rate)
  // toWav 가 앞 무음을 깎으면 문장 시작도 그만큼 당긴다(쓴 파일 기준 · 0 미만은 0).
  const starts = shiftStarts(joined.starts, lead)
  const out = `/kids/media/narr/${item.book_id}/page-${String(page).padStart(2, '0')}-${set}.wav`
  const record = { out, sha256: sha(wav), seconds: Math.round(wavSeconds(wav) * 100) / 100, sentences: clips.map((c) => c.sentence), starts, requests: clips.map((c) => c.request), request: item.id, model: cfg.model, style: clips[0].style }
  return { key: `${item.book_id}/${set}/${page}`, record, wav }
}

function writeSetPages(q, ledger, item, cfg) {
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
