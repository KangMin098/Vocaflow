// scripts/play/open-books/frequent-300-final.mts
// 열리는 책 16차 — 자주 쓰는 낱말 300 확정안(읽기만 · DB·Storage 쓰기 0 · 시각은 고정 주입 · 시계를 읽지 않는다).
//   15차 300(이름 뺀 빈도 순 · 섬 3~5 가르치는 유닛 75개 × 넷)의 ✱ 20개를 하나씩 판정해 바꾸고, 바꾼 뒤 재고(들으며 읽기 95%)를 15차 300 과 같은 조건에서 다시 센다.
// 코스 차례·책 집합·묶기 셈·이름 판정·300 배치 = 15차 names-listen.mts 를 그대로 옮김(그 파일은 최상위에서 실행되므로 import 하지 않는다 · 아래 「15차 그대로」 구간).
//   12차 원래 셈 재현 · 엔진 앱 셈 모드 대조 · 14차 빈도 위 300 재현 · 15차 300 재현(--r15)을 먼저 확인한다(다르면 멈춘다).
// 실행(Vocaflow-play-method/apps/web — 앱 tsconfig 의 @/ 경로):
//   node --env-file=<main>/apps/web/.env.local --tls-max-v1.2 ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json
//   ../../../Vocaflow-play-method-admin/scripts/play/open-books/frequent-300-final.mts --r12 <r12 json> --r14 <r14 json> --r15 <r15 listen json> --plan <PLAY_FREQUENT_WORDS_PLAN.md>
//     [--explore <json>]                        ✱ 20 과 빈도 301위~ 후보의 책 수·토큰·꼴·대소문자·문맥을 적는다(판정 근거)
//     [--decide <json> --out-json <json> --out-md <md>]   판정 파일(바꿀 낱말·형식)로 확정 목록과 재고 비교를 쓴다
//     [--now <ISO>]
// ════════════════ 15차 그대로(names-listen.mts 13~474 · 480~501행) ════════════════
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readAloudChoice } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/read-aloud-fit'
import { bookCoverage, bookTokens, bookWordBases } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/book-reads'
import { READ_ALOUD_FUNCTION_WORDS } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-factory/read-aloud-words'
import { COVERAGE } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/motto'
import { activityWords } from '../../../../Vocaflow-play-method/apps/web/src/components/kids/contracts'
import { buildLetterIsland } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/letter-island'
import { buildPhonicsIsland } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/phonics-island'
import { CURRICULUM_ISLANDS, CURRICULUM_UNITS } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/curriculum-plan'
import { BANDS, usesOpenSea, narrationComplete } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-factory/band-stock'
import { loadStockBooks } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-factory/band-stock-server'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const now = new Date(val('now') ?? '2026-12-24T00:00:00Z')

type Manifest = { islands: { id: string; title: string; levels: { order: number; unitIds: string[] }[] }[]; units: { id: string; title: string; courseIds: string[] }[]; courses: { id: string; dayInUnit: number; activities: unknown[] }[] }
type Step = { n: number; island: number; islandTitle: string; unit: string; unitTitle: string; unitNo: number; unitInIsland: number; day: number; course: string; approx: boolean; learned: string[]; newWords: string[] }

// ── course-fit-isl456.mts 에서 그대로 ──
function manifestSteps(manifests: Manifest[], steps: Step[], learned: Set<string>, unitNo: { v: number }) {
  manifests.forEach((m, mi) => {
    const units = new Map(m.units.map((u) => [u.id, u]))
    const courses = new Map(m.courses.map((c) => [c.id, c]))
    for (const isl of m.islands) {
      let inIsland = 0
      for (const lv of [...isl.levels].sort((a, b) => a.order - b.order)) for (const uid of lv.unitIds) {
        unitNo.v++; inIsland++
        for (const cid of units.get(uid)?.courseIds ?? []) {
          const c = courses.get(cid)
          if (!c) throw new Error(`코스 없음 ${cid}`)
          const before = new Set(learned)
          for (const a of c.activities) for (const w of activityWords(a as never)) learned.add(String(w.word).toLowerCase())
          steps.push({ n: steps.length + 1, island: mi + 1, islandTitle: isl.title, unit: uid, unitTitle: units.get(uid)?.title ?? uid, unitNo: unitNo.v, unitInIsland: inIsland, day: c.dayInUnit, course: cid, approx: false, learned: [...learned], newWords: [...learned].filter((w) => !before.has(w)) })
        }
      }
    }
  })
}
function planSteps(steps: Step[], learned: Set<string>, unitNo: { v: number }) {
  const byId = new Map(CURRICULUM_UNITS.map((u) => [u.id, u]))
  for (const isl of CURRICULUM_ISLANDS.filter((i) => i.order >= 4)) {
    let inIsland = 0
    for (const lv of [...isl.levels].sort((a, b) => a.order - b.order)) for (const uid of lv.unitIds) {
      const u = byId.get(uid)!
      unitNo.v++; inIsland++
      const days = u.activities.length
      for (let d = 1; d <= days; d++) {
        const before = new Set(learned)
        if (d === days) for (const w of u.newWords) learned.add(w.toLowerCase())
        steps.push({ n: steps.length + 1, island: isl.order, islandTitle: isl.title, unit: uid, unitTitle: u.title, unitNo: unitNo.v, unitInIsland: inIsland, day: d, course: `${uid}-d${d}`, approx: true, learned: [...learned], newWords: [...learned].filter((w) => !before.has(w)) })
      }
    }
  }
}
type FitBook = { id: string; title: string; kind: string; pages: { text: string }[]; premeet: string[] }
async function loadBooks(): Promise<{ books: FitBook[]; noText: { id: string; title: string; kind: string }[] }> {
  const rows: { book_id: string; revision: number; elements: Record<string, unknown> }[] = []
  for (let from = 0; ; from += 500) {
    const { data, error } = await db.from('play_book_bundles').select('book_id,revision,elements').is('edition_id', null).order('book_id').order('revision', { ascending: false }).range(from, from + 499)
    if (error) throw new Error(error.message)
    rows.push(...(data ?? []))
    if (!data || data.length < 500) break
  }
  const latest = new Map<string, (typeof rows)[number]>()
  for (const r of rows) if (!latest.has(r.book_id)) latest.set(r.book_id, r)
  const ids = [...latest.keys()]
  const meta = new Map<string, { title: string; source: string | null }>()
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from('library_books').select('id,title,source').in('id', ids.slice(i, i + 200))
    if (error) throw new Error(error.message)
    for (const b of data ?? []) meta.set(b.id, { title: b.title, source: b.source })
  }
  const books: FitBook[] = [], noText: { id: string; title: string; kind: string }[] = []
  for (const [id, r] of latest) {
    const e = r.elements
    const m = meta.get(id)
    const kind = e.guide ? 'guide' : m?.source === 'manual' ? 'own' : 'imported'
    const title = `${m?.title ?? id}${e.release === 'dev' ? ' ★' : ''}`
    const pw = ((e.page_words as { page: number; text: string }[] | undefined) ?? []).filter((p) => p.text?.trim()).sort((x, y) => x.page - y.page)
    if (!pw.length) { noText.push({ id, title, kind }); continue }
    const premeet = (((e.premeet as { words?: { word?: string }[] } | undefined)?.words) ?? []).map((w) => w.word ?? '').filter(Boolean).slice(0, 20)
    books.push({ id, title, kind, pages: pw.map((p) => ({ text: p.text })), premeet })
  }
  return { books, noText }
}
function firstTrue(steps: Step[], lo: number, hi: number, pred: (s: Step) => boolean): Step | null {
  const at = (n: number) => steps[n - 1]
  if (!pred(at(hi))) return null
  let a = lo, b = hi
  while (a < b) { const m = (a + b) >> 1; if (pred(at(m))) b = m; else a = m + 1 }
  if (a > lo && pred(at(a - 1))) throw new Error(`단조 아님 ${a}`)
  return at(a)
}

