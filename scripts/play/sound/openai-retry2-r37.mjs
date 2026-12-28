// scripts/play/sound/openai-retry2-r37.mjs
// 37차 18:15 조율 ② — 아직 통과 못 한 클립(fail · error)을 한 번 더 「다른 길」로 만든다(목소리 cedar 그대로).
//   길 0 「다시」: 망 오류(error)였던 것은 원래 말투로 한 번.
//   길 1 「말투 바꾸기」: 이름·낯선 낱말은 쓰인 글자대로 음절마다 또렷이, 숫자·기호는 글자대로 · 낱말은 아주 느리게.
//   길 2 「문장 속 넣어 자르기」: 낱말 하나·둘만. "The next word is: X. That is the word." 를 읽게 하고 whisper-1 낱말 시각으로 X 만 자른다.
//   길 3 「글자-소리 맞춤 점수」: 받아 적기가 글과 철자로 같지 않아도, 두 글을 소리 꼴(자음 뼈대 · 겹글자 · 철자 변이 정리)로 바꿔
//         견준 점수(0~1)가 1(소리 꼴이 똑같음)이고 낱말 수가 같으면 통과. 이렇게 통과한 것은 모두 사람 듣기 목록에 「의심」으로 올라간다.
//   어느 길로도 안 되면 장부에 fail(retry2 'all-failed')로 남긴다. 통과는 개발 Storage 에 올림(upsert false · 덮지 않음).
// 실행(apps/web 에서): node --env-file=<env> ../../scripts/play/sound/openai-retry2-r37.mjs <ledger.jsonl> <wav 폴더> [--dry]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { STYLE, transcribe, textMatch, wav, sha256, words } from './openai-tts-lib.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const [ledgerFile, dir] = process.argv.slice(2)
const dry = process.argv.includes('--dry')
const VOICE = 'cedar', MODEL = 'gpt-4o-mini-tts', BUCKET = 'play-book-audio'
const CHECKERS = ['gpt-4o-mini-transcribe', 'whisper-1', 'gpt-4o-transcribe']
const K = () => process.env.OPENAI_API_KEY
const db = dry ? null : req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const rows = fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const last = new Map()
for (const r of rows) last.set(r.clip, r)
const todo = [...last.values()].filter((r) => (r.status === 'fail' || r.status === 'error') && !r.retry2_r37)

const CAREFUL = {
  word: 'Say this single English word for a young child learning English. Speak very slowly and very clearly; make every sound distinct (for "th" put the tongue between the teeth, never "f" or "t"). Say only the word, once.',
  text: 'Read this for a young child, warm and clear. Names and unfamiliar words: pronounce them exactly as they are spelled, syllable by syllable, a little slower than the rest. Read numbers and symbols aloud as words (+ is "plus", = is "equals"). Read the text exactly as written; do not add or skip anything.',
}

// 소리 꼴: 영국/미국 철자 · 겹글자 · 묵음 h · 비슷한 홀소리를 하나로 — 「글자-소리 맞춤」의 뼈대
const SYM = { '+': ' plus ', '=': ' equals ', '&': ' and ', '%': ' percent ' }
function soundForm(s) {
  const t = String(s).replace(/[+=&%]/g, (c) => SYM[c])
  return words(t).map((w) => w
    .replace(/'/g, '')
    .replace(/our\b/g, 'or').replace(/([^aeiou])re\b/g, '$1er').replace(/ise\b/g, 'ize').replace(/yj/g, 'aj')
    .replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/q/g, 'k').replace(/x/g, 'ks').replace(/z/g, 's')
    .replace(/([bdfgkpst])h/g, '$1').replace(/ee|ea|ie|ey|y/g, 'i').replace(/oo|ou|ew/g, 'u').replace(/([a-z])\1+/g, '$1')
    .replace(/[aeiou]+/g, 'a')).join(' ')
}
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}
export function alignScore(text, heard) {
  const a = soundForm(text), b = soundForm(heard)
  if (!a || !b) return { score: 0, same_count: false }
  const score = 1 - lev(a, b) / Math.max(a.length, b.length)
  return { score: Math.round(score * 1000) / 1000, same_count: a.split(' ').length === b.split(' ').length }
}

