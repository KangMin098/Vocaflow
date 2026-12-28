// scripts/play/sound/openai-run-r37.mjs
// 37차 ③④⑤ — 목록(openai-inventory-r37.mjs)의 클립을 OpenAI gpt-4o-mini-tts(cedar)로 만든다. 클립 하나에 요청 하나 · 같은 글은 한 번.
//   검사: 받아 적기(gpt-4o-mini-transcribe → whisper-1 → gpt-4o-transcribe 가운데 하나라도 글과 같으면 통과).
//         안 맞으면 한 번 다시 만들고, 두 번 탈락은 장부에 fail 로 남긴다(목록).
//   올림: 개발 Storage play-book-audio/openai/<voice>/<clip>.wav (upsert false — 덮지 않음 · 지우지 않음). --upload 일 때만.
//   장부: <ledger.jsonl> 에 클립마다 한 줄(출처 openai · 모델 · 목소리 · 만든 날 · 글 sha · 파일 sha · 초 · 검사). 이미 ok 인 클립은 건너뜀(재실행 안전).
//   지출: 어림값(초 × 단가)을 쌓아 --budget(하루 기본 100달러 · 오늘 만든 클립만 셈)에 닿기 전에 새 클립을 멈춘다.
//   낱소리·한국어는 목록에서 이미 뺐다. 열쇠는 환경 변수만(출력 안 함).
// 실행(apps/web 에서): node --env-file=<env> ../../scripts/play/sound/openai-run-r37.mjs --inventory <inv.json> --groups c3 --ledger <ledger.jsonl> --out <wav 폴더> [--upload] [--conc 8] [--budget 15] [--limit N]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { STYLE, transcribe, textMatch, wav, sha256 } from './openai-tts-lib.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const req = createRequire(path.join(ROOT, 'apps/web/package.json'))
const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d }
const MODEL = 'gpt-4o-mini-tts', VOICE = opt('voice', 'cedar')
const BUCKET = 'play-book-audio'
// 어림 단가(달러/분) — OpenAI 가격 안내의 분당 어림. 실제 청구는 사용량 화면으로 본다.
const PRICE = { [MODEL]: 0.015, 'gpt-4o-mini-transcribe': 0.003, 'whisper-1': 0.006, 'gpt-4o-transcribe': 0.006 }
const CHECKERS = ['gpt-4o-mini-transcribe', 'whisper-1', 'gpt-4o-transcribe']
const inv = JSON.parse(fs.readFileSync(opt('inventory'), 'utf8'))
const groups = opt('groups').split(',')
const ledgerFile = opt('ledger'), outDir = opt('out')
const conc = Number(opt('conc', 8)), budget = Number(opt('budget', 100)), limit = Number(opt('limit', 1e9))
const upload = args.includes('--upload')
fs.mkdirSync(outDir, { recursive: true })
const db = upload ? req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) : null

const prior = fs.existsSync(ledgerFile) ? fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []
const done = new Set(prior.filter((r) => r.status === 'ok' && r.voice === VOICE && (!upload || r.storage)).map((r) => r.clip))
// 지출 한도 = 하루 100달러(2026-12-28 사용자 고침 · 앞의 「합계 15달러」를 바꿈) — 오늘(UTC 날짜) 만든 클립의 어림값만 센다
const TODAY = new Date().toISOString().slice(0, 10)
let spent = prior.filter((r) => r.made === TODAY).reduce((a, r) => a + (r.est_usd ?? 0), 0)
// 두 번 탈락(fail)한 클립은 다시 만들지 않는다(목록으로) — 네트워크 오류(error)만 다시
const failed = new Set(prior.filter((r) => r.status === 'fail' && r.voice === VOICE).map((r) => r.clip))
const todo = inv.clips.filter((c) => groups.includes(c.group) && !done.has(c.clip) && !failed.has(c.clip)).slice(0, limit)
const styleOf = (c) => (/\?\s*$/.test(c.text) && ['guide', 'sentence'].includes(c.kind) ? 'question' : c.kind)
STYLE.pair ??= 'Say these two English words for a young child learning English, slowly and clearly, with a short pause between them. Say each once. Do not add anything.'
const wait = (ms) => new Promise((s) => setTimeout(s, ms))