// ── 기본형 묶기(이 파일의 셈 · 앱 셈 아님) ──
/** 앱 bookTokens 기능어 42(book-reads.ts FUNCTION_WORDS 사본 — 내보내지 않음). 혼자 읽기 셈에서 아는 것으로 친다. */
const FW42 = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'is', 'am', 'are', 'was', 'were', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'this', 'that', 'can', 'do', 'does', 'not', 'no', 'yes', 'be', 'has', 'have'])
const FW39 = READ_ALOUD_FUNCTION_WORDS
const FW_ALL = new Set([...FW42, ...FW39])
/** 묶기 셈 따옴표 정규화 — 굽은 따옴표와 그 밖의 어포스트로피 꼴(ʼ ` ´)을 ' 로. */
const APOS = /[’‘ʼ`´]/g
const TITLES = new Set(['mr', 'mrs', 'ms', 'dr'])
/** 묶음 열쇠로는 낱말 그대로 두는 꼴(-s 를 떼면 다른 낱말이 됨 — 알기 판정은 그대로 후보를 씀). */
const KEY_KEEP = new Set(['sometimes', 'always', 'perhaps', 'news', 'series', 'species', 'glasses', 'trousers', 'scissors', 'pants', 'clothes', 'means', 'maths', 'thanks', 'towards', 'upstairs', 'downstairs', 'outdoors', 'indoors'])
/** 불규칙 꼴 → 기본형. 기본형이 코스(또는 혼자 읽기의 기능어 42)에 있으면 그 꼴도 안다. 대명사 꼴(me·him·them·us)·비교급은 묶지 않는다. */
const IRREGULAR: Readonly<Record<string, string>> = {
  said: 'say', says: 'say', went: 'go', gone: 'go', goes: 'go', going: 'go', had: 'have', having: 'have', did: 'do', done: 'do', doing: 'do',
  came: 'come', saw: 'see', seen: 'see', took: 'take', taken: 'take', got: 'get', gotten: 'get', made: 'make', ran: 'run', ate: 'eat', eaten: 'eat',
  was: 'be', were: 'be', been: 'be', being: 'be', knew: 'know', known: 'know', thought: 'think', told: 'tell', found: 'find', gave: 'give', given: 'give',
  left: 'leave', felt: 'feel', kept: 'keep', slept: 'sleep', sat: 'sit', stood: 'stand', fell: 'fall', fallen: 'fall', flew: 'fly', flown: 'fly',
  grew: 'grow', grown: 'grow', threw: 'throw', thrown: 'throw', drew: 'draw', drawn: 'draw', drank: 'drink', swam: 'swim', sang: 'sing', sung: 'sing',
  began: 'begin', begun: 'begin', rang: 'ring', brought: 'bring', bought: 'buy', caught: 'catch', taught: 'teach', built: 'build', sent: 'send', spent: 'spend',
  lost: 'lose', met: 'meet', paid: 'pay', heard: 'hear', held: 'hold', meant: 'mean', woke: 'wake', woken: 'wake', wore: 'wear', worn: 'wear',
  broke: 'break', broken: 'break', chose: 'choose', chosen: 'choose', rode: 'ride', ridden: 'ride', wrote: 'write', written: 'write', spoke: 'speak', spoken: 'speak',
  stole: 'steal', hid: 'hide', hidden: 'hide', shook: 'shake', forgot: 'forget', forgotten: 'forget', understood: 'understand', became: 'become', sold: 'sell',
  dug: 'dig', hung: 'hang', fed: 'feed', fought: 'fight', froze: 'freeze', frozen: 'freeze', blew: 'blow', blown: 'blow', tore: 'tear', torn: 'tear',
  laid: 'lay', dying: 'die', lying: 'lie', tying: 'tie', children: 'child', men: 'man', women: 'woman', feet: 'foot', teeth: 'tooth', mice: 'mouse', geese: 'goose',
  sank: 'sink', stuck: 'stick', swept: 'sweep', wept: 'weep', crept: 'creep', bent: 'bend', lent: 'lend', fled: 'flee',
}
/** -ed·-ing 를 떼면 안 되는 낱말(과거형·진행형이 아님). */
const ED_KEEP = new Set(['hundred', 'sacred', 'naked', 'wicked', 'kindred', 'bed', 'red', 'shed', 'sled', 'bred', 'shred', 'led', 'wed', 'need', 'seed', 'feed', 'speed', 'weed', 'bleed', 'deed', 'reed', 'greed', 'steed', 'breed', 'indeed', 'freed'])
const ING_KEEP = new Set(['evening', 'morning', 'during', 'ceiling', 'nothing', 'something', 'anything', 'everything', 'pudding', 'wedding', 'king', 'ring', 'sing', 'thing', 'wing', 'spring', 'string', 'swing', 'bring', 'sting', 'sling', 'cling', 'fling', 'darling', 'duckling', 'sibling', 'earring', 'ping', 'ding', 'ceiling', 'awning', 'lightning', 'icing', 'building', 'painting', 'drawing', 'feeling', 'meeting', 'clothing'])
// 명사로 굳은 -ing(building·painting·drawing·feeling·meeting·clothing)은 동사 원형과 묶지 않고 낱말 그대로 센다(묶으면 「build 를 알면 building 도 안다」가 된다 — 보수 쪽).
/** 앱 셈과 같은 -s·-es·-ies 후보(bookWordBases 그대로 — 기능어 기본형도 허용: hers→her). */
function sBases(w: string): string[] { return bookWordBases(w).slice(1) }
/** 묶기 후보: [낱말, 불규칙 기본형, -ies→y·-s·-es, -ied→y, -ed(e 꼴·떼기·겹자음), -ing(+e·떼기·겹자음)]. 새 규칙(-ed·-ing)은 기능어 기본형을 만들지 않는다(shed→she 방지). */
function groupCands(w: string): string[] {
  const out: string[] = [w]
  const add = (x: string, allowFw = false) => { if (x && x.length >= 2 && x !== w && (allowFw || !FW_ALL.has(x)) && !out.includes(x)) out.push(x) }
  const irr = IRREGULAR[w]
  if (irr) add(irr, true)
  if (w.endsWith('ies') && w.length > 4) add(`${w.slice(0, -3)}y`, true)
  if (w.endsWith('s') && w.length > 2) add(w.slice(0, -1), true)
  if (w.endsWith('es') && w.length > 3) add(w.slice(0, -2), true)
  if (w.endsWith('ied') && w.length > 4) add(`${w.slice(0, -3)}y`)
  if (w.endsWith('ed') && w.length > 3 && !ED_KEEP.has(w) && !w.endsWith('eed')) {
    const stem = w.slice(0, -2)
    add(w.slice(0, -1))
    if (stem.length >= 3 && /[aeiouy]/.test(stem)) add(stem)
    if (/([b-df-hj-np-tv-z])\1$/.test(stem)) add(stem.slice(0, -1))
  }
  if (w.endsWith('ing') && w.length > 4 && !ING_KEEP.has(w)) {
    const stem = w.slice(0, -3)
    if (/[aeiouy]/.test(stem)) { add(`${stem}e`); add(stem) }
    if (/([b-df-hj-np-tv-z])\1$/.test(stem)) add(stem.slice(0, -1))
  }
  return out
}
/** 앱 셈 후보(혼자 읽기 = bookWordBases · 읽어 주기 = -es·-s). */
const appAloneCands = (w: string) => bookWordBases(w)
const appAloudCands = (w: string) => { const o = [w]; if (w.endsWith('es')) o.push(w.slice(0, -2)); if (w.endsWith('s')) o.push(w.slice(0, -1)); return o }

type Mode = 'app' | 'group'
/** 혼자 읽기 토큰: 앱 = bookTokens 그대로. 묶기 = ’‘→' · 앞뒤 ' 떼기 · 끝 's 떼기 · 기능어 42 는 분모에만. */
function aloneTokens(pages: { text: string }[], mode: Mode): { counts: Record<string, number>; total: number } {
  if (mode === 'app') { const t = bookTokens({ pages } as never); return { counts: t.counts, total: t.totalTokens } }
  const counts: Record<string, number> = {}
  let total = 0
  for (const p of pages) for (const raw0 of p.text.toLowerCase().replace(APOS, "'").match(/[a-z']+/g) ?? []) {
    const raw = raw0.replace(/^'+|'+$/g, '')
    if (!raw) continue
    const word = raw.replace(/'s$/, '')
    total += 1
    if (!FW42.has(word)) counts[word] = (counts[word] ?? 0) + 1
  }
  return { counts, total }
}
/** 읽어 주기 토큰(read-aloud-fit tokens 와 같은 정규식 · 묶기는 ‘ 도 정규화 · 끝 's 후보 추가). 기능어 39 는 뺀다. */
function aloudTokens(pages: { text: string }[], mode: Mode): { counts: Record<string, number>; total: number } {
  const counts: Record<string, number> = {}
  let total = 0
  const re = mode === 'app' ? /[’']/g : /[’‘ʼ`´']/g
  for (const p of pages) for (const w of p.text.toLowerCase().replace(re, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? []) {
    if (FW39.has(w)) continue
    total += 1
    counts[w] = (counts[w] ?? 0) + 1
  }
  return { counts, total }
}
const aloudGroupCands = (w: string) => { const base = w.replace(/'s$/, ''); const o = groupCands(base); if (base !== w) o.unshift(w); return [...new Set(o)] }

// ── 코스 차례(12차와 같음) ──
const rel = await db.from('play_bundle_releases').select('bundle_id').eq('channel', 'default').single()
if (rel.error) throw new Error(rel.error.message)
const one = (await db.from('play_content_bundles').select('manifest').eq('id', rel.data.bundle_id).single()).data!.manifest as Manifest
const steps: Step[] = []
manifestSteps([one, buildLetterIsland() as unknown as Manifest, buildPhonicsIsland() as unknown as Manifest], steps, new Set<string>(), { v: 0 })
{ const learned = new Set(steps.at(-1)!.learned); const unitNo = { v: steps.at(-1)!.unitNo }; planSteps(steps, learned, unitNo) }
const islandEnd = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`island${i}`, steps.filter((s) => s.island === i).at(-1)?.learned.length ?? null]))
const check = islandEnd.island1 === 74 && islandEnd.island2 === 247 && islandEnd.island3 === 498 && islandEnd.island4 === 847 && islandEnd.island5 === 1222 && islandEnd.island6 === 1597 && steps.length === 905
if (!check) throw new Error(`코스 차례가 12차와 다르다 ${JSON.stringify(islandEnd)} · ${steps.length}`)
const lastIsl3 = steps.filter((s) => s.island <= 3).at(-1)!.n
const LAST = steps.length
const courseFinal = new Set(steps.at(-1)!.learned)
/** 배운 낱말 → 처음 배운 코스 번호 */
const baseLearnedAt = new Map<string, number>()
for (const s of steps) for (const w of s.newWords) if (!baseLearnedAt.has(w)) baseLearnedAt.set(w, s.n)