const wait = (ms) => new Promise((s) => setTimeout(s, ms))
async function speak(input, instructions) {
  for (let a = 0; ; a++) {
    try {
      const r = await fetch('https://api.openai.com/v1/audio/speech', { method: 'POST', headers: { Authorization: `Bearer ${K()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: MODEL, voice: VOICE, input, instructions, response_format: 'pcm' }) })
      if (r.ok) return Buffer.from(await r.arrayBuffer())
      const body = await r.text()
      if (r.status === 401 || /insufficient_quota|billing/.test(body)) throw Object.assign(new Error(`speech ${r.status}`), { fatal: true })
      if (a > 5) throw new Error(`speech ${r.status}`)
    } catch (e) { if (e.fatal || a > 5) throw e }
    await wait(2000 * (a + 1))
  }
}
async function checks(buf, text) {
  const tried = []
  for (const m of CHECKERS) {
    const heard = await transcribe(buf, 'a.wav', m)
    tried.push({ by: m, heard })
    if (textMatch(text, heard).ok) return { ok: true, by: m, heard, tried }
  }
  return { ok: false, tried }
}
async function wordTimes(buf) {
  const fd = new FormData()
  fd.append('file', new Blob([buf]), 'a.wav'); fd.append('model', 'whisper-1'); fd.append('language', 'en')
  fd.append('response_format', 'verbose_json'); fd.append('timestamp_granularities[]', 'word')
  const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${K()}` }, body: fd })
  if (!r.ok) throw new Error(`timestamps ${r.status}`)
  return (await r.json()).words ?? []
}

if (dry) {
  for (const r of todo) {
    const best = (r.check?.tried ?? []).map((t) => ({ heard: t.heard, ...alignScore(r.text, t.heard) })).sort((a, b) => b.score - a.score)[0]
    console.log(r.status, '|', r.text.slice(0, 60), '|', best ? `${best.score} ${best.same_count ? '' : '(낱말 수 다름)'}` : '-')
  }
  console.log('할 클립', todo.length)
  process.exit(0)
}

const out = []
let usd = 0
const one = async (f) => {
  const short = words(f.text).length <= 2
  const kind = f.kind === 'word' || f.kind === 'pair' ? 'word' : 'text'
  const tries = []
  let win = null // { way, buf, by, heard, score? }
  const attempt = async (way, buf, extra = {}) => {
    const ck = await checks(buf, f.text)
    usd += ((buf.length - 44) / 48000 / 60) * (0.015 + 0.012)
    const scored = ck.tried.map((t) => ({ ...t, ...alignScore(f.text, t.heard) }))
    tries.push({ way, ok: ck.ok, heard: ck.tried.map((t) => t.heard), best_score: Math.max(...scored.map((s) => s.score)), ...extra })
    if (ck.ok) win = { way, buf, by: ck.by, heard: ck.heard }
    else for (const s of scored) if (!win && s.score >= 1 && s.same_count) win = { way: `${way}+align`, buf, by: s.by, heard: s.heard, score: s.score }
    return !!win
  }
  if (f.status === 'error' && await attempt('again', wav(await speak(f.text, STYLE[f.style] ?? STYLE.sentence)))) { /* 됨 */ }
  if (!win) await attempt('careful', wav(await speak(f.text, CAREFUL[kind])))
  if (!win && short) {
    const carrier = `The next word is: ${f.text.replace(/\.$/, '')}. That is the word.`
    const full = await speak(carrier, 'Read this sentence clearly and a little slowly for a young child learning English, with a short pause before and after the target word.')
    const ws = await wordTimes(wav(full))
    const i = ws.findIndex((w) => words(w.word)[0] === 'is'), j = ws.findIndex((w, k) => k > i && words(w.word)[0] === 'that')
    if (i >= 0 && j > i + 1) {
      const s0 = Math.floor((ws[i].end + 0.02) * 24000) * 2, s1 = Math.floor((ws[j].start - 0.03) * 24000) * 2
      await attempt('carrier-cut', wav(Buffer.from(full.subarray(s0, s1))), { cut: [ws[i].end, ws[j].start] })
    } else tries.push({ way: 'carrier-cut', ok: false, note: '자를 자리를 못 찾음' })
  }
  // 길 3: 처음 만든 소리(장부의 받아 적기)도 맞춤 점수로 본다 — 로컬 wav 가 있을 때만
  if (!win && f.check?.tried) {
    const local = path.join(dir, `${f.clip}.wav`)
    const s = f.check.tried.map((t) => ({ ...t, ...alignScore(f.text, t.heard) })).filter((t) => t.score >= 1 && t.same_count).sort((a, b) => b.score - a.score)[0]
    if (s && fs.existsSync(local)) { win = { way: 'first+align', buf: fs.readFileSync(local), by: s.by, heard: s.heard, score: s.score }; tries.push({ way: 'first+align', ok: true, best_score: s.score }) }
  }
  let storage = null
  if (win) {
    const object = `openai/${VOICE}/${f.clip}.wav`
    let error = null
    for (let a = 0; a < 5; a++) { ({ error } = await db.storage.from(BUCKET).upload(object, win.buf, { contentType: 'audio/wav', upsert: false })); if (!error || /exists|Duplicate/i.test(error.message)) break; await wait(2000 * (a + 1)) }
    if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`올리기 실패 ${object}: ${error.message}`)
    storage = `${BUCKET}/${object}`
  }
  const buf = win?.buf
  const row = { ...f, status: win ? 'ok' : 'fail', error: undefined, retry2_r37: win?.way ?? 'all-failed', made: new Date().toISOString().slice(0, 10),
    file_sha256: buf ? sha256(buf) : f.file_sha256 ?? null, bytes: buf?.length ?? null, seconds: buf ? Math.round(((buf.length - 44) / 48000) * 100) / 100 : null, storage,
    check: win ? { by: `${win.way}:${win.by}`, heard: win.heard, ...(win.score ? { align_score: win.score } : {}) } : { tries }, est_usd: 0.003 }
  fs.appendFileSync(ledgerFile, JSON.stringify(row) + '\n')
  out.push({ clip: f.clip, group: f.group, kind: f.kind, text: f.text, way: win?.way ?? null, score: win?.score ?? null, tries })
}
let idx = 0
await Promise.all(Array.from({ length: 6 }, async () => { while (idx < todo.length) { const f = todo[idx++]; try { await one(f) } catch (e) { if (e.fatal) throw e; out.push({ clip: f.clip, text: f.text, way: null, error: String(e.message) }) } } }))
const ways = out.reduce((a, o) => ((a[o.way ?? 'all-failed'] = (a[o.way ?? 'all-failed'] ?? 0) + 1), a), {})
fs.writeFileSync(path.join(path.dirname(ledgerFile), 'retry2-r37.json'), JSON.stringify({ made: new Date().toISOString(), n: out.length, ok: out.filter((o) => o.way).length, ways, usd_est: Math.round(usd * 1000) / 1000, items: out }, null, 1) + '\n')
console.log(JSON.stringify({ n: out.length, ok: out.filter((o) => o.way).length, ways, usd_est: Math.round(usd * 1000) / 1000 }, null, 1))
