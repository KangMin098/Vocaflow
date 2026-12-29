// scripts/play/sound/openai-realtime-r37.mjs
// 37차 18:15 조율 ⑥ — 2027-01-06(gpt-4o-mini-tts 닫힘) 뒤의 보충 길. Realtime gpt-realtime-2.1-mini · 목소리 cedar 로 클립 하나씩 만든다.
//   장부·검사는 지금 것과 같다: 같은 ledger.jsonl 한 줄(provider openai · model gpt-realtime-2.1-mini · voice cedar · text_sha256 · file_sha256),
//   받아 적기 셋 가운데 하나라도 글과 같으면 통과 · 안 맞으면 한 번 더 · 두 번 탈락은 fail(목록) · 통과는 개발 Storage 에 올림(upsert false).
//   Realtime 은 「글자 그대로가 아닐 수 있다」(OpenAI 안내) — 모델이 말한 글(said)도 장부에 남긴다.
//   대상: --inventory <inv.json> --groups <g> 의 아직 ok 아닌 클립 · 또는 --clips <id,id> (지금 탈락 클립 등). 이미 ok 인 클립은 건너뜀.
//   --dry: 요청 0 — 할 클립 · 어림 값만 낸다. 값 어림: 출력 오디오 토큰 × 단가(실측 usage 가 있으면 그 값).
// 실행(apps/web): node --env-file=<env> ../../scripts/play/sound/openai-realtime-r37.mjs --ledger <ledger.jsonl> [--inventory <inv> --groups <g>] [--clips a,b] [--limit N] [--upload] [--dry]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { realtimeSpeak, transcribe, textMatch, wav, sha256, words } from './openai-tts-lib.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d }
const MODEL = 'gpt-realtime-2.1-mini', VOICE = 'cedar', BUCKET = 'play-book-audio'
const CHECKERS = ['gpt-4o-mini-transcribe', 'whisper-1', 'gpt-4o-transcribe']
// 어림 단가 — 출력 오디오 100만 토큰당 달러(공식 가격표 확인 전 보수적으로 크게 잡음) · 받아 적기 분당 값
const AUDIO_OUT_PER_M = 20, TRANSCRIBE_PER_MIN = 0.006
const ledgerFile = opt('ledger')
const dry = args.includes('--dry'), upload = args.includes('--upload')
const limit = Number(opt('limit', 1e9))
const rows = fs.existsSync(ledgerFile) ? fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []
const last = new Map()
for (const r of rows) last.set(r.clip, r)
let todo = []
if (opt('clips')) todo = opt('clips').split(',').map((id) => last.get(id)).filter(Boolean)
else {
  const inv = JSON.parse(fs.readFileSync(opt('inventory'), 'utf8'))
  const groups = opt('groups').split(',')
  todo = inv.clips.filter((c) => groups.includes(c.group))
}
todo = todo.filter((c) => last.get(c.clip)?.status !== 'ok').slice(0, limit)
const styleOf = (c) => c.style ?? (/\?\s*$/.test(c.text) && ['guide', 'sentence'].includes(c.kind) ? 'question' : c.kind === 'pair' ? 'word' : c.kind)
const secsGuess = (t) => Math.max(1.2, t.split(/\s+/).length * 0.45)
const estUsd = (secs) => (secs * 50 * AUDIO_OUT_PER_M) / 1e6 + (secs / 60) * TRANSCRIBE_PER_MIN * 1.5
if (dry) {
  const secs = todo.reduce((a, c) => a + secsGuess(c.text), 0)
  console.log(JSON.stringify({ dry: true, model: MODEL, voice: VOICE, clips: todo.length, est_seconds: Math.round(secs), est_usd: Math.round(estUsd(secs) * 1000) / 1000, sample: todo.slice(0, 5).map((c) => ({ clip: c.clip, kind: c.kind, style: styleOf(c), text: c.text })) }, null, 1))
  process.exit(0)
}
// 앞뒤 0.3초 고요(24kHz 16비트 = 초당 48,000바이트)
const pad = (pcm) => Buffer.concat([Buffer.alloc(14400), Buffer.from(pcm), Buffer.alloc(14400)])
async function wordTimes(buf) {
  for (let a = 0; ; a++) {
    const fd = new FormData()
    fd.append('file', new Blob([buf]), 'a.wav'); fd.append('model', 'whisper-1'); fd.append('language', 'en')
    fd.append('response_format', 'verbose_json'); fd.append('timestamp_granularities[]', 'word')
    try {
      const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: fd })
      if (r.ok) return (await r.json()).words ?? []
      if (a > 4) throw new Error(`timestamps ${r.status}`)
    } catch (e) { if (a > 4) throw e }
    await new Promise((s) => setTimeout(s, 2000 * (a + 1)))
  }
}
const db = upload ? req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) : null
const out = []
for (const c of todo) {
  let tries = 0, ok = null, buf = null, said = '', usd = 0, tried = []
  // 37차 19:15 ⑤ 고침 — 견본 5 가운데 1 만 통과한 까닭: Realtime 은 글을 바르게 말했다(said = than · caw · key).
  //   떨어진 것은 1초 안쪽 낱말 하나·둘을 받아 적기가 앞뒤 없이 못 가린 것(than→Anne · caw→car · key→tea · Speech 판도 똑같이 탈락).
  //   그래서 ① 앞뒤 0.3초 고요를 붙여 받아 적기에 넘기고 ② 낱말 하나·둘은 「문장 속」 길로: 틀 문장을 말하게 해
  //   문장 전체를 받아 적어 그 자리에 낱말이 있으면 통과, whisper-1 낱말 시각으로 그 낱말만 잘라 쓴다.
  const short = words(c.text).length <= 2
  while (tries < 2 && !ok) {
    tries++
    const input = short ? `The next word is: ${c.text.replace(/\.$/, '')}. That is the word.` : c.text
    const r = await realtimeSpeak({ text: input, voice: VOICE, kind: short ? 'sentence' : styleOf(c), model: MODEL })
    said = r.said
    const secs = r.pcm.length / 48000
    const outTok = r.usage?.output_token_details?.audio_tokens ?? secs * 50
    usd += (outTok * AUDIO_OUT_PER_M) / 1e6
    tried = []
    if (short) {
      const full = wav(r.pcm)
      const ws = await wordTimes(full)
      usd += (secs / 60) * TRANSCRIBE_PER_MIN
      const heardFull = ws.map((w) => w.word).join(' ')
      const i = ws.findIndex((w) => words(w.word)[0] === 'is'), j = ws.findIndex((w, k) => k > i && words(w.word)[0] === 'that')
      const mid = i >= 0 && j > i + 1 ? ws.slice(i + 1, j).map((w) => w.word).join(' ') : ''
      tried.push({ by: 'whisper-1:carrier', heard: heardFull })
      if (mid && textMatch(c.text, mid).ok) {
        const s0 = Math.floor((ws[i].end + 0.02) * 24000) * 2, s1 = Math.floor((ws[j].start - 0.03) * 24000) * 2
        buf = wav(pad(r.pcm.subarray(s0, s1)))
        ok = { by: 'carrier:whisper-1', heard: mid, cut: [ws[i].end, ws[j].start] }
      } else buf = full
      continue
    }
    buf = wav(pad(r.pcm))
    for (const m of CHECKERS) {
      const heard = await transcribe(buf, 'a.wav', m)
      usd += (secs / 60) * TRANSCRIBE_PER_MIN
      tried.push({ by: m, heard })
      if (textMatch(c.text, heard).ok) { ok = { by: m, heard }; break }
    }
  }
  let storage = null
  if (ok && upload) {
    // 같은 클립 이름이 Speech 판으로 이미 있을 수 있다 — Realtime 판은 다른 자리에 둔다(덮지 않음)
    const object = `openai/cedar-rt/${c.clip}.wav`
    const { error } = await db.storage.from(BUCKET).upload(object, buf, { contentType: 'audio/wav', upsert: false })
    if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`올리기 실패 ${object}: ${error.message}`)
    storage = `${BUCKET}/${object}`
  }
  const row = { clip: c.clip, group: c.group, kind: c.kind, style: styleOf(c), text: c.text, text_sha256: c.text_sha256, provider: 'openai', model: MODEL, voice: VOICE, made: new Date().toISOString().slice(0, 10),
    status: ok ? 'ok' : 'fail', tries, file_sha256: sha256(buf), bytes: buf.length, seconds: Math.round(((buf.length - 44) / 48000) * 100) / 100, storage, said, check: ok ?? { tried }, est_usd: Math.round(usd * 1e5) / 1e5, path: 'realtime' }
  if (upload || !ok) fs.appendFileSync(ledgerFile, JSON.stringify(row) + '\n')
  out.push({ text: c.text, ok: !!ok, said, heard: ok?.heard ?? tried.map((t) => t.heard).join(' / '), usd: row.est_usd })
  console.log(ok ? '통과' : '탈락', '|', c.text, '| 말함:', said, '| 들음:', ok?.heard ?? tried.map((t) => t.heard).join(' / '))
}
console.log(JSON.stringify({ n: out.length, ok: out.filter((o) => o.ok).length, usd_est: Math.round(out.reduce((a, o) => a + o.usd, 0) * 1000) / 1000 }, null, 1))
