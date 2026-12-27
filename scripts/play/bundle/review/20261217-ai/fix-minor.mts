// scripts/play/bundle/review/20261217-ai/fix-minor.mts
//
// AI 표본 검수(20261217-ai) minor 후속 — 활성 500 슬레이트 책의 최신 꾸러미(책 원문 판)를 전수 기계 검사·수정하고,
// 판단이 필요한 개별 결함은 표본 건만 손으로 고친다(MANUAL).
// 기계 규칙(482권 전수):
//  G. 새 가드(checkBookBundle) — 여는 낱말이 그 쪽 글에 없음 · 질문 선택지가 글 빈 쪽 → 고친다
//  R1. words 에 기능어·약한 낱말(WEAK) → premeet 낱말(그 책 핵심) 중 검사 통과하는 것으로 바꾼다(없고 3개 이상 남으면 뺀다)
//  R2. opening.word 가 WEAK → words 중 같은 쪽 글에 있는 낱말, 없으면 words 첫 낱말이 처음 나오는 쪽으로
//  R3. 한 질문의 선택지 두 쪽 글이 같거나 거의 같다(낱말 집합 자카드 ≥ 0.8) → 오답 쪽을 다른 글 있는 쪽으로
//  R4. premeet 낱말의 page(1부터) 글에 그 낱말이 없다 → 처음 나오는 쪽으로
//  R5. 책 제목의 역슬래시(\') → '(library_books.title — 원문 본문은 안 바꾼다)
// 저장: savePlayBundle(새 revision, submit=false — draft 그대로). 저장 RPC 는 행을 갱신하므로 옛 revision 의
//       elements 를 fix-minor-backup.json 에 먼저 남긴다(옛 revision 보존). 검사 통과만 저장. 삭제·발행·승인·status 변경 없음.
// 재실행 안전: 고친 꾸러미는 다시 걸리지 않는다(규칙이 같은 결과를 내면 건너뜀). 백업은 덮지 않고 이어 붙인다.
// 실행(apps/web 에서): pnpm exec tsx --tsconfig tsconfig.json --conditions react-server ../../scripts/play/bundle/review/20261217-ai/fix-minor.mts [--commit --actor <uid>]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { checkBundleAgainstBook, savePlayBundle } from '../../../../../apps/web/src/lib/play-factory/book-shelf-server'
import { surfaceWords } from '../../../../../apps/web/src/lib/play-content/word-tokens'
import { bookWordSet, type PlayBookBundleElements } from '../../../../../apps/web/src/lib/play-factory/book-bundle'
import { stems } from '../../../../../apps/web/src/lib/play-factory/guide-words'

