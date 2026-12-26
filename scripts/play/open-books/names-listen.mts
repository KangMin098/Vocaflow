// scripts/play/open-books/names-listen.mts
// 열리는 책 15차 — 사용자 결정 셋을 계산으로 뒷받침(읽기만 · DB·Storage 쓰기 0 · 시각은 고정 주입 · 시계를 읽지 않는다).
//   ① 이름은 모르는 낱말로 세지 않는다 ② 자주 쓰는 낱말 300개를 섬 3~5 에 넣는다 ③ 섬 4부터 낭독 있는 책은 「들으며 읽기」로 더 낮은 문턱에서 연다.
// 가) 이름 판정: 「문장 처음이 아닌 자리에서 늘 대문자로 나오고(소문자로 나온 적 없음) 사전 낱말이 아닌 꼴」 — 사전 = DB shared_dictionary.word(보관 안 된 것 · SELECT 만)
//     + 코스 1,597 낱말 + 기능어. 문장 처음에만 나오는 꼴은 같은 사전 규칙으로 따로 센다(이름으로 둠 · 따로 보고). 거르기 표(요일·달·I 꼴·호칭·감탄/소리 말·나라/언어)는 아래.
// 나) 이름 앎 + 300(이름 뺀 빈도 순) + 기본형 묶기 셈 위에서, 섬 1~3 = 지금대로(읽어 주기 95% · 혼자 98%), 섬 4~6 = 혼자 98% 또는(낭독 있는 책만) 들으며 읽기 문턱 X.
// 코스 차례·책 집합·묶기 셈·300 배치 규칙 = 14차 frequent-words.mts 를 그대로 옮김(그 파일은 최상위에서 실행되므로 import 하지 않는다 · 아래 「14차 그대로」 구간).
//   12차 원래 셈 재현 · 엔진 앱 셈 모드 대조 · 14차 빈도 순위 위 300 재현을 먼저 확인한다(다르면 멈춘다).
// 실행(Vocaflow-play-method/apps/web — 앱 tsconfig 의 @/ 경로):
//   node --env-file=<main>/apps/web/.env.local --tls-max-v1.2 ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json
//   ../../../Vocaflow-play-method-admin/scripts/play/open-books/names-listen.mts --r12 <r12 json> --r14 <r14 json> --names <json> --names-md <md> --listen <json> --listen-md <md> [--now <ISO>] [--names-only]
// ════════════════ 14차 그대로(frequent-words.mts 15~391행 · 가져오기에 narrationComplete 만 더함) ════════════════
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
const loaded = await loadBooks()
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

