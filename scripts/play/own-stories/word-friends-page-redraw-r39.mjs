// scripts/play/own-stories/word-friends-page-redraw-r39.mjs
// 39차 ③ 쪽 그림 다시 그리기 요청 — 이야기 208권 가운데 Pip · Bix · Ren 과 친구가 나오는 쪽을,
// 새 생김새(Codex 그림)의 참조 이름을 붙여 낸다. 섬 1 부터. D1 · D3 이 이 목록으로 그린다.
// 쪽 고르기: 주인공이 친구인 책 → 본문에 I · me · my · we · us · our 또는 그 이름이 있는 쪽(「나오는 쪽」),
//           나머지 쪽은 「배경 쪽 — 친구가 그려져 있을 때만 바꿈」. 카메오 쪽(PLAY_WORD_FRIENDS_BOOKS cameos)은 따로 더한다.
// 본문: own-stories/*passed*.json · gap-r37, 넷은 DB play_book_bundles.page_words. 읽기만 한다(재실행 안전).
// 실행: node --env-file=<main>/apps/web/.env.local --tls-max-v1.2 <this>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve('apps/web/package.json'))
const { createClient } = require('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const D = 'scripts/play/own-stories/'
const books = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_BOOKS.json', 'utf8'))
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const F = Object.fromEntries(roster.friends.map((f) => [f.name, f]))
const ids = new Map()
for (const f of fs.readdirSync(D).filter((f) => /passed.*\.json$|gap-r37\.json$/.test(f))) for (const s of JSON.parse(fs.readFileSync(D + f, 'utf8')).stories ?? []) ids.set(s.id, s)
const pagesOf = async (b) => {
  const k = b.source_id.replace(/^own-(island1-)?/, '')
  const s = [k, k.replace(/^unitfit(\d?)-/, 'unit-fit$1-'), k.replace(/^unitfit\d?-/, '')].map((c) => ids.get(c)).find(Boolean)
  if (s) return { from: 'file', pages: s.pages.map((p) => ({ n: p.n, text: p.text })) }
  const { data, error } = await db.from('play_book_bundles').select('elements').eq('book_id', b.book_id).order('revision', { ascending: false }).limit(1).single()
  if (error) throw error
  return { from: 'db', pages: (data.elements.page_words ?? []).map((p, i) => ({ n: p.page ?? i + 1, text: p.text })) }
}
const ref = (f) => ({ first: `${path.basename(f.art.file)} 윗줄 ${f.art.position}째`, grown: `${path.basename(f.art.file)} 아랫줄 ${f.art.position}째`, file: f.art.file })
const ME = /\b(I|me|my|we|us|our|I'm|I am)\b/
const rows = []; const sum = { books: 0, pages_with_friend: 0, background_pages: 0, cameo_pages: 0, by_island: {}, from_db: 0 }
const sorted = [...books.stories].sort((a, b) => a.island - b.island || a.source_id.localeCompare(b.source_id))
for (const b of sorted) {
  const hero = F[b.protagonist]
  const cam = books.cameos.filter((c) => c.book_id === b.book_id)
  if (!hero && !cam.length) continue
  const { from, pages } = await pagesOf(b)
  if (from === 'db') sum.from_db++
  sum.books++
  for (const p of pages) {
    const who = []
    if (hero) who.push({ name: hero.name, sure: ME.test(p.text) || p.text.includes(hero.name) ? 'in_text' : 'background' })
    for (const c of cam.filter((c) => c.page === p.n)) who.push({ name: c.friend, sure: 'cameo', add: c.picture_request_add })
    if (!who.length) continue
    const main = who.find((w) => w.sure !== 'background')
    if (main) sum.pages_with_friend++; else sum.background_pages++
    if (who.some((w) => w.sure === 'cameo')) sum.cameo_pages++
    sum.by_island[b.island] = (sum.by_island[b.island] ?? 0) + (main ? 1 : 0)
    rows.push({
      island: b.island, title: b.title, book_id: b.book_id, source_id: b.source_id, page: p.n, text: p.text,
      redraw: main ? 'yes' : 'only_if_friend_drawn',
      friends: who.map((w) => ({ name: w.name, why: w.sure, ref: ref(F[w.name]), looks: F[w.name].looks, add: w.add?.replace(/\(([^)]*)\)/, `(new look — see ${ref(F[w.name]).first})`) ?? null })),
      request: who.map((w) => `${w.name}: redraw with the new look from ${ref(F[w.name]).first} (first form). ${w.sure === 'cameo' ? 'Small cameo, not the main subject.' : ''}`.trim()).join(' '),
    })
  }
}
const out = {
  schema: 'vocaflow/play-word-friends-page-redraw@1', made: '2026-12-29 39차', for: 'D1 · D3 쪽 그림 — 섬 1 부터 차례로',
  rules: ['참조 그림은 첫 모습(윗줄). 자란 모습은 앱에서 친구가 자란 뒤에만 쓰니 책 그림에는 쓰지 않는다.', 'redraw=yes 는 본문이 친구 말(I · my …)이거나 이름이 나오는 쪽 · only_if_friend_drawn 은 지금 그림에 친구가 있을 때만 바꾼다.', '섬 맞춤 다시 그림 다섯(Dov · Fen · Mub · Nok · Zig)은 그 다시 그림이 나온 뒤 참조를 바꾼다(ROSTER art.redraw_for_island).', '닮음 고침 둘(Rok · Ren)은 고친 참조가 나오기 전에는 Ren 쪽을 미룬다(ROSTER resemblance.fix).', '본문 글은 바꾸지 않는다(고친 1권은 DB 반영됨).'],
  counts: sum, rows,
}
fs.writeFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json', JSON.stringify(out, null, 1) + '\n')
console.log(JSON.stringify(sum))
