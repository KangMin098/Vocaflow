// scripts/play/own-stories/friend-books-isl456-r41.mjs
// 41차 ① 친구 책 섬 4~6 열다섯 권 — 데이터 friend-books-isl456-data-r41.mjs 를 검사해 PLAY_FRIEND_BOOKS_ISL4/5/6.json 으로 낸다.
//   섬 4 12쪽 · 5 14쪽 · 6 16쪽 · 문항 여섯(섬 4 읽고 답 고르기 4 + 차례 맞추기 2 · 섬 5 읽고 답하기 4 + 한 문장 쓰기 2 · 섬 6 다시 말하기 4 + 세 문장 쓰기 2).
// 낱말 검사 = word-friends-line-check-r38 의 knownAt(그 레벨 자리) 와 같은 굴절 규칙(-s/-es/-ies 늘 · -ing/-ed 는 i4-l2 뒤 · -er 는 i6-l3 부터) · 줄임은 풀어서.
//   글 · 문항(묻는 말 · 답 · 보기)이 모두 대상. 쓰기 문항의 model 은 보기 답이라 대상. 문장 길이 섬 4 8 · 5 10 · 6 12. 묶음 다시 만남 ≥ 80%.
// 실패가 있으면 종료 코드 1. 실행(작업 폴더 뿌리): node scripts/play/own-stories/friend-books-isl456-r41.mjs
import fs from 'node:fs'
import { knownAt } from './word-friends-line-check-r38.mjs'
import { BOOKS } from './friend-books-isl456-data-r41.mjs'
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const NAMES = new Set([...roster.friends.map((f) => f.name.toLowerCase()), 'tam', 'gus', 'wen', 'lok', 'zin', 'pem', 'hum'])
const CONTRACT = { has: ['have'], "i'm": ['i', 'am'], "don't": ['do', 'not'], "let's": ['let'], "it's": ['it', 'is'], "you're": ['you', 'are'], "that's": ['that', 'is'], "can't": ['can', 'not'] }
const PAGES = { 4: 12, 5: 14, 6: 16 }, MAXW = { 4: 8, 5: 10, 6: 12 }
const toks = (s) => (s.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? []).flatMap((w) => CONTRACT[w] ?? [w])
function ok(w, k, at) {
  if (k.has(w) || NAMES.has(w)) return true
  const base = []
  if (w.endsWith('ies')) base.push(w.slice(0, -3) + 'y')
  if (w.endsWith('es')) base.push(w.slice(0, -2))
  if (w.endsWith('s')) base.push(w.slice(0, -1))
  const lv = at.level
  if (lv >= 17) for (const suf of ['ing', 'ed']) if (w.endsWith(suf)) { const s = w.slice(0, -suf.length); base.push(s, s + 'e', s.slice(0, -1)); if (s.endsWith('i')) base.push(s.slice(0, -1) + 'y') }
  if (lv >= 28 && w.endsWith('er')) { const s = w.slice(0, -2); base.push(s, s + 'e') }
  return base.some((b) => k.has(b))
}
const report = []; let fail = 0
const byIsland = { 4: [], 5: [], 6: [] }
for (const b of BOOKS) {
  const f = roster.friends.find((x) => x.name === b.friend)
  const at = knownAt(`i${f.island}-l${f.level}`)
  const texts = [...b.pages.map((p) => p.text), ...b.quiz.flatMap((q) => [q.ask, q.answer, ...(q.options ?? []), ...(q.items ?? []), q.prompt, q.model].filter(Boolean))]
  const unknown = [...new Set(texts.flatMap(toks).filter((w) => !ok(w, at.known, at)))]
  const used = new Set(b.pages.flatMap((p) => toks(p.text)))
  const hit = f.words.filter((w) => [...used].some((u) => u === w || (u.startsWith(w) && u.length - w.length <= 3)))
  const cover = Math.round((hit.length / f.words.length) * 100)
  const long = b.pages.filter((p) => p.text.split(/[.!?]+/).some((s) => toks(s).length > MAXW[f.island])).map((p) => p.n)
  const good = !unknown.length && cover >= 80 && b.pages.length === PAGES[f.island] && b.quiz.length === 6 && !long.length
  if (!good) fail++
  Object.assign(b, { island: f.island, level_id: f.level_id, level_title: f.level_title, ref: f.art ? `${f.art.file.split('/').pop()} 윗줄 ${f.art.position}째` : null, words: f.words, check: { at: at.uid, unknown, bundle: f.words.length, met: hit.length, cover, missing: f.words.filter((w) => !hit.includes(w)), long_pages: long, pages: b.pages.length, ok: good } })
  byIsland[f.island].push(b)
  report.push({ f: b.friend, unk: unknown, cover, miss: b.check.missing, long, pages: b.pages.length, ok: good })
}
const TASK = { 4: '문항: 읽고 묻는 말에 답 고르기(answer 가 options 첫째 · 화면에서 섞음) 넷 · 차례 맞추기(items 가 바른 차례) 둘.', 5: '문항: 읽고 답하기(answer · options) 넷 · 한 문장 쓰기(prompt · model 은 보기 답 · 아이 글은 맞고 틀림 없이 받는다) 둘.', 6: '문항: 다시 말하기(ask · model) 넷 · 세 문장 쓰기(prompt · model) 둘 — 아이 글은 고치지 않고 받는다.' }
for (const isl of [4, 5, 6]) fs.writeFileSync(`docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_ISL${isl}.json`, JSON.stringify({ schema: 'vocaflow/play-friend-books@1', made: '2026-12-29 41차', island: isl, design: 'main/docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN.md §2', for: 'D3 쪽 그림(scene 한 줄) · 구현(책 · 문항)',
  rules: ['주인공은 이름 없이 you · 그림은 뒷모습(얼굴 없음).', '글은 그 레벨을 마친 자리의 아는 낱말(대본 검사와 같은 규칙)만.', TASK[isl], '틀려도 도움을 받아 지나간다. 쪽만 넘겨서는 마쳐지지 않는다.', '무섭지 않게 — 무서운 것 쪽은 포근하게.', '장면의 친구 생김새는 ROSTER art(첫 모습) · Rok 은 세일러 모자 · 파란 리본 없이, Ren 은 닮음 고친 실루엣으로.'], books: byIsland[isl] }, null, 1) + '\n')
console.log(JSON.stringify(report))
process.exit(fail ? 1 : 0)
