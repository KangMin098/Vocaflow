// scripts/kids/voice/quota-probe.mjs
// PLAY_TTS_QUOTA_DESIGN §1 첫날 확인 — 한 요청에 많이 담기(문장 10·조각별 말투·목소리 둘·3/6/9분·낱말 25·받아 적기 10 묶음).
// - 모델 gemini-3.8-flash-tts(Interactions)만. 영어만 — 한국어·글자 낱소리·챈트는 만들지 않는다(forbidden 검사).
// - TTS 요청 상한 MAX_TTS(10) · 요청 사이 7초 이상 · 429 면 그날 멈춤(다시 두드리지 않음) · TTS 재시도 없음.
// - 받아 적기는 일반 대화 모델(generateContent)로 조각 10개씩 번호 붙여 묶는다.
// - 재실행 안전: results.json 에 끝난 확인은 건너뛴다. DB 쓰기 없음. 키는 출력하지 않는다.
// 사용: node scripts/kids/voice/quota-probe.mjs [--dry] [--only c1,c2] [--out scripts/kids/voice/checks/20261216-quota]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadKey, toWav, sameSpeech, normalize } from './gemini-tts.mjs'
import { readWav, frameDb, speechLoudness, pitchTrack, medianPitch, endingRise, mean, std, semitones, forbidden, LIMITS } from './tts-checks.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
export const MODEL = 'gemini-3.8-flash-tts'
export const MAX_TTS = 10
export const GAP_MS = 7000
export const START = { requestMinutes: 6, silenceSec: 0.6, wordsPerRequest: 25, listenBatch: 10 }
const NARRATOR = 'Sulafat'
const CLEAR = 'Clear model reading for a child to repeat. General American English, a little slower than normal, even and steady, no acting, every word fully pronounced. Take a long pause between sentences.'

// ---------- 순수: 요청 만들기 ----------

const quoteless = t => t.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim()
/** 낭독에 쓸 만한 문장: 소문자가 있고 늘인 철자(PLEEEASE)가 없다. */
export const cleanSentence = t => /[a-z]/.test(t) && !/([A-Za-z])\1\1/.test(t) && /[a-z]{2}/i.test(t)
export const wordCount = t => t.split(/\s+/).filter(w => /[a-z0-9]/i.test(w)).length

/** 책들의 문장을 차례대로 모아 낱말 수 target 까지. 같은 앞부분을 공유한다(3 ⊂ 6 ⊂ 9분). */
export function takeWords(books, target) {
  const out = []
  let n = 0
  for (const b of books) for (const s of b.sentences) {
    if (n >= target) return out
    const text = quoteless(s.text)
    if (!cleanSentence(text)) continue
    out.push(text); n += wordCount(text)
  }
  return out
}

const part = (text, meta) => ({ type: 'text', text, annotations: [{ type: 'speech_metadata', ...meta }] })
export function body(parts, speech) {
  return { model: MODEL, input: [{ type: 'user_input', content: parts }], response_format: { type: 'audio' }, generation_config: { speech_config: speech } }
}
/** 한 글 안에서 문장 사이에 긴 쉼 표시. */
export const joinLong = sentences => sentences.join(' <long pause> ')

export const KID_WORDS = ['cat', 'dog', 'sun', 'tree', 'fish', 'bird', 'cup', 'bed', 'hat', 'ball', 'book', 'milk', 'duck', 'frog', 'cake', 'moon', 'star', 'boat', 'rain', 'hand', 'nose', 'egg', 'bus', 'red', 'box']

