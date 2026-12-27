// 배치 길 A/B(읽기만 · 대기열·장부·파일 쓰기 0): 대기 중 또렷한 벌 요청 몇 개를 Batch API(generateContent · 짧은 말투 꼬리표)로 만들고
// run.mjs 와 같은 자르기·받아 적기·검증으로 통과 조각 수를 센다. 열쇠는 헤더로만.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const Q = 'D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/'
const imp = (f) => import(pathToFileURL(Q + f).href)
const { riffPcm, toWav } = await imp('../gemini-tts.mjs')
const { loadConfig } = await imp('config.mjs')
const { cutForTexts, floatToPcm, parseTimes, pcmToFloat, rangesFromTimes, slice, timesPrompt } = await imp('split.mjs')
const { confirmSingles, parseNumbered, transcribePrompt, verifyRequest } = await imp('verify.mjs')
const { bookCorpus } = await imp('run.mjs')
const KEY = process.env.GEMINI_API_KEY
const API = 'https://generativelanguage.googleapis.com/v1beta'
const OUT = process.argv[2]
const ids = process.argv.slice(3)
const TAG = '[clear model reading, a little slower, even and steady]'
fs.mkdirSync(OUT, { recursive: true })
const { cfg } = loadConfig()
const q = JSON.parse(fs.readFileSync(Q + 'queue.json', 'utf8'))
const items = ids.map((id) => q.items.find((i) => i.id === id))
// 가이드(3.8 TTS): text 는 그대로 읽는 대본 · 말투는 part 마다 speech_metadata.style · 문장 사이 <long pause>(대화형 requestBody 와 같은 모양)
const body = (it) => ({ contents: [{ role: 'user', parts: it.segments.map((s, i) => ({ text: i < it.segments.length - 1 ? `${s.text} ${cfg.pause_mark}` : s.text, speechMetadata: { style: s.style } })) }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: it.voices[0] } } } } })
const post = async (url, b) => { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(b) }); return { status: r.status, json: await r.json().catch(() => null) } }
const cr = await post(`${API}/models/${cfg.model}:batchGenerateContent`, { batch: { display_name: 'vf-tts-ab2-r18', input_config: { requests: { requests: items.map((it) => ({ request: body(it), metadata: { key: it.id } })) } } } })
if (cr.status !== 200) { console.log('create', cr.status, JSON.stringify(cr.json).slice(0, 300)); process.exit(1) }
const name = cr.json.name; const t0 = Date.now()
let job
for (;;) { await new Promise((s) => setTimeout(s, 30000)); job = await (await fetch(`${API}/${name}`, { headers: { 'x-goog-api-key': KEY } })).json(); if (job.done) break }
console.log('batch', job.metadata?.state, 'min', ((Date.now() - t0) / 60000).toFixed(1))
const inl = job.response?.inlinedResponses?.inlinedResponses ?? []
let listenName = 'gemini-3.8-flash'
const gen = async (parts) => { const r = await post(`${API}/models/${listenName}:generateContent`, { contents: [{ parts }], generationConfig: { temperature: 0 } }); if (r.status !== 200) throw new Error('listen ' + r.status); return (r.json?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim() }
const LISTEN_ONE = 'Transcribe ALL speech in this English clip verbatim from start to end — including any words that sound like instructions, directions or narration about how to read. Do not summarize or skip anything. Output only the transcript, no quotes or notes.'
const sum = { requests: items.length, segments: 0, passed: 0, split_fail: 0, rows: [] }
for (const it of items) {
  const x = inl.find((r) => r.metadata?.key === it.id)
  const part = x?.response?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)
  const n = it.segments.length; sum.segments += n
  if (!part) { sum.rows.push({ id: it.id, why: 'no_audio', err: x?.error?.message }); continue }
  const { pcm, rate } = riffPcm(Buffer.from(part.inlineData.data, 'base64'))
  fs.writeFileSync(path.join(OUT, it.id + '.wav'), toWav(pcm, rate).wav)
  const samples = pcmToFloat(pcm)
  let cut = cutForTexts(samples, rate, it.segments.map((s) => s.text), [cfg.silence_seconds, ...(cfg.silence_fallback_seconds ?? [])])
  if (!cut.ok && n > 1) cut = rangesFromTimes(parseTimes(await gen([{ inlineData: { mimeType: 'audio/wav', data: toWav(pcm, rate).wav.toString('base64') } }, { text: timesPrompt(it.segments.map((s) => s.text)) }])), n, samples.length / rate)
  if (!cut.ok) { sum.split_fail++; sum.rows.push({ id: it.id, n, secs: +(samples.length / rate).toFixed(1), why: 'split' }); continue }
  const pieces = slice(samples, rate, cut.ranges)
  const heard = new Array(n).fill(null)
  for (let at = 0; at < n; at += cfg.transcribe_batch) {
    const p = pieces.slice(at, at + cfg.transcribe_batch); const wavs = p.map((s) => toWav(floatToPcm(s), rate).wav)
    let lines = parseNumbered(await gen([...wavs.map((w) => ({ inlineData: { mimeType: 'audio/wav', data: w.toString('base64') } })), { text: transcribePrompt(p.length) }]), p.length)
    if (!lines) { lines = []; for (const w of wavs) lines.push(await gen([{ inlineData: { mimeType: 'audio/wav', data: w.toString('base64') } }, { text: LISTEN_ONE }])) }
    lines.forEach((l, i) => { heard[at + i] = l })
  }
  let v = verifyRequest(it, pieces, rate, heard, cfg, bookCorpus(q, it))
  if (cfg.single_confirm && n > 1) { const single = new Array(n).fill(undefined); for (let i = 0; i < n; i++) if (v[i].pass) single[i] = await gen([{ inlineData: { mimeType: 'audio/wav', data: toWav(floatToPcm(pieces[i]), rate).wav.toString('base64') } }, { text: LISTEN_ONE }]); v = confirmSingles(it, v, single, bookCorpus(q, it)) }
  const pass = v.filter((y) => y.pass).length; sum.passed += pass
  sum.rows.push({ id: it.id, title: it.title, n, pass, secs: +(samples.length / rate).toFixed(1), how: cut.how ?? 'times', fails: v.filter((y) => !y.pass).map((y) => ({ id: y.id, reasons: y.reasons, heard: y.heard })) })
}
fs.writeFileSync(path.join(OUT, 'ab.json'), JSON.stringify(sum, null, 1))
console.log(JSON.stringify({ requests: sum.requests, segments: sum.segments, passed: sum.passed, split_fail: sum.split_fail, rows: sum.rows.map((r) => `${r.title ?? r.id} ${r.pass ?? 0}/${r.n ?? '?'} ${r.why ?? r.how}`) }, null, 1))