if (args.includes('--names-only')) {
  console.log(JSON.stringify({ dict: dict.size, names: nameRows.length, nameTokens, initialOnly: nameRows.filter((r) => r.where === 'initial_only').length, top: nameRows.slice(0, 150).map((r) => `${r.key}:${r.tokens}/${r.books}${r.where === 'initial_only' ? '*' : ''}`).join(' '), initOnly: nameRows.filter((r) => r.where === 'initial_only').slice(0, 120).map((r) => `${r.key}:${r.tokens}`).join(' '), dictCapMid: dictCapMid.slice(0, 80).map((r) => `${r.key}:${r.tokens}/${r.midCap}`).join(' '), filtered: filtered.map((r) => `${r.key}:${r.tokens}`).join(' ') }, null, 1))
  process.exit(0)
}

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
const narratedNow = new Set(loaded.books.filter((b) => narrationComplete(narrState.get(b.id) ?? null)).map((b) => b.id))
const allIds = new Set(loaded.books.map((b) => b.id))
type LRes = { id: string; aloud: number | null; alone: number | null; listen: number | null; open: number | null; island: number | null; via: 'aloud' | 'alone' | 'listen' | null; sea: boolean; seaListen: boolean }
const la15 = makeLearnedAt(words300.map((f) => f.key), true, NAMES), laA15 = makeLearnedAt(words300.map((f) => f.key), false, NAMES)
const base15 = evalBooks(prepsGroup, la15, laA15)
function evalListen(thr: number | null, narr: ReadonlySet<string>): LRes[] {
  return prepsGroup.map((p, i) => {
    const b = base15[i]
    const listen = thr != null && narr.has(p.b.id) ? firstCov(p, la15, thr, isl4Start) : null
    const cands = [b.aloud, b.alone, listen].filter((x): x is number => x != null)
    const open = cands.length ? Math.min(...cands) : null
    const via = open == null ? null : b.aloud === open ? 'aloud' : b.alone === open ? 'alone' : 'listen'
    return { id: p.b.id, aloud: b.aloud, alone: b.alone, listen, open, island: open ? islandOfN(open) : null, via, sea: b.sea, seaListen: b.sea || (listen != null && seaUsage(p.b.id)) }
  })
}
function sum15(rs: LRes[]) {
  const byIsland = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`island${i}`, rs.filter((r) => r.island === i).length]))
  const never = rs.filter((r) => r.open == null).length
  const band = (seaListen: boolean) => BAND_ROWS.map((d) => {
    const have = d.key === 'ra_sea' ? rs.filter((r) => (seaListen ? r.seaListen : r.sea)).length : rs.filter((r) => r.island != null && d.islands.includes(r.island)).length
    return { key: d.key, min: d.min, have, met: have >= d.min, short: Math.max(0, d.min - have) }
  })
  const bands = band(true), bandsSeaAlone = band(false)
  const met = (keys: string[]) => keys.every((k) => bands.find((b) => b.key === k)!.met)
  return { byIsland: { ...byIsland, never }, bands, sea_alone_only: bandsSeaAlone.find((b) => b.key === 'ra_sea')!, all_met: met(['ga', 'na', 'da', 'ra_island', 'ra_sea']), isl4plus_met: met(['da', 'ra_island', 'ra_sea']), via_listen: rs.filter((r) => r.via === 'listen').length }
}
const minK = (e: Entry, la: LearnedAt) => Math.min(...e.cands.map(la))
/** 들으며 읽기로 열린 책: 열리는 코스 시점 모르는 낱말 타입(묶음 열쇠 · 이름·기능어 42 제외) 수 */
function pressStats(rs: LRes[]) {
  const counts: number[] = [], tokens: number[] = [], top: { title: string; island: number; types: number; cov: number }[] = []
  rs.forEach((r, i) => {
    if (r.via !== 'listen' || r.open == null) return
    const p = prepsGroup[i]
    const types = new Set<string>(); let unk = 0
    for (const e of p.alone.entries) if (minK(e, la15) > r.open) { types.add(keyOf(e.w)); unk += e.c }
    counts.push(types.size); tokens.push(unk)
    top.push({ title: p.b.title, island: r.island!, types: types.size, cov: Math.round(covOf(unk, p.alone.total) * 1000) / 10 })
  })
  const q = [...counts].sort((a, b) => a - b), at = (f: number) => (q.length ? q[Math.min(q.length - 1, Math.floor(f * (q.length - 1)))] : null)
  return { books: counts.length, median: at(0.5), p75: at(0.75), p90: at(0.9), max: q.length ? q.at(-1)! : null, max_books: top.sort((a, b) => b.types - a.types).slice(0, 5) }
}
const SETS: { key: 'now' | 'all'; ko: string; ids: ReadonlySet<string> }[] = [
  { key: 'now', ko: `지금 낭독 있는 책(또렷한 벌 모든 문장 · ${narratedNow.size}권)`, ids: narratedNow },
  { key: 'all', ko: `낭독이 생길 수 있는 책 전부(575권 가정)`, ids: allIds },
]
const base15Sum = sum15(evalListen(null, allIds))
const THR = [0.9, 0.92, 0.95]
const main = SETS.map((s) => ({ set: s.key, ko: s.ko, narrated: s.ids.size, rows: THR.map((t) => { const rs = evalListen(t, s.ids); return { thr: t, ...sum15(rs), press: pressStats(rs) } }) }))
// 훑기: 문턱 0.80..0.98(0.01) — 구간별로 채우는 가장 높은 문턱
const SCAN = Array.from({ length: 19 }, (_, i) => Math.round((0.98 - i * 0.01) * 100) / 100)
const scan = SETS.map((s) => ({ set: s.key, rows: SCAN.map((t) => { const rs = evalListen(t, s.ids); const m = sum15(rs); return { thr: t, i: m.byIsland, b: Object.fromEntries(m.bands.map((x) => [x.key, x.have])), sea_alone: m.sea_alone_only.have, isl4plus_met: m.isl4plus_met, all_met: m.all_met, via_listen: m.via_listen, press_median: pressStats(rs).median, press_max: pressStats(rs).max } }) }))
const highestMeeting = (rows: (typeof scan)[number]['rows'], pred: (r: (typeof rows)[number]) => boolean) => rows.find(pred)?.thr ?? null // SCAN 은 높은 문턱부터
const recs = scan.map((s) => ({
  set: s.set,
  per_band: Object.fromEntries(['na', 'da', 'ra_island', 'ra_sea'].map((k) => [k, highestMeeting(s.rows, (r) => r.b[k] >= BAND_ROWS.find((d) => d.key === k)!.min)])),
  isl4plus: highestMeeting(s.rows, (r) => r.isl4plus_met), all: highestMeeting(s.rows, (r) => r.all_met),
}))

