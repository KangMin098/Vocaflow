// scripts/play/sound/cast/cast-listen-page.mjs
// 37차 20:00 ⑤ 「Play 목소리 견주기」 한 쪽 — samples.json 의 배역 견본과 같은 줄의 Gemini 소리를 나란히.
//   Artifact 쪽은 다른 주소의 소리를 못 부르므로(CSP) 소리를 mp3(64k 모노)로 바꿔 쪽과 함께 올린다(<outdir>/a/*.mp3).
//   판정(괜찮음 · 다시 · 한마디)은 쪽의 db 칸 verdicts/<줄 id> 에 남는다 — Claude 가 ArtifactData 로 읽어 목록 파일로 옮긴다.
// 실행: node --tls-max-v1.2 scripts/play/sound/cast/cast-listen-page.mjs <outdir>
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { joinBook, PACE } from './cast.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const [outdir] = process.argv.slice(2)
const A = path.join(outdir, 'a'), RAW = path.join(outdir, 'raw')
fs.mkdirSync(A, { recursive: true }); fs.mkdirSync(RAW, { recursive: true })
const j = JSON.parse(fs.readFileSync(path.join(HERE, 'samples.json'), 'utf8'))
const judge = fs.existsSync(path.join(HERE, 'judge.json')) ? JSON.parse(fs.readFileSync(path.join(HERE, 'judge.json'), 'utf8')).rows : []
const h = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16)

async function raw(u) {
  const f = path.join(RAW, `${h(u)}.wav`)
  if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetch(u)).arrayBuffer()))
  return f
}
function mp3(src, name) {
  const f = path.join(A, `${name}.mp3`)
  if (!fs.existsSync(f)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '24000', '-b:a', '64k', f])
  return `a/${name}.mp3`
}
async function clip(u) { return u ? mp3(await raw(u), h(u)) : null }

const items = []
for (const l of j.lines) items.push({ id: h(`${l.role}|${l.text}`), group: l.group, role: l.role, voice: l.voice, text: l.text, ok: l.ok, openai: await clip(l.url), gemini: await clip(l.gemini) })
const books = []
for (const b of j.books) {
  const openai = mp3(await raw(b.whole), `book-${b.book_id.slice(0, 8)}-openai`)
  let gemini = null
  const gs = b.sentences.map((s) => s.gemini)
  if (gs.every(Boolean)) {
    const files = []
    for (const g of gs) { const r = await raw(g); const n = r.replace(/\.wav$/, '-24k.wav'); if (!fs.existsSync(n)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', r, '-ac', '1', '-ar', '24000', '-c:a', 'pcm_s16le', n]); files.push(n) }
    const breaks = new Set(b.sentences.map((s, i) => (i < b.sentences.length - 1 && b.sentences[i + 1].page !== s.page ? i : -1)).filter((i) => i >= 0))
    const whole = path.join(RAW, `book-${b.book_id.slice(0, 8)}-gemini.wav`)
    joinBook(files, whole, breaks, PACE.slow)
    gemini = mp3(whole, `book-${b.book_id.slice(0, 8)}-gemini`)
  }
  books.push({ id: `book-${b.book_id.slice(0, 8)}`, title: b.title, role: b.role, voice: b.voice, island: b.island, n: b.sentences.length, openai, gemini, fails: b.sentences.filter((s) => !s.ok).map((s) => s.text) })
}
// 21:20 ④ 대안 견본(alt.json) — Bix 다섯 줄 × 네 목소리 · 섬 4 이야기 × 넷 · 열린 바다 넷 안 한 권 × 넷. 목소리마다 따로 판정.
const alt = fs.existsSync(path.join(HERE, 'alt.json')) ? JSON.parse(fs.readFileSync(path.join(HERE, 'alt.json'), 'utf8')) : null
if (alt) {
  for (const l of alt.bix_lines) for (const [v, x] of Object.entries(l.voices)) items.push({ id: h(`bix-alt|${v}|${l.text}`), group: 'alt', role: 'bix-alt', voice: v, text: l.text, ok: x.ok, openai: await clip(x.url), gemini: await clip(l.gemini) })
  for (const v of alt.bix_book.voices) books.push({ id: `bix4-${v.voice}`, title: `${alt.bix_book.title} — Bix 후보 ${v.voice}`, role: 'bix-alt', voice: v.voice, island: 4, n: v.n, openai: mp3(await raw(v.whole), `bix4-${v.voice}`), gemini: null, fails: v.fails })
  let seaGem = null
  if (alt.sea4_book.gemini.every(Boolean)) {
    const files = []
    for (const g of alt.sea4_book.gemini) { const r = await raw(g); const n = r.replace(/.wav$/, '-24k.wav'); if (!fs.existsSync(n)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', r, '-ac', '1', '-ar', '24000', '-c:a', 'pcm_s16le', n]); files.push(n) }
    const pg = alt.sea4_book.pages
    const whole = path.join(RAW, 'sea4-gemini.wav')
    joinBook(files, whole, new Set(pg.map((p, i) => (i < pg.length - 1 && pg[i + 1] !== p ? i : -1)).filter((i) => i >= 0)), PACE.natural)
    seaGem = mp3(whole, 'sea4-gemini')
  }
  for (const v of alt.sea4_book.voices) books.push({ id: `sea4-${v.voice}`, title: `${alt.sea4_book.title} — 열린 바다 넷 안 ${v.voice}`, role: 'sea4', voice: v.voice, island: null, n: v.n, openai: mp3(await raw(v.whole), `sea4-${v.voice}`), gemini: seaGem, fails: v.fails })
}
const ROLE_KO = Object.fromEntries(Object.entries(j.roles).map(([k, v]) => [k, v.who]))
ROLE_KO['bix-alt'] = 'Bix 이야기꾼 대안 — ash(지금) · sage · ballad · marin(이야기 말투). 목소리마다 판정'
ROLE_KO.sea4 = '열린 바다 여섯 → 넷 안(sage · verse · shimmer · cedar) — 같은 책'
const data = { roles: ROLE_KO, items, books, judge }
const tpl = fs.readFileSync(path.join(HERE, 'cast-listen-page.tpl.html'), 'utf8')
fs.writeFileSync(path.join(outdir, 'index.html'), tpl.replace('__DATA__', JSON.stringify(data).replace(/</g, '\\u003c')))
console.log(JSON.stringify({ items: items.length, books: books.length, files: fs.readdirSync(A).length, mb: Math.round(fs.readdirSync(A).reduce((s, f) => s + fs.statSync(path.join(A, f)).size, 0) / 1e5) / 10 }))
