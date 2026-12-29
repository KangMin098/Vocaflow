// scripts/play/own-stories/friend-books2-check-r43.mjs
// 43차 ① 둘째 책 「자란 뒤 이야기」 섬 2~6 검사 — 데이터 friend-books2-data-i<N>-r43.mjs(export BOOKS)를 검사해 PLAY_FRIEND_BOOKS2_ISL<N>.json 으로 낸다.
//   친구마다 4쪽(쪽마다 text · scene 한 줄) · 문항 둘. 친구가 자란 뒤에 열리는 복습 — 그 친구 낱말 묶음 다시 만남 ≥ 50%.
//   낱말 검사 = knownAt(그 친구 레벨 자리) · 굴절(-s/-es/-ies 늘 · -ing/-ed 는 레벨 17 부터 · -er 는 28 부터) · 줄임은 풀어서. 글과 문항의 모든 칸이 대상.
//   문장 길이 섬 2 6 · 3 8 · 4 8 · 5 10 · 6 12 낱말. 문항 kind 는 그 섬 첫 책과 같은 갈래만.
// 실패가 있으면 종료 코드 1. 실행(작업 폴더 뿌리): node scripts/play/own-stories/friend-books2-check-r43.mjs <섬 번호>
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { knownAt } from './word-friends-line-check-r38.mjs'
const ISL = Number(process.argv[2])
if (!(ISL >= 2 && ISL <= 6)) throw new Error('섬 번호 2~6')
const { BOOKS } = await import(pathToFileURL(path.resolve(`scripts/play/own-stories/friend-books2-data-i${ISL}-r43.mjs`)).href)
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const NAMES = new Set([...roster.friends.map((f) => f.name.toLowerCase()), 'tam', 'gus', 'wen', 'lok', 'zin', 'pem', 'hum'])
const CONTRACT = { has: ['have'], "i'm": ['i', 'am'], "don't": ['do', 'not'], "let's": ['let'], "it's": ['it', 'is'], "you're": ['you', 'are'], "that's": ['that', 'is'], "can't": ['can', 'not'] }
const MAXW = { 2: 6, 3: 8, 4: 8, 5: 10, 6: 12 }
const KINDS = {
  2: ['listen_match_letter', 'read_word', 'listen_pick_sentence', 'read_sentence_aloud'],
  3: ['listen_match_letter', 'read_word', 'listen_pick_sentence', 'read_sentence_aloud'],
  4: ['read_pick_answer', 'order_events'],
  5: ['read_pick_answer', 'write_one_sentence'],
  6: ['retell', 'write_three_sentences'],
}
const toks = (s) => (s.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? []).flatMap((w) => CONTRACT[w] ?? [w])
function ok(w, k, lv) {
  if (k.has(w) || NAMES.has(w)) return true
  const base = []
  if (w.endsWith('ies')) base.push(w.slice(0, -3) + 'y')
  if (w.endsWith('es')) base.push(w.slice(0, -2))
  if (w.endsWith('s')) base.push(w.slice(0, -1))
  if (lv >= 17) for (const suf of ['ing', 'ed']) if (w.endsWith(suf)) { const s = w.slice(0, -suf.length); base.push(s, s + 'e', s.slice(0, -1)); if (s.endsWith('i')) base.push(s.slice(0, -1) + 'y') }
  if (lv >= 28 && w.endsWith('er')) { const s = w.slice(0, -2); base.push(s, s + 'e') }
  return base.some((b) => k.has(b))
}
// 섬 2~3 유닛 id 는 레벨을 두 자리로 쓴다(i2-l06-u6) — r38 unitAt 은 안 채워서 여기서 따로 연다.
const FUNC = JSON.parse(fs.readFileSync('scripts/play/own-stories/read-aloud-function-words.json', 'utf8')).words
const U23 = JSON.parse(fs.readFileSync('scripts/play/own-stories/unit-fit-steps-isl23.json', 'utf8')).units
function known23(isl, k) { const uid = `i${isl}-l${String(5 * (isl - 1) + k).padStart(2, '0')}-u6`; const u = U23.find((x) => x.unit === uid); if (!u) throw new Error('유닛 없음: ' + uid); return { uid, known: new Set([...FUNC, ...u.learned_through].map((w) => w.toLowerCase())) } }
const friends = roster.friends.filter((f) => f.island === ISL)
const report = []
let fail = 0
for (const f of friends) if (!BOOKS.find((b) => b.friend === f.name)) { fail++; report.push({ f: f.name, missing_book: true }) }
for (const b of BOOKS) {
  const f = friends.find((x) => x.name === b.friend)
  if (!f) { fail++; report.push({ f: b.friend, not_on_island: true }); continue }
  const at = ISL <= 3 ? known23(ISL, f.level) : knownAt(`i${ISL}-l${f.level}`)
  const lv = 5 * (ISL - 1) + f.level
  const texts = [...b.pages.map((p) => p.text), ...b.quiz.flatMap((q) => [q.say, q.ask, q.answer, q.prompt, q.model, ...(q.options ?? []), ...(q.items ?? [])].filter((x) => typeof x === 'string' && /[a-z]{2}/i.test(x)))]
  const unknown = [...new Set(texts.flatMap(toks).filter((w) => !ok(w, at.known, lv)))]
  const used = new Set(b.pages.flatMap((p) => toks(p.text)))
  const hit = f.words.filter((w) => [...used].some((u) => u === w || (u.startsWith(w) && u.length - w.length <= 3)))
  const cover = Math.round((hit.length / f.words.length) * 100)
  const long = b.pages.filter((p) => p.text.split(/[.!?]+/).some((s) => toks(s).length > MAXW[ISL])).map((p) => p.n)
  const badKind = b.quiz.filter((q) => !KINDS[ISL].includes(q.kind)).map((q) => q.kind)
  const noAnswer = b.quiz.filter((q) => q.options && q.answer == null).length
  const noScene = b.pages.filter((p) => !p.scene).length
  const good = !unknown.length && cover >= 50 && b.pages.length === 4 && b.quiz.length === 2 && !long.length && !badKind.length && !noAnswer && !noScene
  if (!good) fail++
  Object.assign(b, { island: ISL, level_id: f.level_id, opens: 'friend grown(자란 뒤)', check: { at: at.uid, unknown, cover, missing: f.words.filter((w) => !hit.includes(w)), long_pages: long, ok: good } })
  report.push({ f: b.friend, unk: unknown, cover, long, badKind, noAnswer, noScene, ok: good })
}
fs.writeFileSync(`docs/vocaflow-2.0/PLAY_FRIEND_BOOKS2_ISL${ISL}.json`, JSON.stringify({ schema: 'vocaflow/play-friend-books@1', made: '2026-12-30 43차 ①', island: ISL, kind: 'after_grown', design: 'main/docs/vocaflow-2.0/PLAY_FRIEND_BOOKS_AND_GOODS_DESIGN.md §2', for: ISL <= 4 ? 'D1 쪽 그림(scene) · 구현' : 'D3 쪽 그림(scene) · 구현',
  rules: ['친구가 자란 뒤에 열린다.', '네 쪽 · 그 친구 낱말 묶음을 다시 만나는 복습.', `문항 둘 — 갈래: ${KINDS[ISL].join(' · ')} · 보기가 있으면 answer 칸이 정답(화면에서 섞음).`, '주인공은 이름 없이 you · 뒷모습.', '무섭지 않게.'], books: BOOKS }, null, 1) + '\n')
console.log(JSON.stringify(report))
process.exit(fail ? 1 : 0)