/**
 * 문턱 thr 에서 다·라 섬6·열린 바다를 채우려면 지금 낭독 없는 책 중 몇 권에 낭독을 더해야 하나(탐욕 근사).
 * 후보 = 낭독을 더하면 구간이 바뀌거나 바다에 드는 책. 한 권씩, 아직 모자란 구간을 가장 많이 채우고(바다·다·라) 채운 구간을 최소 밑으로 떨어뜨리지 않는 책을 고른다.
 */
function narrNeed(thr: number) {
  const nowR = evalListen(thr, narratedNow), allR = evalListen(thr, allIds)
  const bandOf = (r: LRes) => (r.island == null ? null : BAND_ROWS.find((d) => d.key !== 'ra_sea' && d.islands.includes(r.island!))?.key ?? null)
  const KEYS = ['da', 'ra_island', 'ra_sea'] as const
  const minOf = (k: string) => BAND_ROWS.find((d) => d.key === k)!.min
  const s0 = sum15(nowR)
  const have: Record<string, number> = Object.fromEntries(KEYS.map((k) => [k, s0.bands.find((b) => b.key === k)!.have]))
  const start = { ...have }
  const cands = prepsGroup.map((p, i) => ({ i, id: p.b.id, from: bandOf(nowR[i]), to: bandOf(allR[i]), seaGain: !nowR[i].seaListen && allR[i].seaListen }))
    .filter((c) => !narratedNow.has(c.id) && (c.from !== c.to || c.seaGain))
  const used = new Set<number>()
  const gainOf = (c: (typeof cands)[number]) => {
    let g = 0
    if (c.to && c.to !== c.from && have[c.to] !== undefined && have[c.to] < minOf(c.to)) g++
    if (c.seaGain && have.ra_sea < minOf('ra_sea')) g++
    if (c.from && c.from !== c.to && have[c.from] !== undefined && have[c.from] - 1 < minOf(c.from)) g -= 2
    return g
  }
  for (;;) {
    if (KEYS.every((k) => have[k] >= minOf(k))) break
    let best: (typeof cands)[number] | null = null, bg = 0
    for (const c of cands) { if (used.has(c.i)) continue; const g = gainOf(c); if (g > bg) { bg = g; best = c } }
    if (!best) break
    used.add(best.i)
    if (best.from && best.from !== best.to && have[best.from] !== undefined) have[best.from]--
    if (best.to && best.to !== best.from && have[best.to] !== undefined) have[best.to]++
    if (best.seaGain) have.ra_sea++
  }
  return { thr, start, add_narration_books: used.size, after: have, met: KEYS.every((k) => have[k] >= minOf(k)), candidates: cands.length }
}
const needRows = [0.97, 0.96, 0.95, 0.94, 0.93, 0.92, 0.9].map(narrNeed)

// 낭독 상태 세기(쪽 글 있는 575권)
const narrLegacy = new Map<string, number>()
{
  const rows: { book_id: string; revision: number; narr: unknown }[] = []
  for (let from = 0; ; from += 500) {
    const { data, error } = await db.from('play_book_bundles').select('book_id,revision,narr:elements->narration').is('edition_id', null).order('book_id').order('revision', { ascending: false }).range(from, from + 499)
    if (error) throw new Error(error.message)
    rows.push(...((data ?? []) as typeof rows)); if (!data || data.length < 500) break
  }
  for (const r of rows) if (!narrLegacy.has(r.book_id)) narrLegacy.set(r.book_id, Array.isArray(r.narr) ? r.narr.length : 0)
}
const narrCounts = {
  books: loaded.books.length,
  v2_clear_all_sentences: narratedNow.size,
  v2_clear_and_story_all: loaded.books.filter((b) => { const n = narrState.get(b.id); return !!n && n.sentences > 0 && n.clearDone === n.sentences && n.storyDone === n.sentences }).length,
  v2_some_clear_not_all: loaded.books.filter((b) => { const n = narrState.get(b.id); return !!n && n.clearDone > 0 && n.clearDone < n.sentences }).length,
  v2_present_no_clip: loaded.books.filter((b) => { const n = narrState.get(b.id); return !!n && n.clearDone === 0 }).length,
  legacy_page_audio_any: loaded.books.filter((b) => (narrLegacy.get(b.id) ?? 0) > 0).length,
  legacy_without_v2_complete: loaded.books.filter((b) => (narrLegacy.get(b.id) ?? 0) > 0 && !narratedNow.has(b.id)).length,
  narrated_now_sea_usage: [...narratedNow].filter((id) => seaUsage(id)).length,
}