/** 확인 1~5의 TTS 요청 7개(4는 3·6·9분). expected = 잘라 낼 조각의 글. */
export function buildChecks(books) {
  const sleep = books.find(b => /How Do You Sleep/.test(b.title)) ?? books[0]
  const ten = sleep.sentences.map(s => quoteless(s.text)).filter(cleanSentence).slice(0, 10)
  const checks = []
  checks.push({ id: 'c1', check: 1, what: '문장 10 · 긴 쉼 · 말투 하나', expected: ten, request: body([part(joinLong(ten), { style: CLEAR })], [{ voice: NARRATOR }]) })
  const odd = { 2: 'Whispering softly, like telling a secret.', 5: 'Big and excited, delighted.', 8: 'Slow and sleepy, almost yawning.' }
  checks.push({ id: 'c2', check: 2, what: '같은 10문장 · 조각마다 말투(3개만 다름)', expected: ten, oddStyles: Object.keys(odd).map(Number), request: body(ten.map((t, i) => part(t + (i < 9 ? ' <long pause>' : ''), { style: odd[i] ?? CLEAR })), [{ voice: NARRATOR }]) })
  // 대화 6문장: 낭독자 질문 ↔ 인물 대답(How Do You Sleep? 앞 세 쪽)
  const dialog = []
  for (const s of sleep.sentences.slice(0, 6)) dialog.push({ text: quoteless(s.text), speaker: /^How /.test(quoteless(s.text)) ? 'Narrator' : 'Animal' })
  checks.push({ id: 'c3', check: 3, what: '목소리 둘(낭독자 Sulafat · 인물 Puck) 대화 6문장', expected: dialog.map(d => d.text), speakers: dialog.map(d => d.speaker), request: body(dialog.map((d, i) => part(d.text + (i < 5 ? ' <long pause>' : ''), { speaker: d.speaker, style: d.speaker === 'Narrator' ? 'Calm bedtime narrator, gently curious.' : 'A happy animal answering in its own voice.' })), { speakers: [{ speaker: 'Narrator', voice: NARRATOR }, { speaker: 'Animal', voice: 'Puck' }] }) })
  for (const [id, minutes, words] of [['c4-3', 3, 240], ['c4-6', 6, 480], ['c4-9', 9, 720]]) {
    const s = takeWords(books, words)
    checks.push({ id, check: 4, minutes, what: `긴 요청 약 ${minutes}분(낱말 ${s.reduce((t, x) => t + wordCount(x), 0)})`, expected: s, request: body([part(joinLong(s), { style: CLEAR })], [{ voice: NARRATOR }]) })
  }
  const w = KID_WORDS.map(x => x[0].toUpperCase() + x.slice(1) + '.')
  checks.push({ id: 'c5', check: 5, what: '낱말 25 · 낱말마다 마침표와 긴 쉼', expected: w, words: true, request: body([part(joinLong(w), { style: 'Say each English word on its own, clearly, General American English. Every word is separate: let the voice fall at the end of each word, never a rising list tone.' })], [{ voice: NARRATOR }]) })
  return checks
}

/** 요청 글 전체(금지 검사용). */
export const requestText = req => req.input.flatMap(i => i.content).map(c => `${c.text} ${(c.annotations ?? []).map(a => a.style ?? '').join(' ')}`).join(' ')
export const isForbidden = check => forbidden({ text: requestText(check.request).replace(/<[^>]+>/g, ''), style: '' })

// ---------- 순수: 자르기·지표 ----------

/** 무음 minSec 이상에서 자른 말 조각 [{start,end}](초). 앞뒤 무음 제외. */
export function splitAtSilence(samples, rate, minSec = START.silenceSec, hop = 0.01) {
  const db = frameDb(samples, rate, 0.02, hop)
  const sorted = [...db].sort((a, b) => a - b)
  const top = sorted[Math.round(0.95 * (sorted.length - 1))]
  const silent = db.map(d => d < top - 30)
  const segs = []
  let start = -1, quiet = 0
  for (let i = 0; i < silent.length; i++) {
    if (!silent[i]) { if (start < 0) start = i; quiet = 0; continue }
    if (start < 0) continue
    quiet++
    if (quiet * hop >= minSec) { segs.push({ start: start * hop, end: (i - quiet + 1) * hop + 0.02 }); start = -1; quiet = 0 }
  }
  if (start >= 0) segs.push({ start: start * hop, end: (silent.lastIndexOf(false) + 1) * hop + 0.02 })
  return segs
}