// 넣을 자리 = 섬 3~5 가르치는 유닛(되짚기 제외) · 유닛 끝 코스
const unitKind = new Map(CURRICULUM_UNITS.map((u) => [u.id, u]))
type Slot = { unit: string; title: string; focus: string; island: number; unitInIsland: number; lastN: number; firstN: number }
const slotUnits: Slot[] = []
const reviewUnits: string[] = []
for (const s of steps) {
  if (s.island < 3 || s.island > 5) continue
  const plan = unitKind.get(s.unit)
  if (!plan) throw new Error(`계획에 없는 유닛 ${s.unit}`)
  if (plan.kind === 'review') { if (!reviewUnits.includes(s.unit)) reviewUnits.push(s.unit); continue }
  const cur = slotUnits.find((x) => x.unit === s.unit)
  if (cur) cur.lastN = Math.max(cur.lastN, s.n)
  else slotUnits.push({ unit: s.unit, title: plan.title, focus: plan.focus, island: s.island, unitInIsland: s.unitInIsland, lastN: s.n, firstN: s.n })
}
const PER_UNIT = 4
const U = slotUnits.length
/** i 번째(0부터) 낱말의 유닛 — 앞 유닛부터 넷씩. 4×U 를 넘으면 다섯째·여섯째…를 앞 유닛부터 하나씩 돌려 넣는다. */
const unitOfIndex = (i: number) => i < PER_UNIT * U ? Math.floor(i / PER_UNIT) : (i - PER_UNIT * U) % U

// ── 책 ──
const loadedAll = await loadBooks()
// 16차: 이름·빈도 순위·300 기준은 15차 575권(listen-threshold.json books_rows)으로 고정 — 그 뒤 열린 책은 평가에만 넣는다
const r15Ids = new Set((JSON.parse(fs.readFileSync(val('r15')!, 'utf8')) as { books_rows: { id: string }[] }).books_rows.map((r) => r.id))
const loaded = { books: loadedAll.books.filter((b) => r15Ids.has(b.id)), noText: loadedAll.noText }
if (loaded.books.length !== r15Ids.size) throw new Error(`15차 575권 중 쪽 글이 없어진 책 ${r15Ids.size - loaded.books.length}`)
const newBooks = loadedAll.books.filter((b) => !r15Ids.has(b.id))
const stock = await loadStockBooks(db)
const usageOf = new Map(stock.map((b) => [b.bookId, b.usage]))
const seaUsage = (id: string) => usesOpenSea(usageOf.get(id) ?? null)

type Entry = { w: string; c: number; cands: string[] }
type Prep = { b: FitBook; alone: { entries: Entry[]; total: number }; aloud: { entries: Entry[]; total: number }; premeet: string[] }
function prep(b: FitBook, mode: Mode): Prep {
  const a = aloneTokens(b.pages, mode), r = aloudTokens(b.pages, mode)
  return {
    b,
    alone: { total: a.total, entries: Object.entries(a.counts).map(([w, c]) => ({ w, c, cands: mode === 'app' ? appAloneCands(w) : groupCands(w) })) },
    aloud: { total: r.total, entries: Object.entries(r.counts).map(([w, c]) => ({ w, c, cands: mode === 'app' ? appAloudCands(w) : aloudGroupCands(w) })) },
    premeet: [...new Set(b.premeet.map((w) => w.toLowerCase()))],
  }
}
const prepsApp = loaded.books.map((b) => prep(b, 'app'))
const prepsGroup = loaded.books.map((b) => prep(b, 'group'))
const prepsAll = loadedAll.books.map((b) => prep(b, 'group'))

/** 낱말이 알려지는 코스(없으면 Infinity). 혼자 읽기 묶기 셈은 기능어 42 를 처음부터 앎(0)으로 — 불규칙 기본형 do·have·be 용. */
type LearnedAt = (w: string) => number
function makeLearnedAt(added: string[], fwKnown: boolean, known0?: ReadonlySet<string>): LearnedAt {
  const extra = new Map<string, number>()
  added.forEach((w, i) => { const n = slotUnits[unitOfIndex(i)].lastN; const cur = baseLearnedAt.get(w); if (cur === undefined || cur > n) if (!extra.has(w) || extra.get(w)! > n) extra.set(w, n) })
  return (w: string) => ((fwKnown && FW42.has(w)) || known0?.has(w) ? 0 : Math.min(baseLearnedAt.get(w) ?? Infinity, extra.get(w) ?? Infinity))
}
const covOf = (unknown: number, total: number) => total <= 0 ? 1 : Math.min(1, Math.max(0, 1 - Math.min(unknown, total) / total))
/** 혼자 읽기 98% 가 처음 되는 코스(1..LAST) — 앱 bookCoverage 와 같은 식(모르는 토큰 질량 / 전체 토큰). */
function firstAlone(p: Prep, la: LearnedAt): number | null {
  const ks = p.alone.entries.map((e) => ({ k: Math.min(...e.cands.map(la)), c: e.c })).sort((a, b) => a.k - b.k)
  const total = p.alone.total
  let unknown = ks.reduce((a, x) => a + x.c, 0), i = 0
  const at = (n: number) => { while (i < ks.length && ks[i].k <= n) { unknown -= ks[i].c; i++ } return covOf(unknown, total) >= COVERAGE.independent }
  if (at(1)) return 1
  for (const x of ks) { if (x.k <= 1 || x.k > LAST) continue; if (at(x.k)) return x.k }
  return null
}
/** 섬 1~3 읽어 주기 95%(readAloudChoice eligible 과 같은 식) 가 처음 되는 코스(1..lastIsl3). */
function firstAloud(p: Prep, la: LearnedAt): number | null {
  const { entries, total } = p.aloud
  if (!total) return null
  const ks = entries.map((e) => Math.min(...e.cands.map(la)))
  const pk = p.premeet.map((w) => la(w))
  const order = ks.map((k, i) => i).sort((a, b) => ks[a] - ks[b])
  const events = [...new Set([1, ...ks, ...pk].filter((k) => k >= 1 && k <= lastIsl3))].sort((a, b) => a - b)
  let known = 0, oi = 0
  for (const n of events) {
    while (oi < order.length && ks[order[oi]] <= n) { known += entries[order[oi]].c; oi++ }
    const ratio = known / total
    if (ratio < 0.8) continue
    if (ratio >= 0.95) return n
    const gains = p.premeet.map((w, j) => ({ w, j })).filter((x) => !(pk[x.j] <= n))
      .map(({ w }) => ({ w, covers: entries.reduce((a, e, i) => a + (ks[i] > n && e.cands.includes(w) ? e.c : 0), 0) }))
      .filter((g) => g.covers > 0).sort((a, b) => b.covers - a.covers || a.w.localeCompare(b.w))
    let k = known, used = 0
    for (const g of gains) { if (k / total >= 0.95) break; k += g.covers; used++ }
    if (k / total >= 0.95 && used <= 3) return n
  }
  return null
}
const islandOfN = (n: number) => steps[n - 1].island

type BookRes = { id: string; aloud: number | null; alone: number | null; open: number | null; island: number | null; sea: boolean }
function evalBooks(P: Prep[], la: LearnedAt, laAloud: LearnedAt): BookRes[] {
  return P.map((p) => {
    const aloud = firstAloud(p, laAloud)
    const alone = firstAlone(p, la)
    const open = [aloud, alone].filter((x): x is number => x != null).sort((a, b) => a - b)[0] ?? null
    return { id: p.b.id, aloud, alone, open, island: open ? islandOfN(open) : null, sea: alone != null && seaUsage(p.b.id) }
  })
}
const BAND_ROWS = BANDS.map((d) => ({ key: d.key, label: d.label, min: d.min, islands: d.islands }))
function summarize(rs: BookRes[]) {
  const byIsland = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`island${i}`, rs.filter((r) => r.island === i).length]))
  const never = rs.filter((r) => r.open == null).length
  const bands = BAND_ROWS.map((d) => {
    const have = d.key === 'ra_sea' ? rs.filter((r) => r.sea).length : rs.filter((r) => r.island != null && d.islands.includes(r.island)).length
    return { key: d.key, min: d.min, have, met: have >= d.min, short: Math.max(0, d.min - have) }
  })
  const seaAnyOpen = rs.filter((r) => r.open != null && seaUsage(r.id)).length
  return { byIsland: { ...byIsland, never }, bands, allMet: bands.every((b) => b.met), seaAnyOpen }
}