const assumptions15 = [
  '코스 차례·책 집합 575권·묶기 셈·유닛당 넷 배치 = 14차 frequent-words.mts 그대로(그 코드를 이 파일에 옮김). 12차 원래 셈 섬별 첫 등장(48·1·6·2·0·0·518) 재현 · 엔진 앱 셈 모드 575권 대조 · 14차 빈도 위 300 재현을 확인하고 시작한다.',
  `이름 사전 = DB shared_dictionary.word(archived 아님 · ${dict.size}꼴 · SELECT 만) + 코스 1,597 낱말 + 기능어 · 꼴 그대로 또는 -s/-es/-ies 원형이 사전에 있으면 사전 낱말. 저장소의 NGSL 목록(packages/library-pipeline/data/ngsl)은 약 2,800 표제어라 crocodile·tortoise 같은 그림책 낱말을 이름으로 잘못 잡아 쓰지 않았다.`,
  '문장 처음 = 쪽 처음 · 줄 처음 · . ! ? … : 뒤 · 여는 따옴표 바로 뒤. 모두 대문자 꼴(STOP)은 증거로 치지 않는다. 묶음 열쇠는 소문자 + 끝 \'s 뗌(14차 토큰과 같음).',
  '「이름」 = 문장 가운데 대문자 1번 이상 · 어디서도 소문자 0 · 사전 낱말 아님. 문장 처음에만 나오고(가운데 0) 소문자 0 · 사전 낱말 아닌 꼴도 이름으로 둔다(대부분 「Kavya ran」 같은 첫머리 이름 — 따로 세어 보고).',
  '이름 셈 = 그 꼴을 처음부터 아는 것으로(분모에는 남김) — 「모르는 낱말로 세지 않는다」. 읽어 주기·혼자 읽기·들으며 읽기 셈 모두 같다.',
  '300 = 14차 빈도 순위(코스·기능어 밖 · 묶음 열쇠)에서 새 이름 규칙에 걸린 열쇠를 빼고 위 300 → 14차와 같은 규칙으로 섬 3~5 가르치는 유닛 75개에 넷씩(그 유닛 끝 코스에서 배움).',
  `들으며 읽기 = 섬 4 첫 코스(${isl4Start})부터, 낭독 있는 책만, 혼자 읽기 셈(모르는 토큰 질량/전체 · 기능어 42 분모에만 · 묶기 · 이름 앎)이 문턱 X 이상이면 그 코스에서 연다. 섬 1~3 은 지금대로(읽어 주기 95% · 혼자 98%), 낭독 없는 책은 혼자 98% 그대로.`,
  '낭독 있음 = narration_v2 의 또렷한 벌이 모든 문장에(band-stock narrationComplete — 앱 열림 조건과 같은 정의). 옛 쪽 단위 낭독(elements.narration)은 따로 센다.',
  '열린 바다(150) = 섬 6 끝 코스에서 혼자 98% 이거나(낭독 있는 책) 들으며 읽기 문턱 이상인 책 중 쓰임 open — 「혼자 98% 만」 값도 같이 적는다. 구간 가·나·다·라는 첫 등장 섬 한 곳에만 센다(14차와 같음).',
  '눌러 들어야 할 낱말 = 들으며 읽기로 처음 열린 책에서, 열리는 코스 시점 모르는 묶음 열쇠(타입) 수 · 이름·기능어 42 는 세지 않음.',
  '재고는 「가진 책」 기준(권리·관문 조건 무시) — 앱 개발 열림 수가 아니다. 학습 효과는 재지 않았다.',
]