/** 안쪽 무음 길이 목록(초) — 출발값 고르기용. */
export function gapLengths(segs) { const out = []; for (let i = 1; i < segs.length; i++) out.push(+(segs[i].start - segs[i - 1].end).toFixed(2)); return out }

/** 음높이용 1/3 내림(평균) — 9분 소리에서도 빠르게. */
export function decimate(samples, f = 3) { const out = new Float32Array(Math.floor(samples.length / f)); for (let i = 0; i < out.length; i++) { let s = 0; for (let k = 0; k < f; k++) s += samples[i * f + k]; out[i] = s / f } return out }

export function segmentMetrics(samples, rate, seg, text) {
  const a = Math.floor(seg.start * rate), b = Math.min(samples.length, Math.ceil(seg.end * rate))
  const piece = samples.subarray(a, b)
  const low = decimate(piece)
  const track = pitchTrack(low, rate / 3, 0.04, 0.02)
  const seconds = (b - a) / rate
  return { seconds: +seconds.toFixed(2), loudnessDb: +speechLoudness(piece, rate).toFixed(2), pitchHz: +medianPitch(track).toFixed(1), endSlopeSt: +endingRise(track, 0.25).rise.toFixed(2), secPerWord: text ? +(seconds / Math.max(1, wordCount(text))).toFixed(3) : null }
}

/** 앞 조각과 견준 흔들림: 첫 1/3 대비 마지막 1/3 의 크기·높이·빠르기 차이. */
export function drift(metrics) {
  const k = Math.max(1, Math.floor(metrics.length / 3))
  const head = metrics.slice(0, k), tail = metrics.slice(-k)
  const m = (arr, f) => mean(arr.map(f).filter(Number.isFinite))
  return { loudnessDb: +(m(tail, x => x.loudnessDb) - m(head, x => x.loudnessDb)).toFixed(2), pitchSt: +semitones(m(tail, x => x.pitchHz), m(head, x => x.pitchHz)).toFixed(2), secPerWord: +(m(tail, x => x.secPerWord) - m(head, x => x.secPerWord)).toFixed(3), pitchStdSt: +std(metrics.map(x => x.pitchHz).filter(Number.isFinite).map(h => semitones(h, m(metrics, x => x.pitchHz)))).toFixed(2), loudnessStdDb: +std(metrics.map(x => x.loudnessDb)).toFixed(2) }
}

/** 번호 붙인 받아 적기 응답 → 글 배열(길이 n). JSON 배열 [{n,text}] 또는 「1: ...」 줄. */
export function parseNumbered(raw, n) {
  const out = Array(n).fill(null)
  const text = String(raw ?? '').replace(/^```(?:json)?\s*|\s*```$/g, '')
  try {
    const arr = JSON.parse(text)
    for (const x of arr) { const i = Number(x.n ?? x.number ?? x.id) - 1; if (i >= 0 && i < n) out[i] = String(x.text ?? x.transcript ?? '') }
    return out
  } catch { /* 줄 형식으로 */ }
  for (const line of text.split(/\r?\n/)) { const m = line.match(/^\s*(\d+)\s*[:.)-]\s*(.*)$/); if (m) { const i = Number(m[1]) - 1; if (i >= 0 && i < n) out[i] = m[2].trim() } }
  return out
}

/** 조각 받아 적기와 기대 글을 차례로 맞춘다(조각 수가 달라도 앞에서부터 같은 것만 짝). */
export function alignMatches(expected, heard) {
  let j = 0, matched = 0, inOrder = true
  const pairs = []
  for (let i = 0; i < heard.length; i++) {
    const h = heard[i] ?? ''
    const at = expected.findIndex((e, k) => k >= j && sameSpeech(e, h, 'en'))
    if (at >= 0) { if (at !== i) inOrder = false; matched++; j = at + 1; pairs.push(at) } else pairs.push(-1)
  }
  return { matched, of: expected.length, segments: heard.length, inOrder: inOrder && matched === expected.length && heard.length === expected.length, pairs }
}

