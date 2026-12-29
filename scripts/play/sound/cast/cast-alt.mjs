// scripts/play/sound/cast/cast-alt.mjs
// 37차 21:20 조율 ④ 대안 견본 —
//   (가) Bix 이야기꾼: ash(119Hz)가 낮다는 평 → 같은 다섯 줄과 섬 4 이야기 한 편(i4-l16-u1)을 ash · sage · ballad · marin(이야기 말투)으로.
//   (나) 열린 바다 여섯 → 넷(sage · verse · shimmer · cedar) 안: 열린 바다 책 한 권을 네 목소리로.
//   만드는 법은 cast-samples 와 같다(배역 말투 · 손질 · 받아 적기 · Storage openai/cast-sample/<무리>/ · upsert false). 결과 cast/alt.json.
// 실행(apps/web): node --env-file=<env> --tls-max-v1.2 ../../scripts/play/sound/cast/cast-alt.mjs <tmpdir>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { speech, transcribe, textMatch, sha256 } from '../openai-tts-lib.mjs'
import { countWords } from '../voice-measure-lib.mjs'
import { PACE, paceOf, moodOf, instructionsFor, post, joinBook } from './cast.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const [tmp] = process.argv.slice(2)
fs.mkdirSync(tmp, { recursive: true })
const BUCKET = 'play-book-audio', PUB = `https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/${BUCKET}/`
const db = req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const CHECKERS = ['gpt-4o-mini-transcribe', 'whisper-1', 'gpt-4o-transcribe']
const LEDGER = path.join(HERE, 'sample-ledger.jsonl')
let usd = 0
async function put(object, file) {
  const { error } = await db.storage.from(BUCKET).upload(object, fs.readFileSync(file), { contentType: 'audio/wav', upsert: false })
  if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`올리기 ${object}: ${error.message}`)
  return PUB + object
}
// role = 말투 무리(bix · sea_*) · voice = 견줄 목소리
async function make({ slot, role, voice, island, text, note = '', tail = 0.3, stress = [] }) {
  const mood = moodOf(text, note)
  const instr = instructionsFor({ role, island, mood, stress, kind: /\?\s*["”]?$/.test(text.trim()) ? 'question' : 'sentence' })
  const id = sha256(`${voice}\n${instr}\n${text}`).slice(0, 20)
  const out = path.join(tmp, `${id}.wav`)
  let check = null, pp = null, tries = 0
  while (tries < 2 && !check?.ok) {
    tries++
    const raw = path.join(tmp, `${id}-raw${tries}.wav`)
    if (!fs.existsSync(raw)) { fs.writeFileSync(raw, await speech({ text, voice, format: 'wav', instructions: instr })); usd += countWords(text) * 0.45 / 60 * 0.015 + 0.0002 }
    pp = post(raw, out, { nWords: countWords(text), wpsTarget: PACE[paceOf(role, island)].wps, tail })
    const tried = []
    for (const m of CHECKERS) { const heard = await transcribe(fs.readFileSync(out), 'a.wav', m); usd += pp.after.seconds / 60 * 0.004; tried.push({ by: m, heard }); if (textMatch(text, heard).ok) { check = { ok: true, by: m, heard }; break } }
    if (!check?.ok) check = { ok: false, tried }
  }
  const url = await put(`openai/cast-sample/${slot}/${voice}/${id}.wav`, out)
  fs.appendFileSync(LEDGER, JSON.stringify({ id, source: 'openai', model: 'gpt-4o-mini-tts', slot, role, voice, island, mood, text, instructions: instr, tempo: pp.tempo, after: { pitch: pp.after.pitch, wps: pp.after.wps, lufs: pp.after.lufs }, check, file_sha256: sha256(fs.readFileSync(out)), url, made: '2026-12-28' }) + '\n')
  return { url, ok: check.ok, file: out, after: pp.after, mood }
}
async function book({ slot, role, voice, island, sents }) {
  const parts = []
  for (const s of sents) parts.push({ ...s, ...(await make({ slot, role, voice, island, text: s.text, note: s.note ?? '', tail: 0.1, stress: s.stress ?? [] })) })
  const breaks = new Set(parts.map((p, i) => (i < parts.length - 1 && parts[i + 1].page !== p.page ? i : -1)).filter((i) => i >= 0))
  const whole = path.join(tmp, `${slot}-${voice}-whole.wav`)
  joinBook(parts.map((p) => p.file), whole, breaks, PACE[paceOf(role, island)])
  return { voice, whole: await put(`openai/cast-sample/${slot}/${voice}/book-${sha256(fs.readFileSync(whole)).slice(0, 16)}.wav`, whole), ok: parts.filter((p) => p.ok).length, n: parts.length, fails: parts.filter((p) => !p.ok).map((p) => p.text), pitch: Math.round(parts.reduce((a, p) => a + (p.after.pitch ?? 0), 0) / parts.length) }
}
const splitS = (t) => (t.match(/[^.!?]+[.!?]+["”’']?|[^.!?]+$/g) ?? [t]).map((s) => s.trim()).filter(Boolean)
const res = { made: '2026-12-28 37차 21:20 ④ 대안 견본', bix_lines: [], bix_book: null, sea4_book: null }

// (가) Bix 다섯 줄 — samples.json 의 bix 줄(ash 판은 이미 있음)
const sm = JSON.parse(fs.readFileSync(path.join(HERE, 'samples.json'), 'utf8'))
const BIX = ['ash', 'sage', 'ballad', 'marin']
for (const l of sm.lines.filter((x) => x.role === 'bix')) {
  const row = { text: l.text, gemini: l.gemini, voices: {} }
  for (const v of BIX) {
    if (v === 'ash') { row.voices.ash = { url: l.url, ok: l.ok, pitch: l.after.pitch }; continue }
    const r = await make({ slot: 'bix-alt', role: 'bix', voice: v, island: 4, text: l.text })
    row.voices[v] = { url: r.url, ok: r.ok, pitch: r.after.pitch }
  }
  res.bix_lines.push(row)
}
// 섬 4 이야기 한 편
const s4 = JSON.parse(fs.readFileSync(path.resolve(HERE, '../../own-stories/unit-fit4-passed-20261227.json'), 'utf8'))
const st = (Array.isArray(s4) ? s4 : s4.stories ?? s4.items ?? Object.values(s4)).find((x) => x.unit === 'i4-l16-u1')
const sents4 = st.pages.flatMap((p) => splitS(p.text).map((text) => ({ page: p.n, text, note: (p.picture?.words ?? []).join(' ') })))
res.bix_book = { title: st.title, unit: st.unit, voices: [] }
for (const v of BIX) res.bix_book.voices.push(await book({ slot: 'bix-alt', role: 'bix', voice: v, island: 4, sents: sents4 }))

// (나) 열린 바다 넷 — 한 권(놀이 · 물음이 섞인 짧은 책)
const SEA = { id: '9cd66f38-bb3b-4020-b298-19995ceffb0d' }
const { data: row } = await db.from('play_book_bundles').select('elements').eq('book_id', SEA.id).is('edition_id', null).order('revision', { ascending: false }).limit(1).single()
const { data: lb } = await db.from('library_books').select('title').eq('id', SEA.id).single()
const seaS = row.elements.narration_v2.sentences.map((s) => ({ page: s.page, text: s.text, gemini: s.clear?.url ?? null }))
res.sea4_book = { title: lb.title, book_id: SEA.id, n: seaS.length, gemini: seaS.map((s) => s.gemini), pages: seaS.map((s) => s.page), voices: [] }
for (const v of ['sage', 'verse', 'shimmer', 'cedar']) res.sea4_book.voices.push(await book({ slot: 'sea4', role: 'sea', voice: v, island: null, sents: seaS }))
res.usd_est = Math.round(usd * 1000) / 1000
fs.writeFileSync(path.join(HERE, 'alt.json'), JSON.stringify(res, null, 1) + '\n')
console.log(JSON.stringify({ bix_lines: res.bix_lines.length, bix_book: res.bix_book.voices.map((v) => `${v.voice} ${v.ok}/${v.n} ${v.pitch}Hz`), sea4: res.sea4_book.voices.map((v) => `${v.voice} ${v.ok}/${v.n}`), usd: res.usd_est }))