const pctS = (x: number) => `${Math.round(x * 100)}%`
const bandKo15: Record<string, string> = { ga: '가(30)', na: '나(40)', da: '다(80)', ra_island: '라 섬6(60)', ra_sea: '열린 바다(150)' }
const cellB = (b: { have: number; met: boolean; short: number }) => (b.met ? `${b.have} 채움` : `${b.have} (−${b.short})`)

if (val('names')) fs.writeFileSync(val('names')!, JSON.stringify({
  made_with: 'names-listen.mts', now: now.toISOString(), books: loaded.books.length, dictionary: { source: 'shared_dictionary.word (archived 아님) + 코스 1,597 + 기능어', size: dict.size },
  rule: assumptions15.slice(1, 5), counts: { names: nameRows.length, name_tokens: nameTokens, mid: nameRows.filter((r) => r.where === 'mid').length, initial_only: nameRows.filter((r) => r.where === 'initial_only').length, filtered: filtered.length, dict_cap_mid: dictCapMid.length, r14_proper: PROPER.size },
  filter_table: filtered, dict_always_cap_mid_top80: dictCapMid.slice(0, 80), r14_proper_now_not_name: r14ProperNotName.slice(0, 200), new_vs_r14_proper: newNotR14Proper.slice(0, 200),
  sample30, names: nameRows.map((r) => [r.key, r.tokens, r.books, r.where === 'mid' ? 'm' : 'i']),
}) + '\n')

if (val('names-md')) {
  const L: string[] = []
  L.push('# 이름 판정 — 15차(읽기만)', '', `만든 것: \`scripts/play/open-books/names-listen.mts\` · 시각 주입 ${now.toISOString()} · 결과 \`reviews/r15/names.json\` · 책 ${loaded.books.length}권(14차와 같은 책)`, '')
  L.push('## 규칙', '', ...assumptions15.slice(1, 5).map((a) => `- ${a}`), '')
  L.push('## 셈', '', `- 이름 ${nameRows.length}꼴 · 토큰 ${nameTokens}(말뭉치 ${allTokens}의 ${(nameTokens / allTokens * 100).toFixed(1)}%) — 문장 가운데 대문자 근거 ${nameRows.filter((r) => r.where === 'mid').length}꼴 · 문장 처음에만 ${nameRows.filter((r) => r.where === 'initial_only').length}꼴.`, `- 14차 「고유명사 추정」(어디서도 소문자로 시작 안 함 · 사전 안 봄) ${PROPER.size}꼴과 비교: 14차엔 잡혔지만 이제 이름 아님 ${r14ProperNotName.length}묶음(대부분 사전 낱말 — 아래) · 새로 이름 ${newNotR14Proper.length}꼴.`, '')
  L.push('## 이름 위 60(빈도 · 책 수)', '', '| # | 꼴 | 토큰 | 책 | 가운데 대문자 | 문장 처음 | 근거 | 예 |', '|---:|---|---:|---:|---:|---:|---|---|')
  sampleTop.forEach((r, i) => L.push(`| ${i + 1} | ${r.key} | ${r.tokens} | ${r.books} | ${r.midCap} | ${r.initCap} | ${r.reason} | ${(r.ctx[0] ?? '').replace(/\|/g, '/')} |`))
  L.push('', '## 거르기 표(규칙에 걸렸거나 걸칠 수 있는 꼴의 판정)', '', '| 꼴 | 토큰 | 책 | 판정 | 이유 |', '|---|---:|---:|---|---|')
  for (const r of filtered) L.push(`| ${r.key} | ${r.tokens} | ${r.books} | ${r.verdict === 'name' ? '이름' : '낱말(모르는 낱말로 셈)'} | ${r.reason} |`)
  L.push('', '- 요일·달·God·Mr 류는 대부분 사전 낱말이라 규칙에서 이미 빠진다(아래 「사전 낱말인데 문장 가운데 늘 대문자」). 표는 사전이 놓친 것과 일부러 이름으로 둔 것만.', '')
  L.push('## 사전 낱말인데 문장 가운데 늘 대문자(이름으로 안 셈 · 위 80)', '', dictCapMid.slice(0, 80).map((r) => `${r.key}×${r.tokens}(${r.books}권)`).join(' · '), '', '이 줄에는 Jack·Tom·Lily 처럼 사전에 흔한 낱말로도 있는 이름이 섞인다 — 규칙(사전 낱말 아님)대로 이름으로 세지 않았다(보수 쪽: 그만큼 모르는 낱말로 남음).', '')
  L.push('## 문장 처음에만 나오는 꼴(이름으로 둠 · 위 60)', '', nameRows.filter((r) => r.where === 'initial_only').slice(0, 60).map((r) => `${r.key}×${r.tokens}(${r.books}권)`).join(' · '), '')
  L.push('## 표본 30(FNV 해시 순 · 결정적) — 눈 검토', '', '| # | 꼴 | 토큰 | 책 | 근거 | 문맥 |', '|---:|---|---:|---:|---|---|')
  sample30.forEach((r, i) => L.push(`| ${i + 1} | ${r.key} | ${r.tokens} | ${r.books} | ${r.reason} | ${r.ctx.map((c) => c.replace(/\|/g, '/')).join(' ⁄ ')} |`))
  L.push('', '<!-- REVIEW -->', '')
  fs.writeFileSync(val('names-md')!, L.join('\n'))
}