async function speakPcm(text, kind) {
  for (let attempt = 0; ; attempt++) {
    let r
    try {
      r = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODEL, voice: VOICE, input: text, instructions: STYLE[kind] ?? STYLE.sentence, response_format: 'pcm' }),
      })
    } catch (e) { if (attempt < 8) { await wait(2000 * (attempt + 1)); continue } throw e }
    if (r.ok) return Buffer.from(await r.arrayBuffer())
    const body = await r.text()
    if (/insufficient_quota|billing/.test(body)) throw Object.assign(new Error(`speech ${r.status} 잔액·청구`), { fatal: true })
    if (r.status === 401) throw Object.assign(new Error('speech 401'), { fatal: true })
    if ((r.status === 429 || r.status >= 500) && attempt < 8) { await wait(1500 * 2 ** Math.min(attempt, 5)); continue }
    throw new Error(`speech ${r.status} ${body.slice(0, 160)}`)
  }
}
async function check(buf, text) {
  const tried = []
  let cost = 0
  const secs = (buf.length - 44) / 48000
  for (const m of CHECKERS) {
    const heard = await transcribe(buf, 'a.wav', m)
    cost += (secs / 60) * PRICE[m]
    const mt = textMatch(text, heard)
    tried.push({ by: m, heard, dist: mt.dist })
    if (mt.ok) return { ok: true, by: m, heard, tried, cost }
  }
  return { ok: false, tried, cost }
}

const stats = { made: 0, ok: 0, fail: 0, retry_ok: 0, seconds: 0, chars: 0, usd: 0, requests: 0, uploaded: 0, stopped_for_budget: false }
const lf = fs.openSync(ledgerFile, 'a')
let idx = 0, fatal = null
async function worker() {
  while (idx < todo.length && !fatal) {
    if (spent >= budget - 0.5) { stats.stopped_for_budget = true; return }
    const c = todo[idx++]
    const kind = styleOf(c)
    let tries = 0, res = null, buf = null, cost = 0
    try {
      while (tries < 2) {
        tries++
        const pcm = await speakPcm(c.text, kind)
        stats.requests++
        buf = wav(pcm)
        const secs = pcm.length / 48000
        cost += (secs / 60) * PRICE[MODEL]
        res = await check(buf, c.text)
        cost += res.cost
        stats.requests += res.tried.length
        if (res.ok) break
      }
    } catch (e) {
      if (e.fatal) { fatal = e.message; return }
      const row = { clip: c.clip, group: c.group, kind: c.kind, style: kind, text: c.text, text_sha256: c.text_sha256, provider: 'openai', model: MODEL, voice: VOICE, made: new Date().toISOString().slice(0, 10), status: 'error', error: String(e.message).slice(0, 200), est_usd: cost }
      fs.writeSync(lf, JSON.stringify(row) + '\n'); spent += cost; stats.usd += cost; stats.fail++
      continue
    }
    const secs = (buf.length - 44) / 48000
    const fileSha = sha256(buf)
    const file = path.join(outDir, `${c.clip}.wav`)
    // 14:40 조율: 음원은 Storage 에만 — 로컬 wav 는 탈락(fail) 클립만 남긴다(같은 소리 판정·사람 확인용)
    if (!res.ok || !upload) fs.writeFileSync(file, buf)
    let storage = null
    if (upload && res.ok) {
      const object = `openai/${VOICE}/${c.clip}.wav`
      let error = null
      for (let a = 0; a < 5; a++) {
        ;({ error } = await db.storage.from(BUCKET).upload(object, buf, { contentType: 'audio/wav', upsert: false }))
        if (!error || /exists|Duplicate/i.test(error.message)) break
        await wait(2000 * (a + 1))
      }
      if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`올리기 실패 ${object}: ${error.message}`)
      storage = `${BUCKET}/${object}`
      if (!error) stats.uploaded++
    }
    const row = { clip: c.clip, group: c.group, kind: c.kind, style: kind, text: c.text, text_sha256: c.text_sha256, provider: 'openai', model: MODEL, voice: VOICE, made: new Date().toISOString().slice(0, 10),
      status: res.ok ? 'ok' : 'fail', tries, file_sha256: fileSha, bytes: buf.length, seconds: Math.round(secs * 100) / 100, storage, check: res.ok ? { by: res.by, heard: res.heard } : { tried: res.tried }, est_usd: Math.round(cost * 1e5) / 1e5 }
    fs.writeSync(lf, JSON.stringify(row) + '\n')
    spent += cost; stats.usd += cost; stats.made++; stats.seconds += secs; stats.chars += c.text.length
    if (res.ok) { stats.ok++; if (tries > 1) stats.retry_ok++ } else stats.fail++
    if (stats.made % 50 === 0) console.log(`… ${stats.made}/${todo.length} ok ${stats.ok} fail ${stats.fail} · 어림 $${stats.usd.toFixed(3)} (누계 $${spent.toFixed(3)})`)
  }
}
console.log(`할 클립 ${todo.length} (묶음 ${groups.join(',')}) · 이미 된 것 ${done.size} · 누계 어림 $${spent.toFixed(3)} · 한도 $${budget}`)
await Promise.all(Array.from({ length: conc }, worker))
fs.closeSync(lf)
stats.usd = Math.round(stats.usd * 1000) / 1000
stats.seconds = Math.round(stats.seconds)
console.log(JSON.stringify({ groups, ...stats, spent_total_est: Math.round(spent * 1000) / 1000, fatal }, null, 1))
if (fatal) process.exit(3)