// ── 1) 12차 원래 셈(앱 함수 그대로) + 엔진 앱 모드 대조 ──
const orig: BookRes[] = loaded.books.map((b) => {
  const aloudS = firstTrue(steps, 1, lastIsl3, (s) => readAloudChoice(b.pages, s.learned, b.premeet).eligible)
  const aloneS = firstTrue(steps, 1, LAST, (s) => bookCoverage(b, s.learned, now) >= COVERAGE.independent)
  const open = [aloudS?.n, aloneS?.n].filter((x): x is number => x != null).sort((a, b) => a - b)[0] ?? null
  return { id: b.id, aloud: aloudS?.n ?? null, alone: aloneS?.n ?? null, open, island: open ? islandOfN(open) : null, sea: aloneS != null && seaUsage(b.id) }
})
const laApp = makeLearnedAt([], false)
const engApp = evalBooks(prepsApp, laApp, laApp)
const mismatch = engApp.filter((r, i) => r.aloud !== orig[i].aloud || r.alone !== orig[i].alone)
if (mismatch.length) throw new Error(`엔진(앱 셈 모드)이 앱 함수와 다르다 ${mismatch.length}권 — 예 ${JSON.stringify(mismatch.slice(0, 3))} vs ${JSON.stringify(mismatch.slice(0, 3).map((m) => orig.find((o) => o.id === m.id)))}`)
const origSum = summarize(orig)
const r12 = { island1: 48, island2: 1, island3: 6, island4: 2, island5: 0, island6: 0, never: 518 }
const sameAsR12 = Object.entries(r12).every(([k, v]) => (origSum.byIsland as Record<string, number>)[k] === v)
if (!sameAsR12) throw new Error(`12차 원래 셈과 다르다 ${JSON.stringify(origSum.byIsland)}`)
// 12차 결과 파일(--r12 reviews/r12/course-fit-isl456.json)과 책 집합·책별 첫 코스 대조
const r12Check = val('r12') ? (() => {
  const j = JSON.parse(fs.readFileSync(val('r12')!, 'utf8')) as { rows: { id: string; open: { n: number } | null }[]; no_page_text: unknown[] }
  const m = new Map(j.rows.map((r) => [r.id, r.open?.n ?? null]))
  return { same_ids: j.rows.length === orig.length && orig.every((r) => m.has(r.id)), open_diff: orig.filter((r) => m.get(r.id) !== r.open).length, r12_no_page_text: j.no_page_text.length }
})() : null
if (r12Check && (!r12Check.same_ids || r12Check.open_diff)) throw new Error(`12차 책 집합·첫 코스와 다르다 ${JSON.stringify(r12Check)}`)

