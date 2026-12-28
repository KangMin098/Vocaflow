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
const ROLE_KO = Object.fromEntries(Object.entries(j.roles).map(([k, v]) => [k, v.who]))
const data = { roles: ROLE_KO, items, books, judge }
const tpl = fs.readFileSync(path.join(HERE, 'cast-listen-page.tpl.html'), 'utf8')
fs.writeFileSync(path.join(outdir, 'index.html'), tpl.replace('__DATA__', JSON.stringify(data).replace(/</g, '\\u003c')))
console.log(JSON.stringify({ items: items.length, books: books.length, files: fs.readdirSync(A).length, mb: Math.round(fs.readdirSync(A).reduce((s, f) => s + fs.statSync(path.join(A, f)).size, 0) / 1e5) / 10 }))