const D = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(D, '../../../../..')
for (const line of fs.readFileSync(path.join(repo, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const args = process.argv.slice(2)
const COMMIT = args.includes('--commit')
const ACTOR = args[args.indexOf('--actor') + 1]
if (COMMIT && !args.includes('--actor')) throw new Error('--commit 에는 --actor <uid>')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient

/** 기능어·약한 낱말 — 표본 검수가 짚은 who/he/she · know/how/like · ready/good · day · new 와 같은 닫힌 부류 */
const WEAK = new Set('a an the and but or so to of in on at for with from about very too also not no yes is are was were be am do does did have has had can will would could should may must get got i me my you your he him his she her it its we us our they them their who what where when why how which this that these those here there then once all some many much more one same know like ready good day new'.split(' '))

type E = PlayBookBundleElements
interface Manual { note: string; apply: (e: E) => void; words?: { drop: string[]; try: string[] } }
const talk = (question_ko: string, answer_en: string) => (e: E) => { e.talk_card = { question_ko, answer_en } }
const prompt = (i: number, p: string) => (e: E) => { e.questions[i] = { ...e.questions[i], prompt_ko: p } }
const dropPremeet = (...ws: string[]) => (e: E) => { if (e.premeet) e.premeet = { ...e.premeet, words: e.premeet.words.filter((w) => !ws.includes(w.word)) } }
const all = (...fs: ((e: E) => void)[]) => (e: E) => fs.forEach((f) => f(e))
const none = () => {}

/** 표본 64권 중 판단이 필요한 개별 minor — 책 쪽 글을 읽고 고쳤다(답 영어는 Play 범위 검사를 통과해야 저장된다). */
const MANUAL: Record<string, Manual> = {
  '5548ad13-3b0e-49b8-af66-2757e63dd028': { note: 'talk_card: 고정 정답이 되게 첫 그림(Man)으로 질문을 좁힘', apply: talk('첫 그림에 나오는 사람은 누구인가요?', 'I see a man.') },
  '822f3a3f-79ea-4115-a9ac-f272e7f5e9e9': { note: 'talk_card: 질문·답 맞춤(삽화 6 Trees give us food)', apply: talk('나무는 우리에게 무엇을 주나요?', 'Trees give food.') },
}
// 앞 8자리로 적은 표본 — 실행 때 책 id 앞 8자리로 맞춘다
const SAMPLE8: Record<string, Manual> = {
  b5366dbb: { note: 'talk_card: 본문 using his head(삽화 1)', apply: talk('조셉은 몸의 어디로 공을 다루나요?', 'He uses his head.') },
  '32809c6a': { note: 'home_mission_ko: 명사형 종결 → 문장', apply: (e) => { e.home_mission_ko = '집에서 달리기 흉내를 내며 "run!" 하고 말해 보세요.' } },
  '8d8c62c0': { note: 'talk_card: 책에 없는 문장 → 빨간 지붕(삽화 3)', apply: talk('무지개 집의 지붕은 무슨 색인가요?', 'It is red.') },
  '3cdbd420': { note: 'talk_card: 본문과 어긋난 답 → 둘 다 기뻐함(삽화 11) · words 기능어는 R1', apply: talk('마지막에 토토와 할아버지는 어떤 기분인가요?', 'They are happy.') },
  '7724bc5b': { note: 'questions[0]: 정답 쪽(삽화 1)에 나무가 없어 목소리 듣기로', apply: prompt(0, '토끼가 "Run Rabbit run!" 하는 목소리를 듣는 장면은 어디일까요?') },
  a0a8c732: { note: 'talk_card: 고를 수 없는 「가장 좋은 새」 → 날개·깃털 가진 동물(삽화 12)', apply: talk('이 책에서 날개와 깃털이 있는 동물은 무엇인가요?', 'I see a bird.') },
  cfc32ab4: { note: 'talk_card: 술래가 하는 말만', apply: talk('숨바꼭질에서 술래는 어떻게 물을까요?', 'Where are you?') },
  c743fed4: {
    note: 'questions[1]: 삽화 10(자로도 손 안 닿음)과 겹쳐 오답을 삽화 6으로 · talk_card: 붙지 않은 고양이(삽화 5) · words: black·door → 핵심',
    apply: all((e) => { e.questions[1] = { ...e.questions[1], choices: [9, 6], answer: 0 } }, talk('자석에 붙지 않은 동물은 무엇이었나요?', 'It is a cat.')),
    words: { drop: ['black', 'door'], try: ['magnet', 'stick', 'pen', 'ruler', 'block', 'metal'] },
  },
  '490fd9f3': { note: 'talk_card: 큰 수박(삽화 0) · words: big·game → watermelon·fox', apply: talk('여우가 판 수박은 어땠나요?', 'It is big.'), words: { drop: ['big', 'game'], try: ['watermelon', 'fox', 'idea', 'fruit'] } },
  fbb32fc8: { note: 'premeet: most·name(도움 적은 일반어) 뺌', apply: dropPremeet('most', 'name') },
  '1bf0e555': { note: 'words: home → nest · opening new → bird(nest 는 Play 범위 밖) · talk_card: 두 새', apply: all((e) => { e.opening = { illustration: 0, word: 'bird' } }, talk('이야기에 나오는 새 두 마리는 무슨 색인가요?', 'Blue and brown.')), words: { drop: ['home'], try: ['nest'] } },
  a12aa0e7: { note: 'talk_card: 이야기를 써 베개에(삽화 8) · words: moon → pillow', apply: talk('꿈 이야기를 베개에 넣으려면 어떻게 하나요?', 'I write a story.'), words: { drop: ['moon'], try: ['pillow'] } },
  '24021eb1': { note: 'home_mission_ko: 책에 없는 그림자 → 알고 보니 스웨터', apply: (e) => { e.home_mission_ko = '밤에 무서웠던 것이 알고 보니 별것 아니었던 이야기를 나눠 보세요.' } },
  '1d3a80f9': { note: 'premeet: hide(명사 가죽 뜻) 뺌 · talk_card: 멀리 떨어지기(본문 stay away)', apply: all(dropPremeet('hide'), talk('뱀을 만나면 어떻게 해야 하나요?', 'Stay away.')) },
  eb881fcd: { note: 'talk_card: 시제·사실(삽화 9 나무에 오름)', apply: talk('메리는 조사나를 만나러 어디에 올라갔나요?', 'She went up a tree.') },
  '6e008663': { note: 'talk_card: 모양 질문(근거 없음) → 크기 질문 · words: cow → heavy·stone', apply: talk('지구는 작은가요, 큰가요?', 'The earth is big.'), words: { drop: ['cow'], try: ['heavy', 'stone', 'feather'] } },
  '6ef152b5': { note: 'talk_card: 어림하기 주제 · words: room·stairs → 핵심', apply: talk('상자를 다 세지 않고 어떻게 알 수 있나요?', 'We can guess.'), words: { drop: ['room', 'stairs'], try: ['guess', 'count', 'box', 'idea', 'basket'] } },
  '06886f0b': { note: 'words: man·ice → 이야기 핵심', apply: none, words: { drop: ['man', 'ice'], try: ['greedy', 'cream', 'plate', 'soup', 'meat'] } },
  '543cbe15': { note: 'talk_card: 한나를 구하러(삽화 4)', apply: talk('아드리앵은 왜 길을 떠났나요?', 'He wants to save the girl.') },
  '8e715a86': { note: 'talk_card: 질문·답 맞춤(삽화 0 크리켓)', apply: talk('여름 아침에 아이들은 무엇을 했나요?', 'They play a game.') },
  c2eb2622: { note: 'talk_card: 창밖 큰 새(삽화 0) · 제목은 R5', apply: talk('창밖으로 무엇이 날아가는 것을 보았나요?', 'I see a big bird.') },
  '37358cfa': { note: 'questions[0]: 석류 단정 → 어린 나무 · words: 색·walk → 과일 나무', apply: prompt(0, '정원사가 어린 나무를 심는 장면은?'), words: { drop: ['orange', 'green', 'red', 'walk'], try: ['mango', 'fruit', 'coconut', 'banana', 'leaf', 'seed'] } },
  '89412546': { note: 'questions[0]: 겹치는 「함께 찾는」 → 올라타는(삽화 3) · opening day 는 R2', apply: prompt(0, '달팽이가 거북이 등에 올라타는 장면은?') },
  '370bacbe': { note: 'words: tree·ice → 모양 낱말', apply: none, words: { drop: ['tree', 'ice'], try: ['square', 'circle', 'triangle', 'roof', 'kite', 'moon'] } },
  '2b53bb21': { note: 'words: boat(한 번) → 핵심', apply: none, words: { drop: ['boat'], try: ['cough', 'sneeze', 'safe', 'face', 'soap'] } },
  '8711b5de': { note: 'words: egg·tree → 수열·꽃잎 핵심', apply: none, words: { drop: ['egg', 'tree'], try: ['pattern', 'flower', 'shape', 'shell', 'square'] } },
  '46c1c1b6': { note: 'words: ready·good → 핵심(R1 과 같음)', apply: none, words: { drop: ['ready', 'good'], try: ['coconut', 'shell', 'fruit', 'machine', 'grandmother'] } },
  '8f8dc9a9': { note: 'words: who·he·she → 직업 낱말(R1 과 같음)', apply: none, words: { drop: ['who', 'he', 'she'], try: ['police', 'bike', 'tailor', 'chef', 'knock', 'officer'] } },
}

interface Book { id: string; title: string; illustrations: { alt?: string }[] | null; curation_metadata: { play_slate_p500?: { excluded?: unknown } } }
const books: Book[] = []
for (let from = 0; ; from += 200) {
  const { data, error } = await db.from('library_books').select('id,title,illustrations,curation_metadata').not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 199)
  if (error) throw new Error(error.message)
  books.push(...(data as Book[]))
  if (data.length < 200) break
}
const active = books.filter((b) => !('excluded' in (b.curation_metadata.play_slate_p500 ?? {})))
const { data: rows, error } = await db.from('play_book_bundles').select('book_id,revision,status,elements').is('edition_id', null)
if (error) throw new Error(error.message)
const latest = new Map<string, { revision: number; status: string; elements: E }>()
for (const r of rows as { book_id: string; revision: number; status: string; elements: E }[]) if ((latest.get(r.book_id)?.revision ?? -1) < r.revision) latest.set(r.book_id, r)

// 서버 bundleContext 와 같은 쪽 순서(illustrations 배열 순서)
const pagesOf = (b: Book) => (Array.isArray(b.illustrations) ? b.illustrations : []).map((i) => (i.alt ?? '').trim())
const pageHas = (text: string, w: string) => { const s = bookWordSet([text]); return stems(w.toLowerCase()).some((x) => s.has(x)) }
const singular = (w: string) => (/ies$/.test(w) ? w.slice(0, -3) + 'y' : /(s|x|ch|sh|o)es$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w)
// 두 쪽 글의 겹침(자카드) 비교용 겉 낱말 — 앎 판정이 아니라 줄임꼴은 풀지 않고 굽은 따옴표만 정리한다(don’t = don't).
const tokens = (t: string) => new Set(surfaceWords(t))
const jaccard = (a: string, b: string) => { const x = tokens(a), y = tokens(b); if (x.size < 3 || y.size < 3) return a.trim() === b.trim() && a.trim() ? 1 : 0; let n = 0; for (const t of x) if (y.has(t)) n++; return n / (x.size + y.size - n) }

const log: { bookId: string; title: string; rule: string; detail: string }[] = []
const results: { bookId: string; title: string; from: number; to?: number; passed: boolean; issues: string[]; saved: boolean; rules: string[] }[] = []
const backup: { bookId: string; revision: number; elements: E }[] = []
let scanned = 0

/** 낱말 하나를 바꿔 검사 통과하는 후보를 찾는다 — 낱말 칸 이슈만 본다(다른 이슈는 마지막 전체 검사가 잡는다). */
async function swapWord(bookId: string, e: E, drop: string, cands: string[]): Promise<string | null> {
  for (const c of cands) {
    const w = c.toLowerCase()
    if (e.words.includes(w) || e.words.includes(singular(w)) || WEAK.has(w)) continue
    const trial = { ...e, words: e.words.map((x) => (x === drop ? w : x)) }
    const r = await checkBundleAgainstBook(bookId, trial, db)
    if (!r.issues.some((i) => i.startsWith(`낱말: "${w}"`))) { e.words = trial.words; return w }
  }
  return null
}

for (const b of active) {
  const x = latest.get(b.id)
  if (!x) continue
  scanned++
  const pages = pagesOf(b)
  const e: E = structuredClone(x.elements)
  const rules: string[] = []
  const note = (rule: string, detail: string) => { rules.push(rule); log.push({ bookId: b.id, title: b.title, rule, detail }) }
  const manual = MANUAL[b.id] ?? SAMPLE8[b.id.slice(0, 8)]
  const premeetCands = (e.premeet?.words ?? []).map((w) => w.word.toLowerCase())

  // 표본 개별 수정(낱말 교체 포함)
  if (manual) {
    manual.apply(e)
    for (const d of manual.words?.drop ?? []) {
      if (!e.words.includes(d)) continue
      const got = await swapWord(b.id, e, d, [...manual.words!.try, ...premeetCands])
      if (got) note('M_words', `${d} → ${got}`)
      else if (e.words.length > 3) { e.words = e.words.filter((w) => w !== d); note('M_words', `${d} 뺌`) }
    }
    note('M_manual', manual.note)
  }
  // R1 약한 낱말
  for (const d of e.words.filter((w) => WEAK.has(w))) {
    const got = await swapWord(b.id, e, d, premeetCands.filter((c) => !WEAK.has(c) && !/(ly|ing)$/.test(c)).flatMap((c) => [singular(c), c].filter((s, i, a) => a.indexOf(s) === i)))
    if (got) note('R1_weak_word', `${d} → ${got}`)
    else if (e.words.length > 3) { e.words = e.words.filter((w) => w !== d); note('R1_weak_word', `${d} 뺌`) }
    else note('R1_weak_word_unfixed', d)
  }
  // R2 약한 여는 낱말 → 같은 쪽 words 먼저, 그다음 words 가 처음 나오는 쪽(여는 낱말은 Play 범위여야 한다)
  if (WEAK.has(e.opening.word.toLowerCase())) {
    const at = e.opening.illustration
    const ok = e.words.filter((w) => !WEAK.has(w))
    const cands = [...ok.filter((w) => pageHas(pages[at] ?? '', w)).map((w) => ({ illustration: at, word: w })),
      ...ok.map((w) => ({ illustration: pages.findIndex((t) => pageHas(t, w)), word: w })).filter((o) => o.illustration >= 0)]
    let done = false
    for (const o of cands) {
      const r = await checkBundleAgainstBook(b.id, { ...e, opening: o }, db)
      if (r.issues.some((i) => i.startsWith('여는 장면'))) continue
      note('R2_weak_opening', `${e.opening.word} → ${o.word}(삽화 ${o.illustration})`)
      e.opening = o
      done = true
      break
    }
    if (!done) note('R2_weak_opening_unfixed', e.opening.word)
  }
  // G(a) 여는 낱말이 그 쪽 글에 없음 → 처음 나오는 쪽
  if (!pageHas(pages[e.opening.illustration] ?? '', e.opening.word)) {
    const i = pages.findIndex((t) => pageHas(t, e.opening.word))
    note('G_opening_page', `"${e.opening.word}" 삽화 ${e.opening.illustration} → ${i}`)
    if (i >= 0) e.opening = { ...e.opening, illustration: i }
  }
  // G(b) 글 빈 쪽 선택지 · R3 비슷한 선택지 → 오답을 다른 글 있는 쪽으로
  e.questions = e.questions.map((q, qi) => {
    const choices = [...q.choices]
    const bad = (k: number) => !(pages[choices[k]] ?? '').trim() || choices.some((c, j) => j !== k && jaccard(pages[c] ?? '', pages[choices[k]] ?? '') >= 0.8)
    for (let k = 0; k < choices.length; k++) {
      if (!bad(k)) continue
      const empty = !(pages[choices[k]] ?? '').trim()
      if (k === q.answer && empty) { note('G_answer_page_empty_unfixed', `questions[${qi}] 정답 삽화 ${choices[k]}`); continue }
      if (k === q.answer) continue // 정답과 겹치는 오답 쪽을 바꾼다(그 오답 차례에서)
      const used = new Set(choices)
      const pick = pages.map((t, i) => i).filter((i) => !used.has(i) && pages[i].trim() && choices.every((c) => jaccard(pages[c] ?? '', pages[i]) < 0.5))
        .sort((p1, p2) => Math.abs(p1 - choices[k]) - Math.abs(p2 - choices[k]))[0]
      if (pick === undefined) { note('R3_choice_unfixed', `questions[${qi}] 삽화 ${choices[k]}`); continue }
      note(empty ? 'G_choice_page_empty' : 'R3_similar_choice', `questions[${qi}] 삽화 ${choices[k]} → ${pick}`)
      choices[k] = pick
    }
    return { ...q, choices }
  })
  // R4 premeet 쪽 번호
  if (e.premeet) {
    e.premeet = { ...e.premeet, words: e.premeet.words.map((w) => {
      if (pageHas(pages[w.page - 1] ?? '', w.word)) return w
      const i = pages.findIndex((t) => pageHas(t, w.word))
      if (i < 0) { note('R4_premeet_page_unfixed', `${w.word}@${w.page}`); return w }
      note('R4_premeet_page', `${w.word} ${w.page} → ${i + 1}`)
      return { ...w, page: i + 1 }
    }) }
  }
  if (JSON.stringify(e) === JSON.stringify(x.elements)) continue
  const c = await checkBundleAgainstBook(b.id, e, db)
  let saved = false
  let to: number | undefined
  if (c.passed && COMMIT) {
    backup.push({ bookId: b.id, revision: x.revision, elements: x.elements })
    const r = await savePlayBundle(ACTOR, b.id, x.revision, e, x.status === 'in_review', db)
    saved = !!r.bundle
    to = r.bundle?.revision
  }
  results.push({ bookId: b.id, title: b.title, from: x.revision, to, passed: c.passed, issues: c.issues, saved, rules })
}

// R5 제목 역슬래시
const BS = String.fromCharCode(92)
const titles = active.filter((b) => b.title.includes(BS)).map((b) => ({ id: b.id, from: b.title, to: b.title.split(BS + "'").join("'").split(BS).join('') }))
let titlesSaved = 0
if (COMMIT) for (const t of titles) {
  const { error: err } = await db.from('library_books').update({ title: t.to }).eq('id', t.id).eq('title', t.from)
  if (err) throw new Error(err.message)
  titlesSaved++
}

const count = (k: string) => log.filter((f) => f.rule === k).length
const rulesSeen = [...new Set(log.map((l) => l.rule))].sort()
const summary = { scanned, ...Object.fromEntries(rulesSeen.map((r) => [r, count(r)])), R5_title_backslash: titles.length, titles_saved: titlesSaved, fix_candidates: results.length, fix_passed: results.filter((r) => r.passed).length, saved: results.filter((r) => r.saved).length, commit: COMMIT }
if (COMMIT) {
  const bf = path.join(D, 'fix-minor-backup.json')
  const prev = fs.existsSync(bf) ? JSON.parse(fs.readFileSync(bf, 'utf8')) : { bundles: [], titles: [] }
  fs.writeFileSync(bf, JSON.stringify({ bundles: [...prev.bundles, ...backup], titles: [...prev.titles, ...titles] }) + '\n')
}
fs.writeFileSync(path.join(D, COMMIT ? 'fix-minor-result.json' : 'fix-minor-dry.json'), JSON.stringify({ review: 'ai_review', summary, log, results, titles }, null, 1) + '\n')
console.log(summary)
for (const r of results.filter((r) => !r.passed)) console.log('FAIL', r.bookId.slice(0, 8), r.title, r.issues)