if (val('listen')) fs.writeFileSync(val('listen')!, JSON.stringify({
  made_with: 'names-listen.mts', now: now.toISOString(), books: loaded.books.length, isl4_start_course: isl4Start, narration: narrCounts,
  words300: words300.map((f, i) => ({ rank: i + 1, word: f.key, tokens: f.tokens, books: f.books })), diff300_vs_r14: diff300, placement: placement15,
  base_names_300_no_listen: base15Sum, main, scan, recommend: recs, narration_needed: needRows, assumptions: assumptions15,
  books_rows: loaded.books.map((b, i) => ({ id: b.id, title: b.title, narrated: narratedNow.has(b.id), base_island: base15[i].island, base_open: base15[i].open })),
}) + '\n')

if (val('listen-md')) {
  const L: string[] = []
  L.push('# 들으며 읽기 문턱 — 15차(읽기만)', '', `만든 것: \`scripts/play/open-books/names-listen.mts\` · 시각 주입 ${now.toISOString()} · 결과 \`reviews/r15/listen-threshold.json\` · 이름 \`names.md\``, '')
  L.push('## 낭독 있는 책(쪽 글 있는 575권 · DB 꾸러미 최신판)', '', `- 또렷한 벌이 모든 문장에(앱 열림 조건 narrationComplete): **${narrCounts.v2_clear_all_sentences}권**(이야기 벌까지 ${narrCounts.v2_clear_and_story_all}) · 일부 문장만 ${narrCounts.v2_some_clear_not_all} · narration_v2 있으나 클립 0 ${narrCounts.v2_present_no_clip}`, `- 옛 쪽 단위 낭독(elements.narration) 있는 책 ${narrCounts.legacy_page_audio_any}권(그중 위 정의에 안 드는 ${narrCounts.legacy_without_v2_complete}권 — 셈에서는 낭독 없음으로)`, `- 낭독 있는 책 중 쓰임 open(열린 바다) ${narrCounts.narrated_now_sea_usage}권`, `- 가정 줄: 낭독이 생길 수 있는 책 전부 = 575권`, '')
  L.push('## 표 — 섬별 첫 등장 · 구간 채움', '', '| 낭독 책 | 문턱 | 섬1 | 섬2 | 섬3 | 섬4 | 섬5 | 섬6 | 안 나옴 | 가(30) | 나(40) | 다(80) | 라 섬6(60) | 열린 바다(150) | (바다 혼자 98%만) | 들으며 열림 | 눌러 들을 낱말 중앙값·p90·최댓값 |', '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|')
  const row = (set: string, thr: string, s: ReturnType<typeof sum15>, press: ReturnType<typeof pressStats> | null) => { const bi = s.byIsland as Record<string, number>; L.push(`| ${set} | ${thr} | ${bi.island1} | ${bi.island2} | ${bi.island3} | ${bi.island4} | ${bi.island5} | ${bi.island6} | ${bi.never} | ${s.bands.map(cellB).join(' | ')} | ${s.sea_alone_only.have} | ${s.via_listen} | ${press && press.books ? `${press.median} · ${press.p90} · ${press.max}` : '-'} |`) }
  row('(기준) 이름 앎 + 300 + 묶기', '없음(98%)', base15Sum, null)
  for (const m of main) for (const r of m.rows) row(m.set === 'now' ? `지금 ${m.narrated}권` : '전부 575권', pctS(r.thr), r, r.press)
  L.push('', `14차 비교: 묶기 + 300(이름 모름) = 섬별 48·1·6·6·20·21 · 안 나옴 473 · 다 26 · 라 21 · 바다 41.`, '')
  L.push('## 문턱 훑기(98→80%) — 구간 재고', '')
  for (const s of scan) {
    L.push(`### ${s.set === 'now' ? `지금 낭독 있는 책 ${narratedNow.size}권` : '낭독이 생길 수 있는 책 전부(575권)'}`, '', '| 문턱 | 섬4 | 섬5 | 섬6 | 안 나옴 | 나 | 다 | 라 섬6 | 열린 바다 | 섬4+ 셋 채움 | 들으며 열림 | 눌러 들을 중앙값·최댓값 |', '|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---|')
    for (const r of s.rows) L.push(`| ${pctS(r.thr)} | ${r.i.island4} | ${r.i.island5} | ${r.i.island6} | ${r.i.never} | ${r.b.na} | ${r.b.da} | ${r.b.ra_island} | ${r.b.ra_sea} | ${r.isl4plus_met ? '예' : '아니오'} | ${r.via_listen} | ${r.press_median ?? '-'} · ${r.press_max ?? '-'} |`)
    const rc = recs.find((x) => x.set === s.set)!
    L.push('', `채우는 가장 높은 문턱(80% 까지 훑음): ${['na', 'da', 'ra_island', 'ra_sea'].map((k) => `${bandKo15[k]} ${rc.per_band[k] != null ? pctS(rc.per_band[k]!) : '못 채움'}`).join(' · ')} · 다·라·바다 셋 함께 ${rc.isl4plus != null ? pctS(rc.isl4plus) : '못 채움'} · 다섯 모두 ${rc.all != null ? pctS(rc.all) : '못 채움(나는 섬 2~3 구간이라 들으며 읽기와 무관)'}`, '')
  }
  L.push('## 낭독을 몇 권 더하면 다·라 섬6·열린 바다를 채우나(탐욕 근사)', '', `지금 낭독 ${narratedNow.size}권에서 출발 · 낭독 없는 책 중 「낭독이 생기면 그 구간에 들어오는 책」을 한 권씩 골라 더함(채운 구간을 최소 밑으로 떨어뜨리는 책은 고르지 않음).`, '', '| 문턱 | 지금 다 · 라 · 바다 | 더할 낭독 권수 | 그 뒤 다 · 라 · 바다 | 채움 | 후보 권수 |', '|---:|---|---:|---|---|---:|')
  for (const n of needRows) L.push(`| ${pctS(n.thr)} | ${n.start.da} · ${n.start.ra_island} · ${n.start.ra_sea} | ${n.add_narration_books} | ${n.after.da} · ${n.after.ra_island} · ${n.after.ra_sea} | ${n.met ? '예' : '아니오'} | ${n.candidates} |`)
  L.push('')
  L.push('## 눌러 들어야 할 낱말이 많은 책(문턱별 위 5)', '')
  for (const m of main) for (const r of m.rows) L.push(`- ${m.set === 'now' ? '지금' : '전부'} ${pctS(r.thr)}: ${r.press.max_books.map((x) => `${x.title}(섬${x.island} · ${x.types}낱말 · ${x.cov}%)`).join(' · ') || '-'}`)
  L.push('', '## 300 변경(14차 대비 — 새 이름 규칙에 걸려 빠진 것 · 대신 들어온 것)', '', `- 빠짐 ${diff300.removed_from_r14.length}: ${diff300.removed_from_r14.join(' · ')}`, `- 들어옴 ${diff300.added_in_r15.length}: ${diff300.added_in_r15.map((x) => `${x[0]}(${x[1]}·${x[2]}권)`).join(' · ')}`, '')
  L.push('<!-- RECOMMEND -->', '', '## 근사·가정', '', ...assumptions15.map((a) => `- ${a}`), '')
  fs.writeFileSync(val('listen-md')!, L.join('\n'))
}
console.log(JSON.stringify({ needRows, names: nameRows.length, nameTokens, narr: narrCounts, base: base15Sum, main: main.map((m) => ({ set: m.set, rows: m.rows.map((r) => ({ thr: r.thr, i: r.byIsland, b: r.bands.map((b) => `${b.key}:${b.have}${b.met ? '✓' : ''}`).join(' '), seaAlone: r.sea_alone_only.have, listen: r.via_listen, press: [r.press.median, r.press.max] })) })), recs, diff300 }, null, 1))
