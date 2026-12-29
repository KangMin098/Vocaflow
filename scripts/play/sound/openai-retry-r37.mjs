// scripts/play/sound/openai-retry-r37.mjs
// 37차 14:40 조율 ① — 코스·낭독에서 두 번 탈락한 클립을 두 길로 한 번씩 다시 만든다(목소리 cedar 그대로).
//   길 A 「또박또박」: 아주 느리게, 소리 하나하나(특히 th)를 또렷이 — 말투만 바꿈.
//   길 B 「문장 속 넣어 자르기」: "The next word is: X. That is the word." 로 읽게 하고, whisper-1 낱말 시각으로 X 만 잘라 낸다.
//   둘 다 받아 적기(셋 가운데 하나)가 글과 같아야 통과. 안 되면 장부에 fail 로 남긴다(목록). 통과는 Storage 에 올림(upsert false).
// 실행(apps/web 에서): node --env-file=<env> ../../scripts/play/sound/openai-retry-r37.mjs <inventory.json> <ledger.jsonl> <fail wav 폴더> [--groups c3,c4,c5,c6,n4,n5,n6]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { transcribe, textMatch, wav, sha256, words } from './openai-tts-lib.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const [invFile, ledgerFile, dir] = process.argv.slice(2)
const gi = process.argv.indexOf('--groups')
const groups = (gi > 0 ? process.argv[gi + 1] : 'c3,c4,c5,c6,n4,n5,n6').split(',')
const VOICE = 'cedar', MODEL = 'gpt-4o-mini-tts', BUCKET = 'play-book-audio'
const db = req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const K = () => process.env.OPENAI_API_KEY
const rows = fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const last = new Map()
for (const r of rows) last.set(r.clip, r)
const fails = [...last.values()].filter((r) => r.status === 'fail' && groups.includes(r.group) && !r.retry_r37)
const SLOW = 'Say this for a young child learning English. Speak very slowly and very clearly. Pronounce every sound exactly; for "th" put the tongue between the teeth (as in "think", "this"), never "f" or "t". Keep a calm, warm, natural voice. Say only the given text, once.'
async function speak(input, instructions) {
  for (let a = 0; ; a++) {
    try {
      const r = await fetch('https://api.openai.com/v1/audio/speech', { method: 'POST', headers: { Authorization: `Bearer ${K()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: MODEL, voice: VOICE, input, instructions, response_format: 'pcm' }) })
      if (r.ok) return Buffer.from(await r.arrayBuffer())
      if (a > 5) throw new Error(`speech ${r.status}`)
    } catch (e) { if (a > 5) throw e }
    await new Promise((s) => setTimeout(s, 2000 * (a + 1)))
  }
}
async function wordTimes(buf) {
  const fd = new FormData()
  fd.append('file', new Blob([buf]), 'a.wav'); fd.append('model', 'whisper-1'); fd.append('language', 'en')
  fd.append('response_format', 'verbose_json'); fd.append('timestamp_granularities[]', 'word')
  const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${K()}` }, body: fd })
  if (!r.ok) throw new Error(`timestamps ${r.status}`)
  return (await r.json()).words ?? []
}
async function checks(buf, text) {
  const tried = []
  for (const m of ['gpt-4o-mini-transcribe', 'whisper-1', 'gpt-4o-transcribe']) {
    const heard = await transcribe(buf, 'a.wav', m)
    tried.push({ by: m, heard })
    if (textMatch(text, heard).ok) return { ok: true, by: m, heard, tried }
  }
  return { ok: false, tried }
}
const out = []
for (const f of fails) {
  const res = { clip: f.clip, text: f.text, tries: [] }
  // 길 A
  let pcm = await speak(f.text, SLOW)
  let buf = wav(pcm), ck = await checks(buf, f.text)
  res.tries.push({ way: 'slow', ok: ck.ok, heard: ck.tried.map((t) => t.heard) })
  // 길 B — 낱말 하나·둘(짝)에만: 문장 속에서 읽고 그 낱말 자리만 자른다
  const tw = words(f.text)
  if (!ck.ok && tw.length <= 2) {
    const carrier = `The next word is: ${f.text.replace(/\.$/, '')}. That is the word.`
    const full = await speak(carrier, 'Read this sentence clearly and a little slowly for a young child learning English, with a short pause before and after the target word. Pronounce "th" with the tongue between the teeth.')
    const fb = wav(full)
    const ws = await wordTimes(fb)
    const i = ws.findIndex((w) => words(w.word)[0] === 'is')
    const j = ws.findIndex((w, k) => k > i && words(w.word)[0] === 'that')
    if (i >= 0 && j > i + 1) {
      const s0 = Math.max(0, Math.floor((ws[i].end + 0.02) * 24000) * 2), s1 = Math.floor((ws[j].start - 0.03) * 24000) * 2
      pcm = full.subarray(s0, s1); buf = wav(Buffer.from(pcm)); ck = await checks(buf, f.text)
      res.tries.push({ way: 'carrier-cut', ok: ck.ok, heard: ck.tried.map((t) => t.heard), cut: [ws[i].end, ws[j].start] })
    } else res.tries.push({ way: 'carrier-cut', ok: false, note: '자를 자리를 못 찾음' })
  }
  const okWay = res.tries.find((t) => t.ok)?.way ?? null
  let storage = null
  if (okWay) {
    const object = `openai/${VOICE}/${f.clip}.wav`
    const { error } = await db.storage.from(BUCKET).upload(object, buf, { contentType: 'audio/wav', upsert: false })
    if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`올리기 실패 ${object}: ${error.message}`)
    storage = `${BUCKET}/${object}`
  } else fs.writeFileSync(path.join(dir, `${f.clip}.retry.wav`), buf)
  const row = { ...f, status: okWay ? 'ok' : 'fail', retry_r37: okWay ?? 'both-failed', made: new Date().toISOString().slice(0, 10), file_sha256: sha256(buf), bytes: buf.length, seconds: Math.round(((buf.length - 44) / 48000) * 100) / 100, storage, check: okWay ? { by: `${okWay}:${ck.by}`, heard: ck.heard } : { tried: res.tries }, est_usd: 0.002 }
  fs.appendFileSync(ledgerFile, JSON.stringify(row) + '\n')
  out.push({ text: f.text, ok: okWay, tries: res.tries.map((t) => `${t.way}:${t.ok ? 'ok' : (t.heard ?? []).join('/')}`) })
  console.log(f.text, '→', okWay ?? '탈락', '|', res.tries.map((t) => `${t.way}:${(t.heard ?? [t.note]).join('/')}`).join(' ; '))
}
fs.writeFileSync(path.join(path.dirname(ledgerFile), 'retry-th-r37.json'), JSON.stringify({ made: new Date().toISOString(), n: out.length, ok: out.filter((o) => o.ok).length, items: out }, null, 1) + '\n')