/** 응답 머리글 중 한도 관련만. */
export function quotaHeaders(headers) {
  const out = {}
  for (const [k, v] of headers) if (/rate|quota|limit|remaining|retry/i.test(k)) out[k] = v
  return out
}

/** 오디오 출력 토큰 → 달러(표준가 $9/1M, 입력 $0.50/1M). */
export function dollars(usage) {
  const outT = usage?.total_output_tokens ?? 0, inT = usage?.total_input_tokens ?? 0
  return +(outT * LIMITS.dollarsPerMillion / 1e6 + inT * 0.5 / 1e6).toFixed(5)
}

// ---------- 실행 ----------

const API = 'https://generativelanguage.googleapis.com/v1beta'
const sleepMs = ms => new Promise(r => setTimeout(r, ms))

async function listenBatch(pieces, model, key) {
  // pieces: [{wav}] — 번호 붙여 한 요청에.
  const parts = [{ text: `You will hear ${pieces.length} numbered English audio clips. Transcribe each clip verbatim, separately. Return ONLY a JSON array like [{"n":1,"text":"..."}] with exactly ${pieces.length} items in order.` }]
  pieces.forEach((p, i) => parts.push({ text: `Clip ${i + 1}:` }, { inlineData: { mimeType: 'audio/wav', data: p.wav.toString('base64') } }))
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await fetch(`${API}/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }) })
    if (r.ok) { const j = await r.json(); return parseNumbered((j.candidates?.[0]?.content?.parts ?? []).map(p => p.text ?? '').join(''), pieces.length) }
    if (attempt === 2 || r.status < 500) throw new Error(`listen HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`)
    await sleepMs(3000)
  }
}

function wavOf(samples, rate, seg) {
  const a = Math.floor(seg.start * rate), b = Math.min(samples.length, Math.ceil(seg.end * rate))
  const pcm = Buffer.alloc((b - a) * 2)
  for (let i = a; i < b; i++) pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), (i - a) * 2)
  return toWav(pcm, rate).wav
}

async function main() {
  const argv = process.argv.slice(2)
  const opt = n => { const i = argv.indexOf(`--${n}`); return i < 0 ? null : argv[i + 1] }
  const OUT = path.resolve(ROOT, opt('out') ?? 'scripts/kids/voice/checks/20261216-quota')
  const books = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/play-content/narration-directions.json'), 'utf8')).directions
  let checks = buildChecks(books)
  const only = opt('only'); if (only) { const s = new Set(only.split(',')); checks = checks.filter(c => s.has(c.id)) }
  const bad = checks.filter(isForbidden)
  if (bad.length) throw new Error(`합성 금지: ${bad.map(c => c.id).join(',')}`)
  if (argv.includes('--dry')) { for (const c of checks) console.log(c.id, c.what, `조각 ${c.expected.length}`); return }
  fs.mkdirSync(OUT, { recursive: true })
  const file = path.join(OUT, 'results.json')
  const res = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { made: '2026-12-16', model: MODEL, start: START, ttsRequests: 0, listenRequests: 0, stopped: null, checks: {} }
  const save = () => fs.writeFileSync(file, JSON.stringify(res, null, 1) + '\n')
  if (res.stopped) { console.log(`이미 멈춤: ${res.stopped}`); return }
  const key = loadKey(); if (!key) throw new Error('Gemini 키 없음')
  const listed = await (await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } })).json()
  const names = (listed.models ?? []).map(m => m.name.replace(/^models\//, ''))
  const listenModel = names.filter(n => /^gemini-[\d.]+-flash$/.test(n)).sort().reverse()[0]
  res.listenModel = listenModel
  let last = 0
  for (const c of checks) {
    if (res.checks[c.id]?.done) { console.log(`건너뜀 ${c.id}`); continue }
    if (res.ttsRequests >= MAX_TTS) { console.log('시험 몫 10 다 씀'); break }
    const wait = last + GAP_MS - Date.now(); if (wait > 0) await sleepMs(wait)
    last = Date.now()
    res.ttsRequests++
    const r = await fetch(`${API}/interactions`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(c.request) })
    const hdr = quotaHeaders(r.headers)
    const allHeaderNames = [...r.headers.keys()]
    if (!r.ok) {
      const detail = (await r.text()).slice(0, 400)
      res.checks[c.id] = { done: r.status !== 429, what: c.what, http: r.status, error: detail, quotaHeaders: hdr, headerNames: allHeaderNames }
      if (r.status === 429) { res.stopped = `429 at ${c.id}: ${detail.slice(0, 160)}`; save(); console.log(res.stopped); return }
      save(); console.log(`${c.id} HTTP ${r.status}`); continue
    }
    const j = await r.json()
    const audios = (j.steps ?? []).flatMap(s => s.content ?? []).filter(x => x.type === 'audio' && x.data)
    const usage = j.usage ?? j.usage_metadata ?? null
    const entry = { what: c.what, http: 200, audioParts: audios.length, steps: (j.steps ?? []).length, usage, dollars: dollars(usage), quotaHeaders: hdr, headerNames: allHeaderNames }
    // 소리 여러 개면 차례로 잇는다(조각 수 확인은 audioParts 로).
    const pcms = audios.map(a => { const buf = Buffer.from(a.data, 'base64'); return buf.subarray(0, 4).toString() === 'RIFF' ? { pcm: buf.subarray(44), rate: buf.readUInt32LE(24) } : { pcm: buf, rate: Number(((a.mime_type ?? '').match(/rate=(\d+)/) ?? [0, 24000])[1]) } })
    if (!pcms.length) { entry.error = '소리 없음'; res.checks[c.id] = { ...entry, done: true }; save(); continue }
    const { wav, seconds } = toWav(Buffer.concat(pcms.map(p => p.pcm)), pcms[0].rate)
    fs.writeFileSync(path.join(OUT, `${c.id}.wav`), wav)
    entry.seconds = +seconds.toFixed(2)
    const { samples, rate } = readWav(wav)
    const segs = splitAtSilence(samples, rate, START.silenceSec)
    entry.segmentsAt06 = segs.length
    entry.expectedSegments = c.expected.length
    entry.segmentsBySilence = Object.fromEntries([0.3, 0.4, 0.5, 0.6, 0.8, 1.0].map(s => [s, splitAtSilence(samples, rate, s).length]))
    entry.gaps = gapLengths(splitAtSilence(samples, rate, 0.25))
    // 받아 적기: 조각 10개씩 번호 묶음
    const heard = []
    for (let i = 0; i < segs.length; i += START.listenBatch) {
      const batch = segs.slice(i, i + START.listenBatch).map(s => ({ wav: wavOf(samples, rate, s) }))
      res.listenRequests++
      heard.push(...await listenBatch(batch, listenModel, key))
    }
    entry.heard = heard
    entry.align = alignMatches(c.expected, heard)
    entry.segments = segs.map((s, i) => ({ ...segmentMetrics(samples, rate, s, c.expected[entry.align.pairs[i]] ?? heard[i] ?? ''), heard: heard[i], expectedIdx: entry.align.pairs[i] }))
    entry.drift = drift(entry.segments)
    if (c.words) { const sl = entry.segments.map(s => s.endSlopeSt).filter(Number.isFinite); entry.endSlope = { mean: +mean(sl).toFixed(2), rising: sl.filter(x => x > 1).length, falling: sl.filter(x => x < -1).length, n: sl.length } }
    if (c.speakers) entry.speakers = c.speakers
    entry.done = true
    res.checks[c.id] = entry
    save()
    console.log(`${c.id}: 소리 ${audios.length} · ${entry.seconds}s · 조각 ${segs.length}/${c.expected.length} · 일치 ${entry.align.matched}`)
  }
  save()
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(String(e.message ?? e).replace(/key=[^&\s]+/g, 'key=***')); process.exit(1) })
