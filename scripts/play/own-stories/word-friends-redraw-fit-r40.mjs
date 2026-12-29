// scripts/play/own-stories/word-friends-redraw-fit-r40.mjs
// 40차 06:50 ③ D1 · D3 이 쪽 그림을 다시 그리는 대로 글과 그림의 맞춤을 한 번씩 본다(섬 1 부터).
//   첫 실행: PLAY_WORD_FRIENDS_PAGE_REDRAW.json 의 쪽마다 지금 그림(library_books.illustrations[idx].sha256 · idx = 쪽-1)을 바탕으로 적는다.
//   다음 실행: 바탕과 sha 가 달라진 쪽 = 새로 그려진 쪽 → 「볼 차례」 목록(섬 차례)에 본문 · 친구 참조 · 생김새를 붙여 낸다.
//   눈으로 본 판정은 같은 파일 looked[<book_id>#<page>] = { ok, note, sha } 로 적는다(이미 본 sha 는 다시 올리지 않는다).
// 읽기만 한다(DB 쓰기 없음 · 재실행 안전). 실행: node --env-file=<main>/apps/web/.env.local --tls-max-v1.2 <this>
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve('apps/web/package.json'))
const { createClient } = require('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const LIST = 'docs/vocaflow-2.0/PLAY_WORD_FRIENDS_PAGE_REDRAW.json'
const STATE = 'scripts/play/own-stories/r40-redraw-fit/state.json'
fs.mkdirSync(path.dirname(STATE), { recursive: true })
const list = JSON.parse(fs.readFileSync(LIST, 'utf8'))
const st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : { base: {}, looked: {} }
const ids = [...new Set(list.rows.map((r) => r.book_id))]
const ill = new Map()
for (let i = 0; i < ids.length; i += 50) {
  const { data, error } = await db.from('library_books').select('id, illustrations').in('id', ids.slice(i, i + 50))
  if (error) throw error
  for (const b of data) ill.set(b.id, b.illustrations ?? [])
}
const queue = []; let based = 0, same = 0, missing = 0
for (const r of list.rows) {
  const k = `${r.book_id}#${r.page}`
  const pic = ill.get(r.book_id)?.find((x) => x.idx === r.page - 1)
  if (!pic) { missing++; continue }
  if (!st.base[k]) { st.base[k] = pic.sha256; based++; continue }
  if (st.base[k] === pic.sha256) { same++; continue }
  if (st.looked[k]?.sha === pic.sha256) continue
  queue.push({ island: r.island, title: r.title, page: r.page, redraw: r.redraw, text: r.text, url: pic.url, sha: pic.sha256, friends: r.friends.map((f) => ({ name: f.name, ref: f.ref.first, looks: f.looks })), check: ['그림의 친구가 참조 그림(첫 모습)과 같은 아이인가', '본문이 말하는 것(I · my · 이름 · 하는 일)이 그림에 보이는가', '사람 아이(아들 · 딸 등)로 그려지지 않았는가', '글 없는 그림인가(글자 · 말풍선 없음)'] })
}
queue.sort((a, b) => a.island - b.island || a.title.localeCompare(b.title) || a.page - b.page)
fs.writeFileSync(STATE, JSON.stringify(st, null, 1) + '\n')
fs.writeFileSync('scripts/play/own-stories/r40-redraw-fit/queue.json', JSON.stringify({ made: new Date(process.env.FIT_NOW ?? '2026-12-29').toISOString().slice(0, 10), counts: { rows: list.rows.length, based, same, missing, to_look: queue.length, looked: Object.keys(st.looked).length }, queue }, null, 1) + '\n')
console.log(JSON.stringify({ rows: list.rows.length, based, same, missing, to_look: queue.length }))
