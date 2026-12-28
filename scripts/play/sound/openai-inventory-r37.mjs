// scripts/play/sound/openai-inventory-r37.mjs
// 37차 ③ (12-28 10:50 조율) — OpenAI 로 다시 만들 글 목록. 같은 글(말투 종류 + 글)은 한 클립 · 급한 차례로 묶음.
//   차례: c3 → c4 → c5 → c6(섬 3~6 코스 · r29 JSONL) → n4 → n5 → n6(섬 4~6 낭독 · r32 JSONL) → g12(지금 앱의 Gemini·SAPI 음원 바꾸기 · r35 장부) → nb(새 책 · r34 JSONL)
//   빼는 것: 한국어 · 글 없는 줄 · 낱소리(letters 폴더 · 글자 하나) · 쪽 이음 파일(문장 클립을 다시 이으면 됨) · 비켜 둔(aside) 클립.
// 읽기만: DB 는 섬 4~6 낭독 책의 섬(play_book_bundles.elements.level)만 조회. 쓰기 없음.
// 실행(apps/web 에서): node --env-file=<env> ../../scripts/play/sound/openai-inventory-r37.mjs <out.json>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const MAIN = 'D:/workspace/projects/vocaflow/main'
const req = createRequire(path.join(ROOT, 'apps/web/package.json'))
const { createClient } = req('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const out = process.argv[2]
if (!out) throw new Error('사용: openai-inventory-r37.mjs <out.json>')
const sha = (s) => createHash('sha256').update(s).digest('hex')
const readJsonl = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const textOf = (j) => j.request.contents[0].parts[0].text

const ISLAND = { 'phonics-island': 3, 'word-island': 4, 'sentence-island': 5, 'story-island': 6 }
const todo = JSON.parse(fs.readFileSync(path.join(MAIN, 'docs/vocaflow-2.0/PLAY_AUDIO_TODO_ISLAND3-6.json'), 'utf8'))
const todoIsland = new Map(todo.items.map((i) => [i.text, ISLAND[i.first?.island]]))

const isPair = (t) => /^[A-Za-z' -]+\. [A-Za-z' -]+\.$/.test(t.trim())
function kindFor(key, text) {
  if (key.startsWith('narr/')) return 'narration'
  if (isPair(text)) return 'pair'
  if (/-(words|check)-/.test(key) || key.startsWith('word/')) return text.trim().split(/\s+/).length === 1 ? 'word' : 'sentence'
  return /\?\s*$/.test(text) ? 'question' : 'sentence'
}
const rows = []
const skipped = { korean: 0, no_text: 0, letter_sound: 0, aside_or_page: 0 }
// 1) 코스(r29) · 2) 섬 4~6 낭독(r32) — 낭독 줄(narr/<책>)의 섬은 DB 꾸러미 level 로
const A = path.join(ROOT, 'scripts/play/open-books/reviews')
const raw = []
for (let n = 1; n <= 9; n++) for (const j of readJsonl(path.join(A, `r29/jsonl-ready/part-0${n}.jsonl`))) raw.push({ j, from: `r29/part-0${n}`, course: true })
for (let n = 1; n <= 7; n++) for (const j of readJsonl(path.join(A, `r32/jsonl-ready/narr-0${n}.jsonl`))) raw.push({ j, from: `r32/narr-0${n}`, course: false })
const bookIds = [...new Set(raw.filter(({ j }) => j.key.startsWith('narr/')).map(({ j }) => j.key.split('/')[1]))]
const { data: bundles, error } = await db.from('play_book_bundles').select('book_id,elements->level').in('book_id', bookIds)
if (error) throw new Error(error.message)
const level = new Map(bundles.map((b) => [b.book_id, Number(b.level)]))
for (const { j, from, course } of raw) {
  const text = textOf(j)
  if (j.key.startsWith('narr/')) {
    const lv = level.get(j.key.split('/')[1])
    // 코스 JSONL 의 낭독은 섬 3~6 코스가 쓰는 책(섬 1·2 책이 섬 3 코스에 나오면 c3) · r32 낭독은 섬 4~6 만
    if (course ? !(lv >= 1 && lv <= 6) : ![4, 5, 6].includes(lv)) throw new Error(`낭독 책 섬이 맞지 않음: ${j.key} (${lv})`)
    rows.push({ key: j.key, text, kind: 'narration', group: course ? `c${Math.max(3, lv)}` : `n${lv}`, from, book_level: lv })
    continue
  }
  const pre = Object.keys(ISLAND).find((p) => j.key.startsWith(p))
  const island = pre ? ISLAND[pre] : todoIsland.get(text)
  if (!island) throw new Error(`섬을 모름: ${j.key}`)
  rows.push({ key: j.key, text, kind: kindFor(j.key, text), group: `c${island}`, from })
}
// 3) 지금 앱의 Gemini·SAPI 음원(r35 장부) — 섬 1·2 가 주로 쓰는 것
const ledger = JSON.parse(fs.readFileSync(path.join(HERE, 'r35/audio-ledger-rows.json'), 'utf8')).rows
const KIND = { word: 'word', sentence: 'sentence', narration: 'narration', guide: 'guide', chant: 'chant' }
for (const r of ledger) {
  const live = (r.engine === 'gemini' && r.status === 'live') || r.engine === 'sapi'
  if (!live) { skipped.aside_or_page++; continue }
  if (r.lang && r.lang !== 'en') { skipped.korean++; continue }
  const text = String(r.text ?? '').trim()
  if (!text) { skipped.no_text++; continue }
  const where = String(r.out ?? r.path ?? '')
  if (/\/letters\//.test(where) || /^[A-Za-z]$/.test(text) || /^\/.+\/$/.test(text)) { skipped.letter_sound++; continue }
  if (/[가-힣]/.test(text)) { skipped.korean++; continue }
  rows.push({ key: r.id ?? where, text, kind: KIND[r.kind] ?? 'sentence', group: 'g12', from: `r35/${r.engine}`, replaces: { engine: r.engine, model: r.model ?? null, voice: r.voice ?? null, out: where, sha256: r.sha256 ?? null } })
}
// 4) 새 책(r34)
for (let n = 1; n <= 8; n++) for (const j of readJsonl(path.join(ROOT, `scripts/play/own-books/r34/jsonl-ready/own-0${n}.jsonl`))) rows.push({ key: j.key, text: textOf(j), kind: 'narration', group: 'nb', from: `r34/own-0${n}` })

// 지금 앱 음원(g12) 가운데 섬 3~6 코스 할 일과 같은 글은 그 섬 코스 묶음으로(이미 Gemini 로 통과해 JSONL 에서 빠졌던 줄 — 섬마다 「다 됨」을 말하려면 함께 만든다)
const todoEn = new Map(todo.items.filter((i) => i.lang === 'en').map((i) => [i.text, ISLAND[i.first?.island]]))
let moved = 0
for (const r of rows) if (r.group === 'g12' && todoEn.get(r.text)) { r.group = `c${todoEn.get(r.text)}`; r.moved_from = 'g12'; moved++ }
skipped.moved_g12_to_course = moved
// 같은 글은 한 클립 — 먼저 나온(더 급한) 묶음이 만든다
const ORDER = ['c3', 'c4', 'c5', 'c6', 'n4', 'n5', 'n6', 'g12', 'nb']
rows.sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group))
const clips = new Map()
for (const r of rows) {
  const id = sha(`${r.kind}\n${r.text}`).slice(0, 20)
  r.clip = id
  if (!clips.has(id)) clips.set(id, { clip: id, kind: r.kind, text: r.text, text_sha256: sha(r.text), group: r.group, keys: 0 })
  clips.get(id).keys++
}
const byGroup = {}
for (const g of ORDER) {
  const cs = [...clips.values()].filter((c) => c.group === g)
  byGroup[g] = { rows: rows.filter((r) => r.group === g).length, clips: cs.length, chars: cs.reduce((a, c) => a + c.text.length, 0), by_kind: cs.reduce((a, c) => ((a[c.kind] = (a[c.kind] ?? 0) + 1), a), {}) }
}
const summary = { made: '2026-12-28 37차 ③ · 콘텐츠 세션 · 읽기만', rows: rows.length, clips: clips.size, chars: [...clips.values()].reduce((a, c) => a + c.text.length, 0), skipped, by_group: byGroup }
fs.writeFileSync(out, JSON.stringify({ ...summary, order: ORDER, clips: [...clips.values()], rows }, null, 1) + '\n')
console.log(JSON.stringify(summary, null, 1))