// ── 2) 빈도표(묶기 셈 · 혼자 읽기 토큰) ──
const attested = new Set<string>()
for (const p of prepsGroup) { for (const e of p.alone.entries) attested.add(e.w); for (const e of p.aloud.entries) attested.add(e.w) }
const lowerSeen = new Set<string>()
for (const b of loaded.books) for (const p of b.pages) for (const m of p.text.replace(APOS, "'").matchAll(/[A-Za-z']+/g)) {
  const key = m[0].toLowerCase().replace(/^'+|'+$/g, '').replace(/'s$/, '')
  // I'm·I'll·I've·I'd 는 I 때문에 늘 대문자 — 고유명사가 아니다. Mr·Mrs·Ms·Dr 도 호칭이라 고유명사로 보지 않는다.
  if (/^'*[a-z]/.test(m[0]) || /^i'/.test(key) || TITLES.has(key)) lowerSeen.add(key)
}
const isCourse = (w: string) => groupCands(w).some((c) => courseFinal.has(c) || FW42.has(c))
/** 묶음 열쇠 = 불규칙 기본형 → 말뭉치에 실제로 나오는 규칙 기본형(후보 차례대로) → 낱말 그대로. */
function keyOf(w: string): string {
  if (IRREGULAR[w]) return IRREGULAR[w]
  if (KEY_KEEP.has(w)) return w
  for (const c of groupCands(w).slice(1)) if (attested.has(c)) return c
  return w
}
type Freq = { key: string; tokens: number; books: number; forms: Record<string, number>; proper: boolean }
const freqMap = new Map<string, { tokens: number; books: Set<string>; forms: Record<string, number>; anyLower: boolean }>()
let courseTokens = 0, fwTokens = 0, allTokens = 0
for (const p of prepsGroup) {
  allTokens += p.alone.total
  fwTokens += p.alone.total - p.alone.entries.reduce((a, e) => a + e.c, 0)
  for (const e of p.alone.entries) {
    if (isCourse(e.w)) { courseTokens += e.c; continue }
    const k = keyOf(e.w)
    const f = freqMap.get(k) ?? { tokens: 0, books: new Set<string>(), forms: {}, anyLower: false }
    f.tokens += e.c; f.books.add(p.b.id); f.forms[e.w] = (f.forms[e.w] ?? 0) + e.c
    if (lowerSeen.has(e.w)) f.anyLower = true
    freqMap.set(k, f)
  }
}
const freqAll: Freq[] = [...freqMap].map(([key, f]) => ({ key, tokens: f.tokens, books: f.books.size, forms: f.forms, proper: !f.anyLower }))
  .sort((a, b) => b.tokens - a.tokens || b.books - a.books || a.key.localeCompare(b.key))
const ranked = freqAll.filter((f) => !f.proper && f.key.length >= 2)
const rankedDf = [...ranked].sort((a, b) => b.books - a.books || b.tokens - a.tokens || a.key.localeCompare(b.key))
const properTop = freqAll.filter((f) => f.proper).slice(0, 30)

// ── 3) 묶음 셈 ──
function scenario(words: string[], known0?: ReadonlySet<string>) {
  const la = makeLearnedAt(words, true, known0), laA = makeLearnedAt(words, false, known0)
  return evalBooks(prepsGroup, la, laA)
}
const group0 = scenario([])
const group0Sum = summarize(group0)
const PROPER = new Set(freqAll.filter((f) => f.proper).flatMap((f) => [f.key, ...Object.keys(f.forms)]))

// ════════════════ 15차 ════════════════
// 14차 순위 위 300 재현(--r14)
const r14Top = val('r14') ? (JSON.parse(fs.readFileSync(val('r14')!, 'utf8')) as { freq_top300: { word: string }[] }).freq_top300.map((f) => f.word) : null
if (r14Top && r14Top.join('|') !== ranked.slice(0, 300).map((f) => f.key).join('|')) throw new Error('14차 빈도 위 300 과 다르다')

// ── 가) 사전 ──
const dict = new Set<string>()
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('shared_dictionary').select('word,archived').order('word').range(from, from + 999)
  if (error) throw new Error(error.message)
  for (const r of data ?? []) if (r.archived !== true && r.word) dict.add(String(r.word).toLowerCase().replace(APOS, "'"))
  if (!data || data.length < 1000) break
}
const vesBases = (k: string) => (k.endsWith('ves') && k.length > 4 ? [`${k.slice(0, -3)}f`, `${k.slice(0, -3)}fe`] : [])
const inDict = (k: string) => dict.has(k) || courseFinal.has(k) || FW_ALL.has(k) || [...sBases(k), ...vesBases(k)].some((b) => dict.has(b) || courseFinal.has(b))

// ── 가) 자리별 대소문자 ──
type Cap = { midCap: number; midLower: number; initCap: number; initLower: number; caps: number; total: number; books: Set<string>; ctx: string[]; forms: Set<string> }
const capMap = new Map<string, Cap>()
for (const b of loaded.books) for (const p of b.pages) {
  const t = p.text.replace(APOS, "'").replace(/[“”«»„]/g, '"')
  for (const m of t.matchAll(/[A-Za-z']+/g)) {
    const raw0 = m[0], idx = m.index!
    const raw = raw0.replace(/^'+|'+$/g, '')
    if (!raw || !/^[A-Za-z]/.test(raw)) continue
    const key = raw.toLowerCase().replace(/'s$/, '')
    // 문장 처음 = 쪽 처음 · 줄 처음 · . ! ? … : 뒤 · 여는 따옴표 바로 뒤(대사 첫 낱말)
    let initial = raw0.startsWith("'") || t[idx - 1] === '"'
    let j = idx - 1, nl = false
    while (j >= 0 && /[\s"'(\[{*_]/.test(t[j])) { if (t[j] === '\n') nl = true; j-- }
    if (j < 0 || nl || /[.!?…:]/.test(t[j])) initial = true
    const c = capMap.get(key) ?? { midCap: 0, midLower: 0, initCap: 0, initLower: 0, caps: 0, total: 0, books: new Set<string>(), ctx: [], forms: new Set<string>() }
    c.total++; c.books.add(b.id); c.forms.add(raw)
    const isUp = /^[A-Z]/.test(raw)
    if (raw.length >= 2 && raw === raw.toUpperCase()) c.caps++
    else if (initial) { if (isUp) c.initCap++; else c.initLower++ }
    else { if (isUp) c.midCap++; else c.midLower++ }
    if (isUp && c.ctx.length < 2) c.ctx.push(`${b.title.replace(/ ★$/, '')}: …${t.slice(Math.max(0, idx - 45), idx + raw.length + 35).replace(/\s+/g, ' ')}…`)
    capMap.set(key, c)
  }
}

// ── 가) 거르기 표(규칙에 잡혔지만 이름이 아닌 것 · 사전에 있지만 이름으로 두는 것) ──
const DAYS_MONTHS = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'])
const I_FORMS = new Set(['i', "i'm", "i'll", "i've", "i'd"])
/** 감탄·소리 흉내·말버릇(사전에 없고 대문자로만 나와도 이름이 아님 — 그대로 모르는 낱말로 센다). 첫 실행의 후보 목록을 눈으로 보고 정함. */
const NOT_NAME = new Set<string>(['ouch', 'oho', 'phew', 'eek', 'ugh', 'yuck', 'aww', 'eish', 'oops', 'pah', 'uff', 'yho', 'vroom', 'splish', 'splash', 'hiee', 'whaaat', 'ayo', 'arre', 'blech', 'atishoo', 'aargh', 'aaagh', 'badaboom', 'bahahahaha', 'whee', 'wheee', 'yay', 'yippee', 'hooray', 'huh', 'aha', 'ahem', 'boohoooo', 'beepity', 'bippity', 'boppity', 'pii', 'tra', 'gra', 'ahh', 'ahhh', 'oho', 'aiyye', 'aiyyyye', 'uh', 'um', 'er', 'ooh', 'oooh', 'yo', 'hey'])
/** 소리 흉내 꼴 — 같은 글자 셋 이상(Whaaat·Grrrr) 또는 모음 없음(Shh·Hmm·Psst·Brr) */
const looksInterj = (k: string) => NOT_NAME.has(k) || /([a-z])\1\1/.test(k) || !/[aeiouy]/.test(k)
/** 나라·대륙·도시·언어·국적 — 사전에 있어도 이름(고유명사)으로 둔다(가르칠 낱말이 아니라 그림·소리로 넘길 말 · 사용자 판단 요청 항목). */
const PLACE_LANG = new Set(['india', 'china', 'africa', 'america', 'england', 'english', 'kenya', 'uganda', 'ghana', 'nigeria', 'ethiopia', 'tanzania', 'rwanda', 'zambia', 'malawi', 'south', 'japan', 'korea', 'france', 'french', 'spain', 'spanish', 'hindi', 'kannada', 'tamil', 'bengali', 'marathi', 'telugu', 'urdu', 'nepal', 'bangladesh', 'pakistan', 'sri', 'lanka', 'delhi', 'mumbai', 'bangalore', 'bengaluru', 'kolkata', 'chennai', 'africans', 'african', 'indian', 'indians', 'chinese', 'american', 'europe', 'asia', 'australia', 'mexico', 'brazil', 'egypt', 'london', 'paris', 'isizulu', 'isixhosa', 'zulu', 'xhosa', 'swahili', 'kiswahili', 'sesotho', 'setswana', 'afrikaans', 'thailand', 'thai', 'cambodia', 'khmer', 'laos', 'lao', 'vietnam', 'myanmar', 'germany', 'german', 'italy', 'canada', 'arabic', 'odisha', 'kerala', 'assam', 'goa', 'bihar', 'rajasthan', 'gujarat', 'punjab', 'himalayas', 'ganga', 'nile', 'kilimanjaro', 'earth', 'mars', 'jupiter', 'saturn', 'venus', 'mercury', 'neptune', 'uranus', 'pluto'])
// 행성(Earth·Mars 등)은 사전 낱말이지만 대문자 고유명사 — 문장 가운데 늘 대문자일 때만 이름으로 둔다(earth 가 소문자로 나오면 낱말).

type NameRow = { key: string; tokens: number; books: number; midCap: number; initCap: number; caps: number; where: 'mid' | 'initial_only'; reason: string; forms: string[] }
const nameRows: NameRow[] = [], filtered: (NameRow & { verdict: 'word' | 'name' })[] = [], dictCapMid: { key: string; tokens: number; books: number; midCap: number }[] = []
for (const [key, c] of capMap) {
  if (key.length < 2 && key !== 'i') continue
  const anyLower = c.midLower + c.initLower > 0
  if (anyLower) continue
  const where: 'mid' | 'initial_only' | null = c.midCap > 0 ? 'mid' : c.initCap > 0 ? 'initial_only' : null
  if (!where) continue // 모두 대문자(STOP)로만 나옴 — 증거 없음
  const row: NameRow = { key, tokens: c.total, books: c.books.size, midCap: c.midCap, initCap: c.initCap, caps: c.caps, where, reason: '', forms: [...c.forms].slice(0, 4) }
  const d = inDict(key)
  if (I_FORMS.has(key)) { filtered.push({ ...row, reason: 'I 꼴(늘 대문자인 대명사)', verdict: 'word' }); continue }
  if (TITLES.has(key)) { filtered.push({ ...row, reason: '호칭 Mr·Mrs·Ms·Dr', verdict: 'word' }); continue }
  if (DAYS_MONTHS.has(key)) { filtered.push({ ...row, reason: '요일·달 — 가르칠 낱말', verdict: 'word' }); continue }
  if (looksInterj(key)) { filtered.push({ ...row, reason: '감탄·소리 흉내·말버릇 — 사전에 없지만 이름 아님', verdict: 'word' }); continue }
  if (PLACE_LANG.has(key) && where === 'mid') { const r = { ...row, reason: d ? '나라·지명·언어·행성(사전에 있음) — 이름으로 둠' : '나라·지명·언어(사전에 없음) — 이름' }; if (d) filtered.push({ ...r, verdict: 'name' }); nameRows.push(r); continue }
  if (d) { if (where === 'mid') dictCapMid.push({ key, tokens: c.total, books: c.books.size, midCap: c.midCap }); continue }
  nameRows.push({ ...row, reason: where === 'mid' ? '규칙' : '문장 처음에만 · 사전에 없음' })
}
nameRows.sort((a, b) => b.tokens - a.tokens || a.key.localeCompare(b.key))
dictCapMid.sort((a, b) => b.tokens - a.tokens || a.key.localeCompare(b.key))
filtered.sort((a, b) => b.tokens - a.tokens || a.key.localeCompare(b.key))
const NAMES = new Set(nameRows.map((r) => r.key))
const nameTokens = nameRows.reduce((a, r) => a + r.tokens, 0)
/** 결정적 표본(FNV-1a 해시 순) — 시계·난수 없이 */
const fnv = (s: string) => { let h = 0x811c9dc5; for (const ch of s) { h ^= ch.codePointAt(0)!; h = Math.imul(h, 0x01000193) >>> 0 } return h }
const sample30 = [...nameRows].sort((a, b) => fnv(a.key) - fnv(b.key) || a.key.localeCompare(b.key)).slice(0, 30).map((r) => ({ ...r, ctx: capMap.get(r.key)!.ctx }))
const sampleTop = nameRows.slice(0, 60).map((r) => ({ ...r, ctx: capMap.get(r.key)!.ctx.slice(0, 1) }))
const r14ProperNotName = freqAll.filter((f) => f.proper && !Object.keys(f.forms).some((w) => NAMES.has(w))).map((f) => [f.key, f.tokens, f.books])
const newNotR14Proper = nameRows.filter((r) => !freqAll.some((f) => f.proper && Object.keys(f.forms).includes(r.key))).map((r) => [r.key, r.tokens, r.books])

// ── 나) 300 = 14차 순위에서 이름 뺀 빈도 순 ──
const isNameFreq = (f: Freq) => Object.keys(f.forms).every((w) => NAMES.has(w)) || NAMES.has(f.key)
const ranked15 = ranked.filter((f) => !isNameFreq(f))
const words300 = ranked15.slice(0, 300)
const r14w = new Set(ranked.slice(0, 300).map((f) => f.key)), r15w = new Set(words300.map((f) => f.key))
const diff300 = { removed_from_r14: ranked.slice(0, 300).filter((f) => !r15w.has(f.key)).map((f) => f.key), added_in_r15: words300.filter((f) => !r14w.has(f.key)).map((f) => [f.key, f.tokens, f.books]) }
const placement15 = slotUnits.map((u) => ({ unit: u.unit, island: u.island, unitInIsland: u.unitInIsland, title: u.title, words: [] as string[] }))
words300.forEach((f, i) => placement15[unitOfIndex(i)].words.push(f.key))

const isl4Start = steps.find((s) => s.island === 4)!.n
/** 혼자 읽기 셈(모르는 토큰 질량 / 전체 · 기능어 42 는 분모에만)으로 thr 가 처음 되는 코스(start..LAST). */
function firstCov(p: Prep, la: LearnedAt, thr: number, start: number): number | null {
  const ks = p.alone.entries.map((e) => ({ k: Math.min(...e.cands.map(la)), c: e.c })).sort((a, b) => a.k - b.k)
  let unknown = ks.reduce((a, x) => a + x.c, 0), i = 0
  const at = (n: number) => { while (i < ks.length && ks[i].k <= n) { unknown -= ks[i].c; i++ } return covOf(unknown, p.alone.total) >= thr }
  if (at(start)) return start
  for (const x of ks) { if (x.k <= start || x.k > LAST) continue; if (at(x.k)) return x.k }
  return null
}
const narrState = new Map(stock.map((s) => [s.bookId, s.narration]))
const narratedNow = new Set(loadedAll.books.filter((b) => narrationComplete(narrState.get(b.id) ?? null)).map((b) => b.id))
const allIds = new Set(loadedAll.books.map((b) => b.id))

// ════════════════ 16차 ════════════════
import { createHash } from 'node:crypto'

// 15차 300 재현(--r15 reviews/r15/listen-threshold.json 의 words300)
const r15Words = words300.map((f) => f.key)
if (val('r15')) {
  const j = JSON.parse(fs.readFileSync(val('r15')!, 'utf8')) as { words300: { word: string }[] }
  if (j.words300.map((w) => w.word).join('|') !== r15Words.join('|')) throw new Error('15차 300 과 다르다')
}
const FLAG = ['maya', 'bonda', 'kota', 'poori', 'doof', 'hatchu', 'princess', 'sniffle', 'sandy', 'handshape', 'gram', 'kg', 'la', 'tamarind', 'bo', 'fabric', 'gms', 'pht', 'tock', 'mielie']
for (const w of FLAG) if (!r15Words.includes(w)) throw new Error(`✱ ${w} 가 15차 300 에 없다`)
const rankOf = new Map(ranked15.map((f, i) => [f.key, i + 1]))
const freqOf = new Map(ranked15.map((f) => [f.key, f]))

const KIND_KO: Readonly<Record<string, string>> = { P: '그림 카드 고르기', A: '동작 고르기·따라 하기', S: '문장 속 듣고 고르기', R: '따라 말하기 + 짝 잇기', C: '두 장면 비교', F: '가족·부름말 이름표', N: '소리 흉내 잇기' }
const PATTERNS: Readonly<Record<string, { ko: string; spelled: RegExp } | null>> = { // phonics-island.ts PATTERNS 사본(14차 frequent-words.mts 와 같음)
  'i3-l11-u1': { ko: 'sh 소리', spelled: /sh/ }, 'i3-l11-u2': { ko: 'ch 소리', spelled: /ch/ }, 'i3-l11-u3': { ko: 'th 소리', spelled: /th/ },
  'i3-l11-u4': null, 'i3-l11-u5': { ko: 'k 소리', spelled: /(ck|^c[aou]|^k)/ },
  'i3-l12-u1': { ko: 'ng·nk 소리', spelled: /n[gk]/ }, 'i3-l12-u2': { ko: 'l 이어 소리', spelled: /^(bl|cl|fl|gl|pl|sl)/ }, 'i3-l12-u3': { ko: 'r 이어 소리', spelled: /^(br|cr|dr|fr|gr|pr|tr)/ },
  'i3-l12-u4': { ko: 's 이어 소리', spelled: /^(sk|sc|sm|sn|sp|st|sw)/ }, 'i3-l12-u5': { ko: '끝 이어 소리', spelled: /(nd|nt|mp|st|lk|ft)s?$/ },
  'i3-l13-u1': { ko: 'a_e 소리', spelled: /a[^aeiouy]e$/ }, 'i3-l13-u2': { ko: 'i_e 소리', spelled: /i[^aeiouy]e$/ }, 'i3-l13-u3': { ko: 'o_e 소리', spelled: /o[^aeiouy]e$/ },
  'i3-l13-u4': { ko: 'u_e·e_e 소리', spelled: /[ue][^aeiouy]e$/ }, 'i3-l13-u5': null,
  'i3-l14-u1': { ko: 'ai·ay 소리', spelled: /(ai|ay)/ }, 'i3-l14-u2': { ko: 'ee·ea 소리', spelled: /(ee|ea)/ }, 'i3-l14-u3': { ko: '긴 o 소리', spelled: /(oa|ow|o$|old|o[^aeiouy]e)/ },
  'i3-l14-u4': { ko: 'oo·ew 소리', spelled: /(oo|ew|ui)/ }, 'i3-l14-u5': { ko: 'ou·ow 소리', spelled: /(ou|ow)/ },
  'i3-l15-u1': { ko: 'ar 소리', spelled: /ar/ }, 'i3-l15-u2': { ko: 'or 소리', spelled: /(or|oar|our)/ }, 'i3-l15-u3': { ko: 'er·ir·ur 소리', spelled: /(er|ir|ur)/ },
  'i3-l15-u4': { ko: 'oi·aw·al 소리', spelled: /(oi|oy|aw|au|al)/ }, 'i3-l15-u5': { ko: '끝 y 소리', spelled: /y$/ },
}

/** 낱말(묶음 열쇠)이 나온 책 문장 — 책마다 하나, n 권까지 */
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function ctxOf(key: string, n: number): string[] {
  const f = freqOf.get(key)
  const forms = f ? Object.keys(f.forms) : [key]
  const re = new RegExp(`(^|[^A-Za-z'])(${forms.map(esc).join('|')})('s)?(?![A-Za-z'])`, 'i')
  const out: string[] = []
  for (const b of loaded.books) {
    if (out.length >= n) break
    for (const p of b.pages) {
      const t = p.text.replace(APOS, "'").replace(/\s+/g, ' ')
      const m = re.exec(t)
      if (!m) continue
      const at = m.index + m[1].length
      out.push(`${b.title.replace(/ ★$/, '')}: …${t.slice(Math.max(0, at - 50), at + m[2].length + 40)}…`)
      break
    }
  }
  return out
}
function detail(key: string, nCtx: number) {
  const f = freqOf.get(key)!
  const c = capMap.get(key)
  const isl3Pat = Object.entries(PATTERNS).filter(([, p]) => p && p.spelled.test(key)).map(([u]) => u)
  return { rank: rankOf.get(key), key, tokens: f.tokens, books: f.books, forms: f.forms, in_dict: inDict(key), cap: c ? { midCap: c.midCap, midLower: c.midLower, initCap: c.initCap, initLower: c.initLower } : null, phonics_units: isl3Pat, ctx: ctxOf(key, nCtx) }
}

if (val('explore')) {
  fs.writeFileSync(val('explore')!, JSON.stringify({
    made_with: 'frequent-300-final.mts --explore', now: now.toISOString(),
    flagged: FLAG.map((w) => ({ ...detail(w, 4), slot: r15Words.indexOf(w), unit: slotUnits[unitOfIndex(r15Words.indexOf(w))].unit })),
    candidates: ranked15.slice(300, 420).map((f) => detail(f.key, 2)),
  }, null, 1) + '\n')
  console.log('explore 씀')
  process.exit(0)
}

// ── 15차 형식표(계획 문서 「15차」 절)를 읽는다 ──
const planMd = fs.readFileSync(val('plan')!, 'utf8')
const sec15 = planMd.slice(planMd.indexOf('## 15차'), planMd.indexOf('### 이 결정 셋과 함께 볼 수(15차)'))
const kind15 = new Map<string, string>()
const order15: string[] = []
for (const line of sec15.split(/\r?\n/)) {
  const m = /^\| (\d)-(\d+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/.exec(line)
  if (!m) continue
  for (const part of m[4].trim().split(' · ')) {
    const pm = /^(.+?)(✱)? ([PASRCFN])$/.exec(part.trim())
    if (!pm) throw new Error(`15차 형식 칸을 못 읽음: ${part}`)
    kind15.set(pm[1], pm[3]); order15.push(pm[1])
  }
}
if (order15.join('|') !== r15Words.join('|')) throw new Error(`15차 형식표 낱말 차례가 15차 300 과 다르다(${order15.length})`)

// ── 판정 파일 ──
type Verdict = { word: string; action: 'replace' | 'keep'; group: string; why: string; to?: string; kind?: string; to_why?: string }
const decide = JSON.parse(fs.readFileSync(val('decide')!, 'utf8')) as { verdicts: Verdict[] }
if (decide.verdicts.map((v) => v.word).sort().join('|') !== [...FLAG].sort().join('|')) throw new Error('판정 파일이 ✱ 20 과 다르다')
const finalWords = [...r15Words]
const replacedFrom = new Map<string, string>()
const kindFinal = new Map(kind15)
for (const v of decide.verdicts) {
  if (v.action !== 'replace') continue
  if (!v.to || !v.kind || !KIND_KO[v.kind]) throw new Error(`대체 칸 빠짐 ${v.word}`)
  const r = rankOf.get(v.to)
  if (r == null || r <= 300) throw new Error(`대체 ${v.to} 는 빈도 301위 밖(이름·코스·기능어이거나 300 안) — ${r}`)
  if (finalWords.includes(v.to)) throw new Error(`대체 ${v.to} 겹침`)
  finalWords[finalWords.indexOf(v.word)] = v.to
  replacedFrom.set(v.to, v.word); kindFinal.set(v.to, v.kind)
}

// ── 재고 셈(15차 sum15 와 같은 식 · 낱말 목록을 바꿔 가며) ──
type LRes = { id: string; aloud: number | null; alone: number | null; listen: number | null; open: number | null; island: number | null; via: 'aloud' | 'alone' | 'listen' | null; sea: boolean; seaListen: boolean }
function sum15(rs: LRes[]) {
  const byIsland = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`island${i}`, rs.filter((r) => r.island === i).length]))
  const never = rs.filter((r) => r.open == null).length
  const bands = BAND_ROWS.map((d) => {
    const have = d.key === 'ra_sea' ? rs.filter((r) => r.seaListen).length : rs.filter((r) => r.island != null && d.islands.includes(r.island)).length
    return { key: d.key, min: d.min, have, met: have >= d.min, short: Math.max(0, d.min - have) }
  })
  return { byIsland: { ...byIsland, never } as Record<string, number>, bands, via_listen: rs.filter((r) => r.via === 'listen').length }
}
function evalList(words: string[], P: Prep[] = prepsAll) {
  const la = makeLearnedAt(words, true, NAMES), laA = makeLearnedAt(words, false, NAMES)
  const base = evalBooks(P, la, laA)
  const run = (thr: number | null, narr: ReadonlySet<string>) => sum15(P.map((p, i) => {
    const b = base[i]
    const listen = thr != null && narr.has(p.b.id) ? firstCov(p, la, thr, isl4Start) : null
    const cands = [b.aloud, b.alone, listen].filter((x): x is number => x != null)
    const open = cands.length ? Math.min(...cands) : null
    const via = open == null ? null : b.aloud === open ? 'aloud' : b.alone === open ? 'alone' : 'listen'
    return { id: p.b.id, aloud: b.aloud, alone: b.alone, listen, open, island: open ? islandOfN(open) : null, via, sea: b.sea, seaListen: b.sea || (listen != null && seaUsage(p.b.id)) } as LRes
  }))
  return { base98: run(null, allIds), now95: run(0.95, narratedNow), all95: run(0.95, allIds) }
}
const bandHave = (s: ReturnType<typeof sum15>, k: string) => s.bands.find((b) => b.key === k)!.have
const r15Eval = evalList(r15Words)
const finEval = evalList(finalWords)
const r15Eval575 = evalList(r15Words, prepsGroup), finEval575 = evalList(finalWords, prepsGroup)
// 15차 기록과 같은지(낭독 수가 그대로면 지금 95% 도 같아야 한다)
const r15Recorded = { now95: { da: 46, ra_island: 38, ra_sea: 70 }, all95: { da: 125, ra_island: 75, ra_sea: 153 }, base98: { da: 37, ra_island: 40, ra_sea: 66 } }
const KEYS3 = ['da', 'ra_island', 'ra_sea'] as const
const SETS3 = ['base98', 'now95', 'all95'] as const
const drops = [...SETS3.flatMap((s) => [...KEYS3, 'ga', 'na'].filter((k) => bandHave(finEval[s], k) < bandHave(r15Eval[s], k)).map((k) => `${loadedAll.books.length}권 ${s}.${k}`)), ...SETS3.flatMap((s) => [...KEYS3, 'ga', 'na'].filter((k) => bandHave(finEval575[s], k) < bandHave(r15Eval575[s], k)).map((k) => `575권 ${s}.${k}`))]
const isl12Same = SETS3.every((s) => finEval575[s].byIsland.island1 === r15Eval575[s].byIsland.island1 && finEval575[s].byIsland.island2 === r15Eval575[s].byIsland.island2 && finEval[s].byIsland.island1 === r15Eval[s].byIsland.island1 && finEval[s].byIsland.island2 === r15Eval[s].byIsland.island2)
// 하나씩 바꿨을 때(15차 300 에서 그 하나만) — 어느 대체가 재고를 깎는지
const single = decide.verdicts.filter((v) => v.action === 'replace').map((v) => {
  const w = [...r15Words]; w[w.indexOf(v.word)] = v.to!
  const e = evalList(w)
  return { from: v.word, to: v.to!, delta: Object.fromEntries(SETS3.map((s) => [s, Object.fromEntries(KEYS3.map((k) => [k, bandHave(e[s], k) - bandHave(r15Eval[s], k)]))])) }
})

// ── 확정 목록 ──
const final = finalWords.map((w, i) => {
  const u = slotUnits[unitOfIndex(i)]
  const f = freqOf.get(w)!
  const k = kindFinal.get(w)!
  return { word: w, island: u.island, unit: u.unit, unit_label: `${u.island}-${u.unitInIsland}`, unit_title: u.title, format: KIND_KO[k], kind: k, books: f.books, tokens: f.tokens, rank: rankOf.get(w)!, ...(replacedFrom.has(w) ? { replaced_from: replacedFrom.get(w)! } : {}) }
})
if (final.some((x) => x.island < 3 || x.island > 5)) throw new Error('섬 3~5 밖 자리')
const jsonText = JSON.stringify(final, null, 1) + '\n'
fs.writeFileSync(val('out-json')!, jsonText)
const sha = createHash('sha256').update(fs.readFileSync(val('out-json')!)).digest('hex')

/** 한 유닛 넷의 활동 묶음(15차와 같은 글꼴) */
function activityLine(ws: { word: string; kind: string }[]): string {
  if (ws.every((x) => x.kind === 'P')) return `${KIND_KO.P}: ${ws.slice(0, 2).map((x) => x.word).join('·')} / 그림-낱말 짝 잇기(넷 한꺼번에 · 앞 둘 되짚기): ${ws.map((x) => x.word).join('·')}`
  const groups: { k: string; w: string[] }[] = []
  for (const x of ws) { const g = groups.find((y) => y.k === x.kind); if (g) g.w.push(x.word); else groups.push({ k: x.kind, w: [x.word] }) }
  return groups.map((g) => `${KIND_KO[g.k]}: ${g.w.join('·')}`).join(' / ')
}
function phonicsFit(unit: string, island: number, ws: string[]): string {
  if (island !== 3) return '파닉스 규칙 유닛 아님 — 자주 보는 말·낱말'
  const pat = PATTERNS[unit]
  if (!pat) return '섞기 유닛 — 정한 한 철자 규칙 없음'
  const ok = ws.filter((w) => pat.spelled.test(w))
  return `${pat.ko}: ${ok.length}/${ws.length} 맞음${ok.length ? ` (${ok.join('·')})` : ''}`
}

const L: string[] = []
const fmtB = (s: ReturnType<typeof sum15>) => { const b = (k: string) => s.bands.find((x) => x.key === k)!; const c = (k: string) => (b(k).met ? `${b(k).have} 채움` : `${b(k).have} (−${b(k).short})`); return `${s.byIsland.island1} | ${s.byIsland.island2} | ${s.byIsland.island3} | ${s.byIsland.island4} | ${s.byIsland.island5} | ${s.byIsland.island6} | ${s.byIsland.never} | ${c('ga')} | ${c('na')} | ${c('da')} | ${c('ra_island')} | ${c('ra_sea')} | ${s.via_listen}` }
L.push('# 자주 쓰는 낱말 300 확정안 — 16차(읽기만)', '', `만든 것: \`scripts/play/open-books/frequent-300-final.mts\` · 시각 주입 ${now.toISOString()} · 판정 파일 \`reviews/r16/frequent-300-decide.json\` · 확정 목록 \`reviews/r16/frequent-300-final.json\``, '')
L.push(`- 확정 목록 sha256: \`${sha}\` (${final.length}낱말 · 섬 3~5 가르치는 유닛 ${slotUnits.length}개 × 넷 · 섬 1~2 코스 자리 0)`, `- ✱ 20 중 바꿈 ${replacedFrom.size} · 남김 ${FLAG.length - replacedFrom.size}. 바꾼 낱말은 그 ✱ 자리(같은 유닛 · 같은 차례)에 들어간다.`, `- 사용자 결정(16차) 반영: 이름은 모르는 낱말로 세지 않음(15차 이름 규칙 ${NAMES.size}꼴) · 300 을 섬 3~5 에 · 섬 4부터 낭독 있는 책은 들으며 읽기 95%.`, '')
L.push('## ✱ 20 판정', '', '| ✱ | 섬-유닛 | 순위 · 토큰 · 책 | 갈래 | 판정 | 까닭 | 대체(순위 · 토큰 · 책 · 형식) |', '|---|---|---|---|---|---|---|')
for (const w of FLAG) {
  const v = decide.verdicts.find((x) => x.word === w)!
  const f = freqOf.get(w)!, i = r15Words.indexOf(w), u = slotUnits[unitOfIndex(i)]
  const to = v.action === 'replace' ? (() => { const t = freqOf.get(v.to!)!; return `**${v.to}** (${rankOf.get(v.to!)} · ${t.tokens} · ${t.books}권 · ${v.kind} ${KIND_KO[v.kind!]}) — ${v.to_why ?? ''}` })() : '—'
  L.push(`| ${w} | ${u.island}-${u.unitInIsland} ${u.title} | ${rankOf.get(w)} · ${f.tokens} · ${f.books}권 | ${v.group} | ${v.action === 'replace' ? '바꿈' : '둠'} | ${v.why} | ${to} |`)
}
L.push('', '## 바꾼 유닛의 넷과 형식(다시 적음)', '', '| 섬-유닛 | 유닛 | 넷과 형식 | 활동 묶음 제안 | 파닉스 참고 |', '|---|---|---|---|---|')
const changedUnits = new Set(final.filter((x) => x.replaced_from).map((x) => x.unit))
for (const u of slotUnits) {
  if (!changedUnits.has(u.unit)) continue
  const ws = final.filter((x) => x.unit === u.unit)
  L.push(`| ${u.island}-${u.unitInIsland} | ${u.title} | ${ws.map((x) => `${x.word}${x.replaced_from ? `(←${x.replaced_from})` : FLAG.includes(x.word) ? '✱' : ''} ${x.kind}`).join(' · ')} | ${activityLine(ws)} | ${phonicsFit(u.unit, u.island, ws.map((x) => x.word))} |`)
}
const kc = (list: typeof final) => Object.entries(KIND_KO).map(([k, ko]) => `${ko} ${list.filter((x) => x.kind === k).length}`).join(' · ')
L.push('', `형식 수(확정 300): ${kc(final)}`, '')
L.push('## 재고 비교 — 15차 300 과 확정 300(같은 실행 · 같은 낭독 상태)', '', `이름·빈도 순위·300 = 15차 575권 기준으로 고정(사용자 16차 확정) · 평가는 오늘 쪽 글 있는 ${loadedAll.books.length}권과 15차 575권 둘 다. 낭독 있는 책 = 지금 ${narratedNow.size}권(또렷한 벌 모든 문장 · 쪽 글 있는 책 전체 기준 · 15차 때 69권) · 가정 = 낭독이 생길 수 있는 책 전부. 문턱 95% 는 섬 4부터 낭독 있는 책만(그 밖은 15차와 같음).`, '')
L.push('| 300 | 셈 | 섬1 | 섬2 | 섬3 | 섬4 | 섬5 | 섬6 | 안 나옴 | 가(30) | 나(40) | 다(80) | 라 섬6(60) | 열린 바다(150) | 들으며 열림 |', '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
const setKo: Record<string, string> = { base98: '들으며 읽기 없음(혼자 98%)', now95: `지금 낭독 ${narratedNow.size}권 · 95%`, all95: '낭독 책 전부 가정 · 95%' }
L.push(`| | **책 ${loadedAll.books.length}권(오늘 · 15차 뒤 쪽 글 생긴 ${newBooks.length}권 포함)** | | | | | | | | | | | | | |`)
for (const s of SETS3) { L.push(`| 15차 300 | ${setKo[s]} | ${fmtB(r15Eval[s])} |`); L.push(`| **16차 확정** | ${setKo[s]} | ${fmtB(finEval[s])} |`) }
L.push(`| | **책 575권(15차와 같은 책)** | | | | | | | | | | | | | |`)
for (const s of SETS3) { L.push(`| 15차 300 | ${setKo[s]} | ${fmtB(r15Eval575[s])} |`); L.push(`| **16차 확정** | ${setKo[s]} | ${fmtB(finEval575[s])} |`) }
L.push('', `- 15차 기록(listen-threshold.md): 지금 95% 다 ${r15Recorded.now95.da} · 라 ${r15Recorded.now95.ra_island} · 바다 ${r15Recorded.now95.ra_sea} / 575권 95% 다 ${r15Recorded.all95.da} · 라 ${r15Recorded.all95.ra_island} · 바다 ${r15Recorded.all95.ra_sea} / 기준 98% 다 ${r15Recorded.base98.da} · 라 ${r15Recorded.base98.ra_island} · 바다 ${r15Recorded.base98.ra_sea}. 이 실행의 15차 300 · 575권 줄: 지금 ${KEYS3.map((k) => bandHave(r15Eval575.now95, k)).join(' · ')} / 전부 ${KEYS3.map((k) => bandHave(r15Eval575.all95, k)).join(' · ')} / 기준 ${KEYS3.map((k) => bandHave(r15Eval575.base98, k)).join(' · ')}.`)
L.push(`- 줄어든 칸: ${drops.length ? drops.join(' · ') : '없음'} · 섬 1~2 첫 등장 같음: ${isl12Same ? '예' : '아니오'}`, '')
L.push('### 하나씩 바꿨을 때(15차 300 에서 그 하나만 · 다·라·바다 변화)', '', `| ✱ → 대체(책 ${loadedAll.books.length}권) | 기준 98% | 지금 95% | 낭독 전부 가정 95% |`, '|---|---|---|---|')
const dl = (d: Record<string, number>) => KEYS3.map((k) => (d[k] > 0 ? `+${d[k]}` : `${d[k]}`)).join(' · ')
for (const x of single) L.push(`| ${x.from} → ${x.to} | ${dl(x.delta.base98)} | ${dl(x.delta.now95)} | ${dl(x.delta.all95)} |`)
L.push('', '## 확정 300(유닛별)', '', '| 섬-유닛 | 유닛 | 넷(형식) |', '|---|---|---|')
for (const u of slotUnits) L.push(`| ${u.island}-${u.unitInIsland} | ${u.title} (\`${u.unit}\`) | ${final.filter((x) => x.unit === u.unit).map((x) => `${x.word}${x.replaced_from ? '†' : ''} ${x.kind}`).join(' · ')} |`)
L.push('', '† = ✱ 자리에 바꿔 넣은 낱말.', '', '## 근사·가정', '',
  '- 코스 차례·책 575권·묶기 셈·이름 판정·유닛당 넷 배치·들으며 읽기 정의 = 15차 names-listen.mts 그대로(옮겨 씀). 12차 원래 셈·엔진 앱 셈 모드·14차 300·15차 300 재현을 확인하고 시작한다.',
  '- 대체 후보 = 15차 순위(이름 뺀 빈도 · 묶음 열쇠)에서 301위부터 차례로 — ✱ 와 같은 까닭(한두 책 · 소리 흉내 · 단위 약어 · 지역 말 · 이름 닮은 꼴)에 걸리는 꼴은 건너뜀. 대체는 그 ✱ 자리(같은 유닛 · 같은 배움 코스)에 넣는다.',
  '- 형식 코드는 15차 표 그대로(P·A·S·R·C·F·N). 바꾸지 않은 280 낱말의 형식은 계획 문서 15차 표에서 읽었다.',
  '- 재고는 「가진 책」 기준(권리·관문 조건 무시) — 앱 개발 열림 수가 아니다. 실제 학습 효과·아이 반응은 재지 않았다.', '')
fs.writeFileSync(val('out-md')!, L.join('\n'))
console.log(JSON.stringify({ books: loadedAll.books.length, newBooks: newBooks.map((b) => b.title), r15_575: Object.fromEntries(SETS3.map((s) => [s, KEYS3.map((k) => bandHave(r15Eval575[s], k))])), fin_575: Object.fromEntries(SETS3.map((s) => [s, KEYS3.map((k) => bandHave(finEval575[s], k))])), sha, replaced: replacedFrom.size, drops, isl12Same, narratedNow: narratedNow.size, r15: Object.fromEntries(SETS3.map((s) => [s, KEYS3.map((k) => bandHave(r15Eval[s], k))])), fin: Object.fromEntries(SETS3.map((s) => [s, KEYS3.map((k) => bandHave(finEval[s], k))])), single }, null, 1))
