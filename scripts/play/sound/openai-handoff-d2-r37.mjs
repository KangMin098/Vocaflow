// scripts/play/sound/openai-handoff-d2-r37.mjs
// 37차 18:15 조율 ① — D2 의 작업 자리는 망이 Storage 주소를 막는다. 이야기 영상(films.json 들)의 낭독 문장과
//   뜻 장면(registry.json kind 'meaning')의 낱말 소리만 cedar 클립으로 추려, 저장소 밖 로컬 폴더에 받아 둔다.
//   읽기: 장부(ok 클립) · films.json · registry.json. 쓰기: <out 폴더>의 wav 와 list.json 만(저장소·Storage·DB 쓰기 없음).
//   글 맞춤: 소문자 · 끝 문장부호 뺀 글로 견준다. 낭독은 narration → sentence → question 차례, 낱말은 word 차례.
// 실행: node scripts/play/sound/openai-handoff-d2-r37.mjs <ledger.jsonl> <registry.json> <out 폴더> <films.json>...
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

const [ledgerFile, registryFile, outDir, ...filmFiles] = process.argv.slice(2)
if (!filmFiles.length) throw new Error('사용: <ledger> <registry.json> <out> <films.json>...')
const PUB = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/'
const key = (s) => String(s).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
const rows = fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const last = new Map()
for (const r of rows) last.set(r.clip, r)
const ok = [...last.values()].filter((r) => r.status === 'ok' && r.storage)
const byText = new Map()
for (const r of ok) {
  const k = key(r.text)
  if (!byText.has(k)) byText.set(k, [])
  byText.get(k).push(r)
}
const pick = (text, kinds) => {
  const c = byText.get(key(text)) ?? []
  for (const k of kinds) { const hit = c.find((r) => r.kind === k); if (hit) return hit }
  return c[0] ?? null
}
const want = new Map() // clip → row
const films = [], words = [], missing = []
for (const f of filmFiles) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'))
  for (const [id, film] of Object.entries(j)) {
    for (const s of film.sentences ?? []) {
      const r = pick(s.text, ['narration', 'sentence', 'question', 'guide'])
      if (!r) { missing.push({ for: 'film', film: id, n: s.n, text: s.text }); continue }
      want.set(r.clip, r)
      films.push({ film: id, from: path.basename(path.dirname(f)), n: s.n, text: s.text, file: `${r.clip}.wav`, old_url: s.url ?? null })
    }
  }
}
const reg = JSON.parse(fs.readFileSync(registryFile, 'utf8'))
for (const e of reg.entries.filter((x) => x.kind === 'meaning')) {
  const r = pick(e.word, ['word', 'pair', 'sentence'])
  if (!r) { missing.push({ for: 'meaning', word: e.word, island: e.island }); continue }
  want.set(r.clip, r)
  words.push({ word: e.word, island: e.island, scene: e.scene, file: `${r.clip}.wav` })
}
fs.mkdirSync(outDir, { recursive: true })
let bytes = 0, got = 0
for (const r of want.values()) {
  const file = path.join(outDir, `${r.clip}.wav`)
  if (!fs.existsSync(file)) {
    let buf = null
    for (let a = 0; a < 5 && !buf; a++) {
      try { const res = await fetch(PUB + r.storage); if (res.ok) buf = Buffer.from(await res.arrayBuffer()) } catch { /* 다시 */ }
      if (!buf) await new Promise((s) => setTimeout(s, 1500 * (a + 1)))
    }
    if (!buf) throw new Error(`받기 실패 ${r.storage}`)
    if (createHash('sha256').update(buf).digest('hex') !== r.file_sha256) throw new Error(`sha 다름 ${r.clip}`)
    fs.writeFileSync(file, buf); got++
  }
  bytes += fs.statSync(file).size
}
const list = { made: '2026-12-28 37차 18:15 ①', voice: 'cedar', model: 'gpt-4o-mini-tts', note: '저장소 밖 · 다 쓰면 지울 후보(APPROVAL_QUEUE)', files: want.size, bytes, films, meaning_words: words, missing,
  clips: [...want.values()].map((r) => ({ file: `${r.clip}.wav`, text: r.text, kind: r.kind, sha256: r.file_sha256, seconds: r.seconds, storage: r.storage })) }
fs.writeFileSync(path.join(outDir, 'list.json'), JSON.stringify(list, null, 1) + '\n')
console.log(JSON.stringify({ files: want.size, downloaded: got, bytes, film_lines: films.length, meaning_words: words.length, missing: missing.length, missing_sample: missing.slice(0, 12) }, null, 1))
