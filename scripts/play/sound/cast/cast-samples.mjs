// scripts/play/sound/cast/cast-samples.mjs
// 37차 20:00 ⑤ 배역 견본 — 선생님 10줄 · 이야기꾼마다 5줄 · 책 셋(섬 1 · 섬 6 · 열린 바다) 처음부터 끝까지를
//   배역표(cast.mjs)의 목소리와 말투로 gpt-4o-mini-tts 에서 만들고, 손질(늦추기 · 같은 LUFS · 고요) 뒤 받아 적기 검사(셋 중 하나 일치).
//   견줄 Gemini 소리(같은 줄)도 같은 Storage 자리에 복사해 둔다(전화기에서 열리게). 모두 개발 Storage `play-book-audio/openai/cast-sample/` · upsert false.
//   장부: cast/sample-ledger.jsonl (출처 openai · 배역 · 목소리 · 말투 · 글 · sha · 검사). 표: cast/samples.json (듣기 쪽이 읽음).
// 실행(apps/web): node --env-file=<env> --tls-max-v1.2 ../../scripts/play/sound/cast/cast-samples.mjs <tmpdir> [--upload]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { speech, transcribe, textMatch, sha256 } from '../openai-tts-lib.mjs'
import { countWords } from '../voice-measure-lib.mjs'
import { ROLES, PACE, paceOf, moodOf, instructionsFor, post, joinBook } from './cast.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const [tmp] = process.argv.slice(2)
const upload = process.argv.includes('--upload')
const BUCKET = 'play-book-audio', PUB = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`
const db = req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const VG = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web/public/kids/media/voice-g1'
const CHECKERS = ['gpt-4o-mini-transcribe', 'whisper-1', 'gpt-4o-transcribe']
const LEDGER = path.join(HERE, 'sample-ledger.jsonl')
fs.mkdirSync(tmp, { recursive: true })
let usd = 0

async function put(object, file) {
  if (!upload) return null
  const { error } = await db.storage.from(BUCKET).upload(object, fs.readFileSync(file), { contentType: 'audio/wav', upsert: false })
  if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`올리기 ${object}: ${error.message}`)
  return PUB + object
}
async function geminiCopy(src, name) {
  if (!src) return null
  if (/^https?:/.test(src)) return src
  return put(`openai/cast-sample/gemini/${name}.wav`, src)
}

// 한 줄 만들기 — 두 번까지 · 손질 · 검사
async function make({ role, island, text, kind = 'sentence', mood, stress = [], tail = 0.3 }) {
  const voice = ROLES[role].voice
  const md = mood ?? (kind === 'word' ? 'plain' : moodOf(text))
  const instr = instructionsFor({ role, island, mood: md, stress, kind: kind === 'sentence' && /\?\s*["”]?$/.test(text.trim()) ? 'question' : kind })
  const id = sha256(`${role}\n${voice}\n${instr}\n${text}`).slice(0, 20)
  const out = path.join(tmp, `${id}.wav`)
  let check = null, tries = 0, pp = null
  while (tries < 2 && !check?.ok) {
    tries++
    const raw = path.join(tmp, `${id}-raw${tries}.wav`)
    if (!fs.existsSync(raw)) {
      fs.writeFileSync(raw, await speech({ text, voice, format: 'wav', instructions: instr }))
      usd += countWords(text) * 0.45 / 60 * 0.015 + 0.0002
    }
    pp = post(raw, out, { nWords: countWords(text), wpsTarget: PACE[paceOf(role, island)].wps, tail: kind === 'word' ? 0.3 : tail })
    const buf = fs.readFileSync(out)
    const tried = []
    for (const m of CHECKERS) {
      const heard = await transcribe(buf, 'a.wav', m)
      usd += (pp.after.seconds / 60) * 0.006
      tried.push({ by: m, heard })
      if (textMatch(text, heard).ok) { check = { ok: true, by: m, heard }; break }
    }
    if (!check?.ok) check = { ok: false, tried }
  }
  const url = await put(`openai/cast-sample/${role}/${id}.wav`, out)
  const row = { id, source: 'openai', model: 'gpt-4o-mini-tts', role, voice, island: island ?? null, kind, mood: md, stress, text, instructions: instr, tempo: pp.tempo, gain_db: pp.gain_db, after: { pitch: pp.after.pitch, wps: pp.after.wps, lufs: pp.after.lufs, seconds: pp.after.seconds }, check, file_sha256: sha256(fs.readFileSync(out)), url, made: '2026-12-28' }
  fs.appendFileSync(LEDGER, JSON.stringify(row) + '\n')
  console.log(check.ok ? '통과' : '탈락', role, voice, '|', text.slice(0, 60), '|', pp.after.wps, 'w/s', pp.after.lufs, 'LUFS')
  return { ...row, file: out }
}

const res = { made: '2026-12-28 37차 20:00 ⑤ 배역 견본', roles: ROLES, lines: [], books: [] }

// 선생님 10줄 — Gemini 앱 소리와 같은 글
const target = JSON.parse(fs.readFileSync(path.join(HERE, 'target.json'), 'utf8'))
const vgClips = JSON.parse(fs.readFileSync('D:/workspace/projects/vocaflow/main/apps/web/src/lib/play-content/voice-g1.json', 'utf8')).clips
const gemFileOf = (text) => {
  if (!/\s/.test(text)) { const f = path.join(VG, 'word', `${text}.wav`); return fs.existsSync(f) ? f : null }
  const k = Object.entries(vgClips).find(([, c]) => c.text === text && c.voice === 'Sulafat')?.[0]
  const f = k && path.join(VG, `${k}.wav`)
  return f && fs.existsSync(f) ? f : null
}
const TEACHER = [['basket', 'word'], ['splash', 'word'], ['summer', 'word'], ['Where is a butterfly?'], ['Birds and butterflies are different.'], ['Which animal eats meat?'],
  ['How many legs? Two!'], ['Are the two the same?'], ['Four animals eat plants. The lion is different.'], ['How many fish here?']]
for (const [t, kind] of TEACHER) {
  const r = await make({ role: 'teacher', island: 1, text: t, kind: kind ?? 'sentence' })
  res.lines.push({ group: 'teacher', role: 'teacher', voice: r.voice, text: t, url: r.url, ok: r.check.ok, after: r.after, gemini: await geminiCopy(gemFileOf(t), sha256(t).slice(0, 16)) })
}

// 이야기꾼마다 5줄 — Gemini 낭독 문장(과녁 20)에서 돌려 쓴다
const narr = JSON.parse(fs.readFileSync(path.join(HERE, 'target-narr.json'), 'utf8'))
const NARR = Object.keys(ROLES).filter((r) => r !== 'teacher')
for (const [ri, role] of NARR.entries()) {
  const island = role === 'pip' ? 1 : role === 'bix' ? 4 : role === 'ren' ? 6 : null
  for (let k = 0; k < 5; k++) {
    const n = narr[(ri * 5 + k) % narr.length]
    const r = await make({ role, island, text: n.t, tail: 0.3 })
    res.lines.push({ group: 'narrator', role, voice: r.voice, text: n.t, url: r.url, ok: r.check.ok, mood: r.mood, after: r.after, gemini: n.u })
  }
}

// 책 셋 — 처음부터 끝까지
const BOOKS = [{ id: 'f002e755-5ab0-4b01-9c58-96f370e257c4', role: 'pip', island: 1 }, { id: '6faeac0f-62ab-4cc1-897f-e349681fed23', role: 'ren', island: 6, story: ['unit-fit6-passed-20261227.json', 'i6-l26-u1'] }, { id: '0793464b-8211-455e-963f-045fc98ce301', role: 'sea_calm', island: null }]
const splitS = (t) => (t.match(/[^.!?]+[.!?]+["”’']?|[^.!?]+$/g) ?? [t]).map((s) => s.trim()).filter(Boolean)
for (const b of BOOKS) {
  const { data: row } = await db.from('play_book_bundles').select('elements').eq('book_id', b.id).is('edition_id', null).order('revision', { ascending: false }).limit(1).single()
  const { data: lb } = await db.from('library_books').select('title').eq('id', b.id).single()
  const e = row.elements
  let sents = e.narration_v2?.sentences?.map((s) => ({ page: s.page, text: s.text, gemini: s.clear?.url ?? null }))
  if (!sents?.length && b.story) {
    // 꾸러미에 낭독이 없는 맞춤 이야기 — 이야기 파일의 쪽 글(그림 낱말은 감정 뽑기의 덧글로)
    const sf = JSON.parse(fs.readFileSync(path.resolve(HERE, '../../own-stories', b.story[0]), 'utf8'))
    const st = (Array.isArray(sf) ? sf : sf.stories ?? sf.items ?? Object.values(sf)).find((x) => x.unit === b.story[1])
    sents = st.pages.flatMap((p) => splitS(p.text).map((text) => ({ page: p.n, text, note: (p.picture?.words ?? []).join(' '), gemini: null })))
  }
  const stressWords = (e.words ?? []).map((w) => (typeof w === 'string' ? w : w.word)).filter(Boolean)
  const parts = []
  for (const s of sents) {
    const stress = stressWords.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(s.text)).slice(0, 2)
    const r = await make({ role: b.role, island: b.island, text: s.text, stress, tail: 0.1, mood: moodOf(s.text, s.note ?? '') })
    parts.push({ ...s, url: r.url, ok: r.check.ok, mood: r.mood, file: r.file, voice: r.voice })
  }
  const breaks = new Set(parts.map((p, i) => (i < parts.length - 1 && parts[i + 1].page !== p.page ? i : -1)).filter((i) => i >= 0))
  const whole = path.join(tmp, `book-${b.id.slice(0, 8)}-${b.role}.wav`)
  joinBook(parts.map((p) => p.file), whole, breaks, PACE[paceOf(b.role, b.island)])
  const wholeUrl = await put(`openai/cast-sample/book/${sha256(fs.readFileSync(whole)).slice(0, 20)}.wav`, whole)
  res.books.push({ book_id: b.id, title: lb?.title, role: b.role, voice: ROLES[b.role].voice, island: b.island, whole: wholeUrl, sentences: parts.map(({ file, ...p }) => p) })
}
res.usd_est = Math.round(usd * 1000) / 1000
res.ok = { lines: res.lines.filter((l) => l.ok).length + '/' + res.lines.length, book_sentences: res.books.flatMap((b) => b.sentences).filter((s) => s.ok).length + '/' + res.books.flatMap((b) => b.sentences).length }
fs.writeFileSync(path.join(HERE, 'samples.json'), JSON.stringify(res, null, 1) + '\n')
console.log(JSON.stringify({ ok: res.ok, usd_est: res.usd_est }))
