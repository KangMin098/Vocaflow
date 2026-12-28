// scripts/play/sound/cast/cast-scope.mjs
// 37차 21:20 조율 ①② — 배역으로 다시 만들 줄 목록(읽기만 · DB 읽기).
//   teacher: r37 지도 c3~c6 · g12 의 책 밖 줄(낱말 · 짝 · 문장 · 물음 · 안내 · 노래) + 게시판 §97 영어 한마디(경로 → 글).
//   tier1(coral): 섬 1~3 이야기 전부 = library_books source_id own-island1-* · own-unitfit-* · own-unitfit2-* · own-unitfit3-* 의 낭독 문장
//     (꾸러미 narration_v2 문장이 있으면 그 id · 없으면 이야기 파일 쪽 글을 문장으로 나눠 p01s1 꼴) + c3 지도의 책 낭독 + 만나는 장면 첫 말 hello-g1.
//   줄: { key, text, kind, role, island, book?, page?, stress? } — key 는 지도 키(앱 덮어쓰기 색인이 받는 꼴).
// 실행(apps/web): node --env-file=<env> --tls-max-v1.2 ../../scripts/play/sound/cast/cast-scope.mjs <out.json>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const R37 = path.resolve(HERE, '../r37')
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const db = req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const [out] = process.argv.slice(2)
const inv = JSON.parse(fs.readFileSync(path.join(R37, 'inventory.json'), 'utf8'))
const kindOf = new Map(inv.clips.map((c) => [c.clip, c.kind]))
const ISL = { c3: 3, c4: 4, c5: 5, c6: 6, g12: 1 }
const rows = []

// ① teacher — 책 낭독(narr/…) 밖 줄
for (const g of ['g12', 'c3', 'c4', 'c5', 'c6']) {
  const m = JSON.parse(fs.readFileSync(path.join(R37, 'map', `map-${g}.json`), 'utf8'))
  for (const e of m.entries) {
    if (/^narr\//.test(e.key)) continue
    const kind = kindOf.get(e.clip) ?? 'sentence'
    if (kind === 'narration') continue
    rows.push({ key: e.key, app_paths: e.app_paths, text: e.text, kind: kind === 'pair' ? 'word' : kind, role: 'teacher', island: ISL[g], group: g })
  }
}
// §97 영어 한마디 — 경로 → 글(구현 voice-openai-guide.json 의 swap 이 받는다)
const board = fs.readFileSync('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_CROSS_SESSION_BOARD.md', 'utf8')
const s97 = board.slice(board.indexOf('## 97. 콘텐츠 ← 구현 59차'), board.indexOf('## 98. 콘텐츠 ← 구현 59차'))
for (const m of s97.matchAll(/^\| `(\/kids\/media\/[^`]+)` \| [^|]+ \| ([^|]+?) \|/gm)) {
  const island = /phonics/.test(m[1]) ? 3 : /word-island|sentence-island/.test(m[1]) ? 4 : /story-island/.test(m[1]) ? 6 : 1
  rows.push({ key: `guide-en${m[1]}`, app_paths: [m[1]], text: m[2].trim(), kind: 'guide', role: 'teacher', island, group: 'guide97' })
}

// ② tier1 — 섬 1~3 이야기
const splitS = (t) => (t.match(/[^.!?]+[.!?]+["”’']?|[^.!?]+$/g) ?? [t]).map((s) => s.trim()).filter(Boolean)
// 섬 3 이야기 파일 — r13 판(고친 것)이 먼저, 없으면 첫 판
const load = (n) => { const j = JSON.parse(fs.readFileSync(path.resolve(HERE, '../../own-stories', n), 'utf8')); return Array.isArray(j) ? j : j.stories ?? j.items ?? Object.values(j) }
const stories3 = [...load('unit-fit3-passed-r13-20261224.json'), ...load('unit-fit3-passed-20261224.json')]
const books = []
for (const pre of ['own-island1-', 'own-unitfit-', 'own-unitfit2-', 'own-unitfit3-']) {
  const { data } = await db.from('library_books').select('id,source_id,title').like('source_id', `${pre}%`)
  books.push(...data.map((b) => ({ ...b, island: pre === 'own-unitfit3-' ? 3 : pre === 'own-unitfit2-' ? 2 : 1 })))
}
const missing = []
for (const b of books) {
  const { data: row } = await db.from('play_book_bundles').select('elements').eq('book_id', b.id).is('edition_id', null).order('revision', { ascending: false }).limit(1).maybeSingle()
  const e = row?.elements ?? {}
  const stress = (e.words ?? []).map((w) => (typeof w === 'string' ? w : w.word)).filter(Boolean)
  let sents = (e.narration_v2?.sentences ?? []).map((s) => ({ id: s.id, page: s.page, text: s.text }))
  let from = 'bundle'
  if (!sents.length) {
    const unit = b.source_id.replace(/^own-unitfit3-/, '')
    const st = stories3.find((x) => x.unit === unit)
    if (st) { from = 'story-file'; for (const p of st.pages) splitS(p.text).forEach((text, i) => sents.push({ id: `p${String(p.n).padStart(2, '0')}s${i + 1}`, page: p.n, text, note: (p.picture?.words ?? []).join(' ') })) }
  }
  if (!sents.length) { missing.push(`${b.source_id} ${b.title}`); continue }
  for (const s of sents) rows.push({ key: `narr/${b.id}/${s.id}-clear`, text: s.text, kind: 'narration', role: 'tier1', island: b.island, book: b.id, book_source: b.source_id, page: s.page, note: s.note ?? '', stress: stress.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(s.text)).slice(0, 2), from, group: 'story13' })
}
// c3 지도의 책 낭독(섬 3 코스 책)
const c3 = JSON.parse(fs.readFileSync(path.join(R37, 'map', 'map-c3.json'), 'utf8'))
for (const e of c3.entries) if (/^narr\//.test(e.key) && !rows.some((r) => r.key === e.key)) rows.push({ key: e.key, app_paths: e.app_paths, text: e.text, kind: 'narration', role: 'tier1', island: 3, book: e.key.split('/')[1], group: 'c3narr' })
// 만나는 장면 첫 말(§102) — 첫 무리
rows.push({ key: 'cast/hello-g1', app_paths: ['/kids/media/cast/hello-g1.wav'], text: 'Come and play!', kind: 'sentence', role: 'tier1', island: 1, group: 'hello' })

const by = {}
for (const r of rows) by[`${r.role}:${r.group}`] = (by[`${r.role}:${r.group}`] ?? 0) + 1
const distinct = { teacher: new Set(rows.filter((r) => r.role === 'teacher').map((r) => `${r.kind}|${r.island}|${r.text}`)).size, tier1: new Set(rows.filter((r) => r.role === 'tier1').map((r) => r.text)).size }
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-28 37차 21:20 ①②', by, distinct, books: books.length, missing, rows }, null, 1) + '\n')
console.log(JSON.stringify({ rows: rows.length, by, distinct, books: books.length, missing }, null, 1))
