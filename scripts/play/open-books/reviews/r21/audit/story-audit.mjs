// 21차 1) 개발 열린 읽어 줄 책 전부의 모든 문장 클립(clear)을 러너와 다른 모델(pro)로 받아 적어 글과 대조. 쓰기 0(파일만).
// 사용: node --env-file=<env> --tls-max-v1.2 full-audit.mjs <out.json>
import fs from 'node:fs'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
const { sameSpeech } = await import('file:///D:/workspace/Vocaflow-main-serving/scripts/kids/voice/gemini-tts.mjs')
const { createClient } = createRequire('D:/workspace/Vocaflow-main-serving/apps/web/package.json')('@supabase/supabase-js')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 아님')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const API = 'https://generativelanguage.googleapis.com/v1beta'
const key = process.env.GEMINI_API_KEY
const MODEL = process.env.AUDIT_MODEL || 'gemini-pro-latest'
const outFile = process.argv[2]
const rows = []
for (let from = 0; ; from += 200) {
  const { data, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements,elements_sha256,book:library_books(title)').is('edition_id', null).order('revision', { ascending: false }).range(from, from + 199)
  if (error) throw error
  rows.push(...data)
  if (data.length < 200) break
}
const latest = new Map()
for (const r of rows) if (!latest.has(r.book_id)) latest.set(r.book_id, r)
const open = [...latest.values()].filter((r) => r.elements?.release === 'dev' && r.elements?.narration_v2?.sentences?.some((s) => s.story?.url))
console.log('개발 열린 책 중 낭독 문장 있음(읽어 줄 책 + 낭독 있는 그 밖)', open.length)
const prompt = (k) => `You will hear ${k} separate English audio clips, attached in order as clip 1 to clip ${k}. Transcribe ALL speech in each clip verbatim. Output exactly ${k} lines, one per clip, in the form "<number>: <transcript>". No other text.`
const ONE = 'Transcribe all speech in this English audio clip verbatim. Output only the transcript, nothing else.'
async function gen(parts) {
  for (let t = 0; t < 6; t++) { await new Promise((r) => setTimeout(r, 3000))
    const res = await fetch(`${API}/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0 } }) })
    if (res.status === 200) { const j = await res.json(); return (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim() }
    if (res.status !== 429 && res.status < 500) throw new Error(`받아 적기 HTTP ${res.status}`)
    await new Promise((r) => setTimeout(r, 30000 * (t + 1)))
  }
  throw new Error('받아 적기 거듭 실패')
}
const parse = (text, k) => { const out = new Array(k).fill(null); for (const line of String(text).split(/\r?\n/)) { const m = line.match(/^\s*(?:clip\s*)?(\d+)\s*[:.)-]\s*(.*)$/i); if (m && +m[1] >= 1 && +m[1] <= k && out[m[1] - 1] === null) out[m[1] - 1] = m[2].trim() } return out.every((x) => x !== null) ? out : null }
const prior = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : { books: [] }
const doneBooks = new Map(prior.books.map((b) => [b.book_id + '@' + b.elements_sha256, b]))
const out = { model: MODEL, at: new Date().toISOString(), books: [] }
for (const r of open) {
  const k = r.book_id + '@' + r.elements_sha256
  if (doneBooks.has(k)) { out.books.push(doneBooks.get(k)); continue }
  const sents = [...r.elements.narration_v2.sentences].sort((a, b) => a.page - b.page || a.id.localeCompare(b.id, 'en', { numeric: true }))
  const book = { model: MODEL, book_id: r.book_id, bundle_id: r.id, elements_sha256: r.elements_sha256, title: r.book?.title ?? r.book_id.slice(0, 8), names: r.elements.premeet?.names ?? [], sentences: [] }
  const items = []
  for (const x of sents) {
    const s = { id: x.id, page: x.page, text: x.text }
    if (!x.story?.url) { s.result = 'no_clip'; book.sentences.push(s); continue }
    const res = await fetch(x.story.url)
    const buf = Buffer.from(await res.arrayBuffer())
    s.http = res.status
    s.sha_ok = crypto.createHash('sha256').update(buf).digest('hex') === x.story.sha256
    book.sentences.push(s)
    if (res.status === 200) items.push({ s, buf })
    else s.result = 'download_fail'
  }
  for (let at = 0; at < items.length; at += 10) {
    const part = items.slice(at, at + 10)
    let lines = parse(await gen([...part.map((p) => ({ inlineData: { mimeType: 'audio/wav', data: p.buf.toString('base64') } })), { text: prompt(part.length) }]), part.length)
    if (!lines) { lines = []; for (const p of part) lines.push(await gen([{ inlineData: { mimeType: 'audio/wav', data: p.buf.toString('base64') } }, { text: ONE }])) }
    part.forEach((p, i) => { p.s.heard = lines[i] })
  }
  // 묶음 받아 적기에서 어긋난 것은 하나씩 다시 들어 확인(묶음 번호 밀림 오탐 줄이기)
  for (const p of items) {
    const ok = sameSpeech(p.s.text, p.s.heard ?? '', 'en', { names: new Set(book.names.map((n) => n.toLowerCase())) })
    if (!ok) { p.s.heard_batch = p.s.heard; p.s.heard = await gen([{ inlineData: { mimeType: 'audio/wav', data: p.buf.toString('base64') } }, { text: ONE }]) }
    p.s.match = sameSpeech(p.s.text, p.s.heard ?? '', 'en', { names: new Set(book.names.map((n) => n.toLowerCase())) })
    p.s.result = !p.s.sha_ok ? 'sha_mismatch' : p.s.match ? 'ok' : 'mismatch'
  }
  book.ok = book.sentences.filter((s) => s.result === 'ok').length
  out.books.push(book)
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1))
  const bad = book.sentences.filter((s) => s.result !== 'ok')
  console.log(`${book.title}: ${book.ok}/${book.sentences.length}${bad.length ? ' · ' + bad.map((s) => `${s.id} ${s.result} 「${s.text}」→「${s.heard ?? ''}」`).join(' ; ') : ''}`)
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1))
const all = out.books.flatMap((b) => b.sentences)
console.log(JSON.stringify({ model: MODEL, books: out.books.length, sentences: all.length, ok: all.filter((s) => s.result === 'ok').length, sha_ok: all.filter((s) => s.sha_ok).length, mismatch: all.filter((s) => s.result === 'mismatch').length, other: all.filter((s) => !['ok', 'mismatch'].includes(s.result)).length }))
