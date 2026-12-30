// scripts/play/sound/cast/cast-run.mjs
// 37차 21:20 조율 — 배역으로 소리 만들기(cast-scope 목록 → 클립 → 손질 → 받아 적기 → Storage → 장부 → 지도).
//   클립 id = sha256(voice \n 말투 지시 \n 글) 앞 20자 — 같은 글·같은 말투는 한 번만 만든다(여러 키가 나눠 씀).
//   자리: Storage play-book-audio/openai/cast/<voice>/<clip>.wav (upsert false · cedar 클립은 그대로 둔다).
//   장부: cast/ledger.jsonl — 클립마다 한 줄(source openai · role · voice · 말투 · 손질 · 검사 · sha). 뒤 줄이 앞 줄을 이긴다. 이미 ok 인 클립은 건너뜀(재실행 안전).
//   지도: cast/map/map-<name>.json — 키 → { url, clip, role, source{provider,model,voice}, seconds, text, app_paths? } · 구현 build-override 가 role 칸을 받는다.
//   받아 적기 셋 다 안 맞으면 한 번 더 만들고, 그래도 안 맞으면 fail(지도에서 빠짐 · 목록에 남음).
// 실행(apps/web): node --env-file=<env> --tls-max-v1.2 ../../scripts/play/sound/cast/cast-run.mjs <scope.json> --roles teacher,tier1 [--groups g12,c3] [--limit N] [--jobs 6] [--map <name>] [--dry]
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { speech, transcribe, textMatch, sha256, words as wordsOf } from '../openai-tts-lib.mjs'
import { countWords } from '../voice-measure-lib.mjs'
import { PACE, paceOf, moodOf, instructionsFor, post } from './cast.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d }
const scope = JSON.parse(fs.readFileSync(args[0], 'utf8'))
const roles = opt('roles', '').split(',').filter(Boolean)
const groups = opt('groups') ? opt('groups').split(',') : null
const keepFails = opt('keep-fails') // 44차: 탈락한 음원을 이 폴더에 <clip>.wav 로 남긴다(저장소 밖 · 검수용)
const dry = args.includes('--dry'), jobs = Number(opt('jobs', 6)), limit = Number(opt('limit', 1e9))
const VOICE = { teacher: 'marin', tier1: 'coral', tier2: 'ash', tier3: 'ballad' }
const BUCKET = 'play-book-audio', PUB = `https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/${BUCKET}/`
const CHECKERS = ['gpt-4o-mini-transcribe', 'whisper-1', 'gpt-4o-transcribe']
const LEDGER = path.join(HERE, 'ledger.jsonl')
const TMP = path.join(os.tmpdir(), 'vf-cast')
fs.mkdirSync(TMP, { recursive: true })
if (!String(process.env.NEXT_PUBLIC_SUPABASE_URL).includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = dry ? null : req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// 줄 → 클립
const rows = scope.rows.filter((r) => roles.includes(r.role) && (!groups || groups.includes(r.group)))
const clipOf = (r) => {
  const voice = r.voice ?? VOICE[r.role]
  const q = r.kind !== 'narration' && r.kind !== 'word' && /\?\s*["”’]?$/.test(r.text.trim())
  const mood = r.kind === 'word' || r.kind === 'guide' ? 'plain' : moodOf(r.text, r.note ?? '')
  const instr = instructionsFor({ role: r.role === 'tier1' ? 'pip' : r.role === 'tier2' ? 'bix' : r.role === 'tier3' ? 'ren' : r.role, island: r.island, mood, stress: r.stress ?? [], kind: r.kind === 'word' ? 'word' : q ? 'question' : 'sentence' }) + (r.say_hint ? ` Pronounce the names like this: ${r.say_hint}.` : '') // 44차: 이름 읽는 법
  return { voice, mood, instr, clip: sha256(`${voice}\n${instr}\n${r.text}`).slice(0, 20) }
}
const clips = new Map()
for (const r of rows) { const c = clipOf(r); r._clip = c.clip; if (!clips.has(c.clip)) clips.set(c.clip, { ...c, text: r.text, role: r.role, island: r.island, kind: r.kind }) }
const last = new Map()
if (fs.existsSync(LEDGER)) for (const l of fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean)) { const x = JSON.parse(l); last.set(x.clip, x) }
const todo = [...clips.values()].filter((c) => last.get(c.clip)?.status !== 'ok').slice(0, limit)
const words = todo.reduce((a, c) => a + countWords(c.text), 0)
// 어림: 말 0.45초/낱말 · tts 출력 분당 ≈0.015달러 · 받아 적기 분당 0.003~0.006(대개 첫 검사에서 통과)
const est = (words * 0.45 / 60) * (0.015 + 0.004) + todo.length * 0.0002
console.log(JSON.stringify({ rows: rows.length, clips: clips.size, todo: todo.length, est_usd: Math.round(est * 100) / 100 }))
if (dry) process.exit(0)

// 같은 소리 — 받아 적기가 같은 소리의 다른 철자로 적은 것(openai-accept-r37 의 묶음 + 이번에 본 것). 띄어쓰기 차이도 같게 본다.
const SETS = [
  ['colour', 'color'], ['colourful', 'colorful'], ['favourite', 'favorite'], ['neighbour', 'neighbor'], ['practise', 'practice'], ['realise', 'realize'], ['honour', 'honor'], ['theater', 'theatre'],
  ['metre', 'meter'], ['fibre', 'fiber'], ['mum', 'mom'], ['mamma', 'mama', 'momma'], ['board', 'bored'], ['buy', 'by', 'bye'], ["you're", 'your', 'yore'], ['know', 'no'],
  ['high', 'hi'], ['be', 'b', 'bee'], ['for', 'four', '4'], ["they're", 'there', 'their'], ['too', 'two', 'to', '2'], ['won', 'one', '1'], ['sew', 'so', 'sow'],
  ['weigh', 'way'], ['write', 'right'], ['meet', 'meat'], ['see', 'c', 'sea'], ['wrap', 'rap'], ['eye', 'i', 'aye'], ['son', 'sun'], ['steal', 'steel'], ['seem', 'seam'],
  ["you'll", 'yule'], ["we'll", 'wheel', 'weal'], ["she'd", 'shed'], ['y', 'why', 'wye'], ['carry', 'kerry'],
  ['hmmm', 'hmm', 'hm', 'mmm', 'mm'], ['mmmm', 'mmm', 'mm', 'hmm'], ['ooh', 'oh', 'ooo', 'oooh'], ['dufff', 'duff', 'dough'],
]
// 44차: 이름 읽는 법(name-readings-r44.json) — 받아 적기가 그 이름을 같은 소리의 낱말로 적은 것은 같게 본다.
const NAME_READ = JSON.parse(fs.readFileSync(path.join(HERE, 'name-readings-r44.json'), 'utf8')).names
for (const n of Object.values(NAME_READ)) SETS.push(n.heard)
const canon = new Map()
for (const st of SETS) for (const w of st) if (!canon.has(w)) canon.set(w, st[0])
const sameSound = (a, b) => { const n = (x) => wordsOf(x).map((w) => canon.get(w) ?? w).join(''); return n(a) === n(b) }
let usd = 0, done = 0, fails = 0
async function one(c) {
  let check = null, pp = null, tries = 0
  const out = path.join(TMP, `${c.clip}.wav`)
  while (tries < 2 && !check?.ok) {
    tries++
    const raw = path.join(TMP, `${c.clip}-raw${tries}.wav`)
    let buf
    for (let a = 0; ; a++) {
      try { buf = await speech({ text: c.text, voice: c.voice, format: 'wav', instructions: c.instr }); break } catch (e) {
        if (/401|insufficient|quota|billing/i.test(String(e.message))) throw new Error('OpenAI 열쇠 · 잔액 문제 — 멈춤')
        if (a > 4) throw e
        await new Promise((s) => setTimeout(s, 3000 * (a + 1)))
      }
    }
    fs.writeFileSync(raw, buf)
    usd += countWords(c.text) * 0.45 / 60 * 0.015 + 0.0002
    pp = post(raw, out, { nWords: countWords(c.text), wpsTarget: PACE[paceOf(c.role, c.island)].wps, tail: c.kind === 'narration' ? 0.1 : 0.3 })
    const tried = []
    const ob = fs.readFileSync(out)
    for (const m of CHECKERS) {
      let heard = ''
      for (let a = 0; ; a++) { try { heard = await transcribe(ob, 'a.wav', m); break } catch (e) { if (a > 4) throw e; await new Promise((s) => setTimeout(s, 3000 * (a + 1))) } }
      usd += (pp.after.seconds / 60) * 0.004
      tried.push({ by: m, heard })
      if (textMatch(c.text, heard).ok) { check = { ok: true, by: m, heard }; break }
      if (sameSound(c.text, heard)) { check = { ok: true, by: `same-sound:${m}`, heard }; break }
    }
    if (!check?.ok) check = { ok: false, tried }
    try { fs.unlinkSync(raw) } catch {}
  }
  const ob = fs.readFileSync(out)
  let storage = null
  if (!check.ok && keepFails) { fs.mkdirSync(keepFails, { recursive: true }); fs.copyFileSync(out, path.join(keepFails, `${c.clip}.wav`)) }
  if (check.ok) {
    const object = `openai/cast/${c.voice}/${c.clip}.wav`
    // 네트워크 끊김은 다시(다섯 번) — 이미 있음은 통과
    for (let a = 0; ; a++) {
      let error
      try { ({ error } = await db.storage.from(BUCKET).upload(object, ob, { contentType: 'audio/wav', upsert: false })) } catch (e) { error = e }
      if (!error || /exists|Duplicate/i.test(error.message)) break
      if (a > 4) throw new Error(`올리기 ${object}: ${error.message}`)
      await new Promise((r) => setTimeout(r, 3000 * (a + 1)))
    }
    storage = object
  }
  const row = { clip: c.clip, status: check.ok ? 'ok' : 'fail', source: 'openai', model: 'gpt-4o-mini-tts', role: c.role, voice: c.voice, island: c.island, kind: c.kind, mood: c.mood, text: c.text, text_sha256: sha256(c.text), instructions: c.instr, tempo: pp.tempo, gain_db: pp.gain_db, seconds: pp.after.seconds, wps: pp.after.wps, lufs: pp.after.lufs, pitch: pp.after.pitch, tries, check, file_sha256: sha256(ob), storage, made: '2026-12-28' }
  fs.appendFileSync(LEDGER, JSON.stringify(row) + '\n')
  last.set(c.clip, row)
  try { fs.unlinkSync(out) } catch {}
  done++; if (!check.ok) fails++
  if (done % 50 === 0) console.log(`… ${done}/${todo.length} · 탈락 ${fails} · 약 ${usd.toFixed(2)}달러`)
}
const queue = [...todo]
// 한 클립의 실패(네트워크 등)는 장부에 안 남기고 넘어간다 — 다시 돌리면 그 클립만 한다. 열쇠·잔액 문제는 멈춘다.
let errors = 0
await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) { const c = queue.shift(); try { await one(c) } catch (e) { if (/열쇠/.test(e.message)) { queue.length = 0; console.log(e.message); break } errors++; console.log('건너뜀', c.clip, String(e.message).slice(0, 80)) } } }))
console.log('건너뛴 클립', errors)

// 지도
const name = opt('map', roles.join('-'))
fs.mkdirSync(path.join(HERE, 'map'), { recursive: true })
const entries = [], miss = []
for (const r of rows) {
  const l = last.get(r._clip)
  if (l?.status !== 'ok') { miss.push({ key: r.key, text: r.text }); continue }
  entries.push({ key: r.key, ...(r.app_paths ? { app_paths: r.app_paths } : {}), url: PUB + l.storage, clip: l.clip, role: r.role, seconds: l.seconds, text: r.text, source: { provider: 'openai', model: l.model, voice: l.voice, made: l.made, text_sha256: l.text_sha256, file_sha256: l.file_sha256 } })
}
fs.writeFileSync(path.join(HERE, 'map', `map-${name}.json`), JSON.stringify({ made: new Date().toISOString(), name, roles, format: 'wav · 24 kHz · 16-bit · mono · -17.5 LUFS', rows: rows.length, ready: entries.length, missing: miss.length, entries, missing_list: miss }, null, 1) + '\n')
console.log(JSON.stringify({ done, fails, usd_est: Math.round(usd * 100) / 100, map: name, ready: entries.length, missing: miss.length }))
