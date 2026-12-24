// scripts/play/open-books/frequent-words.mts
// 열리는 책 14차 — 「자주 쓰는 낱말 갈래」 설계용 계산(읽기만 · DB·Storage 쓰기 0 · 시각은 고정 주입 · 시계를 읽지 않는다).
// 1) 575권(12·13차와 같은 책 집합)에서 코스 1,597 낱말 + 기능어 42 밖 낱말 빈도표 — 굽은 따옴표 정규화 · 기본형 묶기(아래 IRREGULAR 표 · 규칙 어미).
// 2) 위에서 N 개를 섬 3~5 가르치는 유닛(되짚기 유닛 제외 · 75 유닛)에 유닛당 넷씩 빈도 순·앞 유닛부터 넣었다고 놓고 섬 1~6 첫 코스를 다시 잰다.
//    섬 1~2 코스(발행됨)는 그대로. 넣는 시점 = 그 유닛 끝 코스(12차 섬 4~6 근사와 같은 규칙 — 섬 3 도 같게 둠).
// 3) 묶기만(N=0) · 12차 원래 셈(앱 셈 · 묶기 없음) 대비 몫 가르기.
// 4) 재고 최소를 모두 채우는 가장 작은 N(10 단위로 훑음) → 권고안 + 섬·유닛 배치(--plan).
// 코스 차례·책 집합 = course-fit-isl456(12차)와 같다(manifestSteps/planSteps/loadBooks 는 그 파일에서 그대로 옮김 — 그 파일은 최상위에서 바로 실행되므로 import 하지 않는다).
// 판정 = 12차와 같다: 섬 1~3 코스 = 읽어 주기 95%(readAloudChoice eligible — 바닥 80% · 미리 만나기 셋 이하) 또는 혼자 읽기 98%, 섬 4~6 코스 = 혼자 읽기 98% 만.
//   12차 원래 셈은 앱 함수(readAloudChoice · bookCoverage)를 그대로 부른다. 묶기 셈은 같은 식을 이 파일의 엔진으로 다시 쓰고,
//   엔진을 앱 셈 모드로 돌린 결과가 575권 모두 앱 함수 결과와 같은지 먼저 확인한다(다르면 멈춘다).
// 실행(Vocaflow-play-method/apps/web — 앱 tsconfig 의 @/ 경로):
//   node --env-file=<main>/apps/web/.env.local --tls-max-v1.2 ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json
//   ../../../Vocaflow-play-method-admin/scripts/play/open-books/frequent-words.mts --out <json> --md <md> --plan <md> [--now <ISO>]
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
import { BANDS, usesOpenSea } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-factory/band-stock'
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
const TABLE_N = [50, 100, 150, 200, 300]
const tableRows = [
  { label: '12차 원래 셈(앱 셈 · 묶기 없음 · 낱말 0)', n: null as number | null, sum: origSum },
  { label: '묶기만(낱말 0)', n: 0, sum: group0Sum },
  ...TABLE_N.map((n) => ({ label: `묶기 + 낱말 ${n}`, n, sum: summarize(scenario(ranked.slice(0, n).map((f) => f.key))) })),
]
/** 참고: 고유명사 추정(말뭉치 어디서도 소문자로 시작하지 않는 꼴)을 처음부터 아는 것으로 — 앱 셈에는 없는 가정. 이름이 막는 몫을 가르기 위함. */
const PROPER = new Set(freqAll.filter((f) => f.proper).flatMap((f) => [f.key, ...Object.keys(f.forms)]))
const properRows = [0, 300].map((n) => ({ label: `(참고) 묶기 + 낱말 ${n} + 고유명사 앎`, n, sum: summarize(scenario(ranked.slice(0, n).map((f) => f.key), PROPER)) }))
// 훑기: 10 단위로 끝까지(빈도 순 · 책 수 순)
const STEP = 10
const NMAX = Math.min(ranked.length, 3000)
function scan(list: Freq[], known0?: ReadonlySet<string>) {
  const out: { n: number; byIsland: Record<string, number>; bands: { key: string; have: number; met: boolean }[]; allMet: boolean }[] = []
  for (let n = 0; n <= NMAX; n += STEP) { const s = summarize(scenario(list.slice(0, n).map((f) => f.key), known0)); out.push({ n, byIsland: s.byIsland, bands: s.bands.map((b) => ({ key: b.key, have: b.have, met: b.met })), allMet: s.allMet }) }
  return out
}
const scanFreq = scan(ranked)
const scanDf = scan(rankedDf)
const scanProper = scan(ranked, PROPER)
function firstMet(sc: ReturnType<typeof scan>) {
  const per = Object.fromEntries(BAND_ROWS.map((d) => { const hit = sc.find((r) => r.bands.find((b) => b.key === d.key)!.met); const best = sc.reduce((a, r) => Math.max(a, r.bands.find((b) => b.key === d.key)!.have), 0); const bestAt = sc.find((r) => r.bands.find((b) => b.key === d.key)!.have === best)!.n; return [d.key, { first_met_n: hit?.n ?? null, max_have: best, max_at_n: bestAt, min: d.min }] }))
  const all = sc.find((r) => r.allMet)?.n ?? null
  const withoutIsl6 = sc.find((r) => r.bands.filter((b) => b.key !== 'ra_island' && b.key !== 'ga').every((b) => b.met))?.n ?? null
  return { per_band: per, all_met_n: all, na_da_sea_met_n: withoutIsl6 }
}
const metFreq = firstMet(scanFreq), metDf = firstMet(scanDf), metProper = firstMet(scanProper)
// 1 단위로 다듬기(10 단위로 처음 채운 n 의 앞 9 개)
function refine(list: Freq[], n10: number | null, pred: (s: ReturnType<typeof summarize>) => boolean) {
  if (n10 == null) return null
  for (let n = Math.max(0, n10 - STEP + 1); n <= n10; n++) if (pred(summarize(scenario(list.slice(0, n).map((f) => f.key))))) return n
  return n10
}
const bandMet = (s: ReturnType<typeof summarize>, keys: string[]) => keys.every((k) => s.bands.find((b) => b.key === k)!.met)
const recAllN = refine(ranked, metFreq.all_met_n, (s) => s.allMet)
const recNdsN = refine(ranked, metFreq.na_da_sea_met_n, (s) => bandMet(s, ['na', 'da', 'ra_sea']))
const recPerBand = Object.fromEntries(['na', 'da', 'ra_island', 'ra_sea'].map((k) => [k, refine(ranked, metFreq.per_band[k].first_met_n, (s) => bandMet(s, [k]))]))
// 모두 채우는 N 이 없으면 권고 = 유닛당 넷 규칙의 최대(자리 수) — 넘친 낱말 없이 넣을 수 있는 가장 큰 묶음. 남는 몫은 remains 로 적는다.
const recN: number = recAllN ?? recNdsN ?? PER_UNIT * U
const recKind = recAllN != null ? 'all_met' : recNdsN != null ? 'na_da_sea_met' : 'none_met_capacity'
const recWords = ranked.slice(0, recN)
const recRes = scenario(recWords.map((f) => f.key))
const recSum = summarize(recRes)

// ── 남는 것(권고 묶음 시점) ──
const minK = (e: Entry, la: LearnedAt) => Math.min(...e.cands.map(la))
function covAt(p: Prep, la: LearnedAt, n: number) { let unk = 0; for (const e of p.alone.entries) if (minK(e, la) > n) unk += e.c; return covOf(unk, p.alone.total) }
function aloudAt(p: Prep, la: LearnedAt, n: number) { if (!p.aloud.total) return 0; let k = 0; for (const e of p.aloud.entries) if (minK(e, la) <= n) k += e.c; return k / p.aloud.total }
const pct = (x: number) => Math.round(x * 1000) / 10
const quart = (xs: number[]) => { const q = [...xs].sort((a, b) => a - b); const at = (f: number) => (q.length ? pct(q[Math.min(q.length - 1, Math.floor(f * (q.length - 1)))]) : null); return { p25: at(0.25), median: at(0.5), p75: at(0.75), max: at(1) } }
function remainsAt(words: string[], res: BookRes[]) {
  const la = makeLearnedAt(words, true), laA = makeLearnedAt(words, false)
  const neverIdx = res.map((r, i) => (r.open == null ? i : -1)).filter((i) => i >= 0)
  const endCov = neverIdx.map((i) => covAt(prepsGroup[i], la, LAST))
  const unk = new Map<string, { tokens: number; books: Set<string> }>()
  for (const i of neverIdx) for (const e of prepsGroup[i].alone.entries) if (minK(e, la) > LAST) {
    const k = keyOf(e.w); const u = unk.get(k) ?? { tokens: 0, books: new Set<string>() }; u.tokens += e.c; u.books.add(prepsGroup[i].b.id); unk.set(k, u)
  }
  const unkTotal = [...unk.values()].reduce((a, u) => a + u.tokens, 0)
  const unkSorted = [...unk].sort((a, b) => b[1].tokens - a[1].tokens || a[0].localeCompare(b[0]))
  const keysFor = (share: number) => { let acc = 0; for (let j = 0; j < unkSorted.length; j++) { acc += unkSorted[j][1].tokens; if (acc >= share * unkTotal) return j + 1 } return unkSorted.length }
  // 나(섬 2~3): 섬 3 끝 코스까지 안 나온 책의 가까움(읽어 주기 뜻 낱말 비율 · 혼자 읽기 커버리지)
  const notYet = res.map((r, i) => ({ r, i })).filter(({ r }) => r.open == null || r.open > lastIsl3)
  const near3 = notYet.map(({ i }) => ({ i, aloud: aloudAt(prepsGroup[i], laA, lastIsl3), alone: covAt(prepsGroup[i], la, lastIsl3) })).sort((a, b) => b.aloud - a.aloud || b.alone - a.alone)
  return {
    never: neverIdx.length, never_end_coverage: quart(endCov),
    never_end_ge95: endCov.filter((c) => c >= 0.95).length, never_end_ge90: endCov.filter((c) => c >= 0.9).length,
    never_unknown_tokens: unkTotal, never_unknown_keys: unk.size, keys_for_half_of_unknown: keysFor(0.5), keys_for_80pct_of_unknown: keysFor(0.8),
    never_unknown_top30: unkSorted.slice(0, 30).map(([w, u]) => ({ w, tokens: u.tokens, books: u.books.size })),
    na_candidates_at_isl3_end: {
      not_open_by_isl3: notYet.length, aloud_ge90: near3.filter((x) => x.aloud >= 0.9).length, aloud_ge85: near3.filter((x) => x.aloud >= 0.85).length, aloud_floor80: near3.filter((x) => x.aloud >= 0.8).length,
      alone_ge95: near3.filter((x) => x.alone >= 0.95).length, aloud_quart: quart(near3.map((x) => x.aloud)),
      top15: near3.slice(0, 15).map((x) => ({ title: prepsGroup[x.i].b.title, aloud: pct(x.aloud), alone: pct(x.alone), aloud_tokens: prepsGroup[x.i].aloud.total })),
    },
  }
}
const remains = { at_rec: remainsAt(recWords.map((f) => f.key), recRes), at_group0: remainsAt([], group0) }

// ── 배치 안 ──
const PATTERNS: Readonly<Record<string, { ko: string; spelled: RegExp } | null>> = { // phonics-island.ts PATTERNS 사본(내보내지 않음)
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
function placement(words: Freq[]) {
  const per = slotUnits.map((u) => ({ ...u, words: [] as { key: string; rank: number; tokens: number; books: number }[] }))
  words.forEach((f, i) => per[unitOfIndex(i)].words.push({ key: f.key, rank: i + 1, tokens: f.tokens, books: f.books }))
  return per.map((u) => {
    const pat = PATTERNS[u.unit]
    let fit: string
    if (u.island !== 3) fit = `파닉스 규칙 유닛 아님(${u.focus}) — 자주 보는 말·낱말로 넣음`
    else if (!pat) fit = `섞기 유닛(${u.focus}) — 정한 한 철자 규칙 없음`
    else { const ok = u.words.filter((w) => pat.spelled.test(w.key)).map((w) => w.key); fit = `${pat.ko}: ${ok.length}/${u.words.length} 맞음${ok.length ? ` (${ok.join('·')})` : ''}${ok.length < u.words.length ? ' · 나머지는 규칙 밖 — 자주 보는 말(통글자)로' : ''}` }
    return { island: u.island, unitInIsland: u.unitInIsland, unit: u.unit, title: u.title, focus: u.focus, last_course: u.lastN, words: u.words, phonics_fit: fit }
  })
}
const recPlacement = placement(recWords)

// ── 묶기 몫 · 낱말 몫 ──
const split = BAND_ROWS.map((d) => {
  const o = origSum.bands.find((b) => b.key === d.key)!, g = group0Sum.bands.find((b) => b.key === d.key)!
  const r = recSum.bands.find((b) => b.key === d.key)
  return { key: d.key, label: d.label, min: d.min, orig_have: o.have, orig_short: o.short, group_have: g.have, group_short: g.short, solved_by_grouping: Math.max(0, o.short - g.short), needs_words: g.short, rec_have: r ? r.have : null, rec_short: r ? r.short : null }
})

const assumptions = [
  `코스 차례 = 12차 course-fit-isl456 그대로(섬 1 DB 운영 manifest · 섬 2·3 앱 buildLetterIsland/buildPhonicsIsland · 섬 4~6 【근사】 CURRICULUM_UNITS newWords 를 유닛 5번째 코스에 더함 · 905코스 · 섬 끝 배운 낱말 74·247·498·847·1222·1597 확인).`,
  `12차 원래 셈 = 앱 readAloudChoice·bookCoverage 를 그대로 불러 다시 셈 — 섬별 첫 등장 ${JSON.stringify(origSum.byIsland)} 가 12차와 같음을 확인. 이 파일의 엔진을 앱 셈 모드로 돌린 결과도 ${loaded.books.length}권 모두 같음(첫 읽어 주기·첫 혼자 읽기 코스).`,
  '판정 기준은 12차 그대로: 섬 1~3 코스 = 읽어 주기 95%(readAloudChoice — 기능어 39 뺀 뜻 낱말 · 바닥 80% · 미리 만나기 셋 이하) 또는 혼자 읽기 98%(bookCoverage — 기능어 42 는 분모에만), 섬 4~6 코스 = 혼자 읽기 98% 만.',
  '묶기 셈(앱 셈 아님): 굽은 따옴표 ’‘ → \' · 앞뒤 따옴표 떼기 · 끝 \'s 떼기 · 낱말이 아래 후보 중 하나라도 알면 앎 — 불규칙 표(IRREGULAR, 파일에 있음) · -s/-es/-ies(앱과 같음) · -ied→y · -ed(e 꼴·떼기·겹자음) · -ing(+e·떼기·겹자음). 새 규칙(-ed·-ing)은 기능어 기본형을 만들지 않고(shed→she 막음) 떼고 남은 줄기가 너무 짧으면 쓰지 않는다(used→us 막음). -eed 낱말·명사로 굳은 -ing(building·morning·evening·thing 등 ED_KEEP·ING_KEEP)은 묶지 않는다. 비교급 -er/-est·-ly·대명사 꼴(me·him·them·us)·줄임꼴(don\'t·i\'m — 앞뒤 떼지 않음)은 묶지 않는다.',
  "따옴표 정규화는 ’ ‘ 와 그 밖의 어포스트로피 꼴(ʼ ` ´)까지 ' 로 바꾼다. 빈도표의 묶음 열쇠만 sometimes·always·clothes 같은 꼴은 낱말 그대로 둔다(KEY_KEEP — 알기 판정은 그대로). I'm·I'll·I've 와 Mr·Mrs·Ms·Dr 는 늘 대문자라도 고유명사로 보지 않는다.",
  '(참고) 고유명사 앎 줄·훑기 = 고유명사 추정 꼴을 처음부터 아는 것으로 둔 민감도. 앱 셈에는 이런 처리가 없다 — 이름이 막는 몫을 가르기 위해서만 쓴다.',
  '혼자 읽기 묶기 셈에서는 불규칙 기본형이 기능어 42(do·have·be)면 그 꼴(did·had·were)을 안다. 읽어 주기 묶기 셈에서는 앱처럼 배운 낱말만 앎(기능어 39 는 분모에서 빠질 뿐).',
  '빈도표 = 묶기 셈 혼자 읽기 토큰(기능어 42 제외)에서 코스 1,597 낱말(섬 6 끝 배운 낱말)로 알 수 없는 토큰을 묶음 열쇠(불규칙 기본형 → 말뭉치에 실제로 나오는 규칙 기본형 → 낱말 그대로)로 모음. 고유명사 추정(말뭉치 어디서도 소문자로 시작하지 않음)·한 글자는 순위에서 뺌(properTop 에 따로).',
  `넣는 자리 = 섬 3~5 가르치는 유닛 ${U}개(섬 3 의 되짚기 5 · 섬 4 되짚기 5 · 섬 5 되짚기 5 = ${reviewUnits.length}유닛 제외 — 되짚기 유닛은 새 낱말 0 인 복습 유닛이라). 유닛당 4 → ${PER_UNIT * U}자리. 빈도 순으로 앞 유닛부터 넷씩(1~4위 → 섬3 첫 유닛 …). ${PER_UNIT * U}개를 넘으면 다섯째·여섯째…를 앞 유닛부터 하나씩 돌려 넣는다(훑기 N>${PER_UNIT * U} 만 해당).`,
  '넣은 낱말은 그 유닛 끝(5번째) 코스에서 배운 낱말이 된다(섬 4~5 12차 근사와 같은 규칙 · 섬 3 도 같은 규칙으로 둠 — 실제 활동에 넣으면 그 유닛 1~4일째에 앞당겨질 수 있다).',
  '섬 1~2 코스(발행됨)는 그대로. 다만 묶기 셈은 섬 1~2 책 판정에도 적용되므로 가 구간 수는 셈 방식 때문에 바뀔 수 있다(코스 변경 아님).',
  '구간(코스 기준): 가 = 첫 등장 섬 1 · 나 = 섬 2~3 · 다 = 섬 4~5 · 라 섬6 = 섬 6(band-stock BANDS 의 섬 묶음 그대로 · 최소 30·40·80·60). 한 책은 처음 나오는 섬 한 곳에만 센다.',
  '열린 바다(코스 기준 · 최소 150) = 섬 6 끝 코스(905)의 아는 낱말로 혼자 읽기 98% 가 되는 책 중 쓰임 판정에 open 구간이 있는 책(band-stock usesOpenSea · loadStockBooks 의 play_usage). 섬 구간과 겹쳐 센다(앱 bandsOf 와 같이 한 책이 두 줄에). 12차는 재고 수 없이 「쓰임 open 404 중 섬 6 끝에도 안 나오는 400」만 적었다(남은 4 중 1권은 섬 1~3 읽어 주기로만 나오고 혼자 읽기 98% 는 안 됨) → 이 정의로 12차 원래 셈 열린 바다 = ' + origSum.bands.find((b) => b.key === 'ra_sea')!.have + '. 「섬 6 끝까지 어떤 길로든 나오는 책 중 쓰임 open」은 JSON table[].sea_any_open. 쉬운 책 최소(100)는 재지 않음.',
  '재고는 「가진 책」 기준(권리·낭독·관문 조건 무시) — 앱 band-stock 의 개발 열림 수가 아니다.',
  `본문 없음(page_words 없음) 꾸러미는 575권 밖 — 지금 ${loaded.noText.length}권(12차 때 ${r12Check?.r12_no_page_text ?? '?'}권 · 그 뒤 쪽 글 없는 꾸러미가 늘었음). 쪽 글 있는 575권은 12차와 같은 책이고 12차 원래 셈의 책별 첫 코스도 모두 같다(${r12Check ? '대조함' : '대조 파일 없음'}).`,
]

const out = {
  made_with: 'frequent-words.mts · 코스 차례·책 = course-fit-isl456(12차)와 같음 · 묶기 셈은 이 파일 엔진(앱 셈 모드 대조 통과)',
  now: now.toISOString(),
  courses: { total: LAST, last_isl3: lastIsl3, island_end_learned: islandEnd, check_same_as_r12: check },
  books: loaded.books.length, no_page_text: loaded.noText.length, stock_books_for_usage: stock.length, r12_check: r12Check,
  slots: { units: U, per_unit: PER_UNIT, capacity: PER_UNIT * U, review_units_excluded: reviewUnits, units_list: slotUnits.map((u) => ({ unit: u.unit, island: u.island, unitInIsland: u.unitInIsland, title: u.title, last_course: u.lastN })) },
  irregular_table: IRREGULAR, ed_keep: [...ED_KEEP], ing_keep: [...ING_KEEP],
  corpus_tokens: { all: allTokens, function42: fwTokens, course_known: courseTokens, outside_course: allTokens - fwTokens - courseTokens, outside_keys: freqAll.length, ranked_keys: ranked.length },
  freq_top300: ranked.slice(0, 300).map((f, i) => ({ rank: i + 1, word: f.key, tokens: f.tokens, books: f.books, forms: Object.entries(f.forms).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w, c]) => `${w}×${c}`).join(' ') })),
  freq_301_1000: ranked.slice(300, 1000).map((f) => [f.key, f.tokens, f.books]),
  proper_top30: properTop.map((f) => ({ word: f.key, tokens: f.tokens, books: f.books })),
  table: tableRows.map((r) => ({ label: r.label, n: r.n, first_open_by_island: r.sum.byIsland, bands: r.sum.bands, all_met: r.sum.allMet, sea_any_open: r.sum.seaAnyOpen })),
  proper_sensitivity: properRows.map((r) => ({ label: r.label, n: r.n, first_open_by_island: r.sum.byIsland, bands: r.sum.bands, all_met: r.sum.allMet })), proper_forms_count: PROPER.size,
  split,
  min_n: { order_by_tokens: { ...metFreq, refined_all_met_n: recAllN, refined_na_da_sea_n: recNdsN, refined_per_band: recPerBand }, order_by_books_sensitivity: metDf, proper_known_sensitivity: metProper, scan_step: STEP, scan_max: NMAX },
  recommendation: { n: recN, kind: recKind, all_bands_met: recAllN != null, first_open_by_island: recSum.byIsland, bands: recSum.bands, words: recWords.map((f) => f.key), placement: recPlacement },
  remains,
  scan_by_tokens: scanFreq.map((r) => ({ n: r.n, i: r.byIsland, b: Object.fromEntries(r.bands.map((b) => [b.key, b.have])) })),
  scan_by_books: scanDf.map((r) => ({ n: r.n, i: r.byIsland, b: Object.fromEntries(r.bands.map((b) => [b.key, b.have])) })),
  books_rows: loaded.books.map((b, i) => ({ id: b.id, title: b.title, kind: b.kind, sea_usage: seaUsage(b.id), orig_open: orig[i].open, orig_island: orig[i].island, group_open: group0[i].open, group_island: group0[i].island, rec_open: recRes[i].open, rec_island: recRes[i].island })),
  assumptions,
}
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify(out) + '\n')

// ── md(표) ──
const bandKo: Record<string, string> = { ga: '가 섬1', na: '나 섬2~3', da: '다 섬4~5', ra_island: '라 섬6', ra_sea: '열린 바다' }
if (val('md')) {
  const L: string[] = []
  L.push('# 자주 쓰는 낱말 갈래 — 14차(읽기만)', '', `만든 것: \`scripts/play/open-books/frequent-words.mts\` · 시각 주입 ${now.toISOString()} · 결과 JSON \`reviews/r14/frequent-words.json\` · 배치 안 \`docs/vocaflow-2.0/PLAY_FREQUENT_WORDS_PLAN.md\``, '')
  L.push(`책 ${loaded.books.length}권 = 12차와 같은 책${r12Check ? '(12차 결과 파일과 책·책별 첫 코스 모두 같음)' : ''} · 본문 없음 ${loaded.noText.length}권 밖(12차 때 ${r12Check?.r12_no_page_text ?? '?'} — 그 뒤 쪽 글 없는 꾸러미가 늘었음) · 코스 905(섬 끝 배운 낱말 74·247·498·847·1222·1597 확인) · 12차 원래 셈 재현 일치 · 이 파일 엔진을 앱 셈 모드로 돌린 결과도 ${loaded.books.length}권 모두 앱 함수와 같음.`, '')
  L.push(`말뭉치 토큰 ${allTokens} = 기능어 42 ${fwTokens} · 코스 낱말로 앎(묶기) ${courseTokens} · 코스 밖 ${allTokens - fwTokens - courseTokens}(묶음 ${freqAll.length}개 · 고유명사 추정·한 글자 뺀 순위 ${ranked.length}개).`, '')
  L.push('## 1. 섬별 첫 등장 책 수 · 구간 재고', '', `넣는 자리 = 섬 3~5 가르치는 유닛 ${U}개(되짚기 ${reviewUnits.length}유닛 제외) × 4 = ${PER_UNIT * U}. 섬 1~2 코스 그대로.`, '')
  L.push('| 묶음 | 섬1 | 섬2 | 섬3 | 섬4 | 섬5 | 섬6 | 끝내 안 나옴 | 가(30) | 나(40) | 다(80) | 라 섬6(60) | 열린 바다(150) | 모두 채움 |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|')
  const cell = (b: { have: number; met: boolean; short: number }) => b.met ? `${b.have} 채움` : `${b.have} (−${b.short})`
  for (const r of tableRows) { const s = r.sum, bi = s.byIsland as Record<string, number>; L.push(`| ${r.label} | ${bi.island1} | ${bi.island2} | ${bi.island3} | ${bi.island4} | ${bi.island5} | ${bi.island6} | ${bi.never} | ${s.bands.map(cell).join(' | ')} | ${s.allMet ? '예' : '아니오'} |`) }
  for (const r of properRows) { const s = r.sum, bi = s.byIsland as Record<string, number>; L.push(`| ${r.label} | ${bi.island1} | ${bi.island2} | ${bi.island3} | ${bi.island4} | ${bi.island5} | ${bi.island6} | ${bi.never} | ${s.bands.map(cell).join(' | ')} | ${s.allMet ? '예' : '아니오'} |`) }
  L.push('', `(참고) 줄 = 고유명사 추정 꼴 ${PROPER.size}개(말뭉치 어디서도 소문자로 시작하지 않음 · I'm 류·Mr/Dr 제외)을 처음부터 아는 것으로 — 앱 셈에 없는 가정, 이름이 막는 몫을 가르는 용도.`)
  const metCount = (s: (typeof tableRows)[number]['sum']) => s.bands.filter((b) => b.key !== 'ga').filter((b) => b.met).length
  L.push('', `채움 수(나·다·라 섬6·열린 바다 넷 중): ${tableRows.map((r) => `${r.label.replace(/\(.*\)/, '').trim()} ${metCount(r.sum)}/4`).join(' · ')}`, '')
  L.push('## 2. 묶기만으로 풀리는 몫 · 낱말을 더해야 풀리는 몫', '', '| 구간(최소) | 12차 원래 재고 · 모자람 | 묶기만 재고 · 모자람 | 묶기로 풀림 | 낱말로 풀어야 함 | 권고 묶음 재고 · 모자람 |', '|---|---:|---:|---:|---:|---:|')
  for (const s of split) L.push(`| ${bandKo[s.key]} (${s.min}) | ${s.orig_have} · ${s.orig_short} | ${s.group_have} · ${s.group_short} | ${s.solved_by_grouping} | ${s.needs_words} | ${s.rec_have ?? '-'} · ${s.rec_short ?? '-'} |`)
  L.push('', '## 3. 재고 최소를 채우는 가장 작은 묶음(빈도 순 · 10 단위로 훑고 1 단위로 다듬음)', '', '| 구간 | 처음 채우는 N | 훑은 범위 최대 재고(그때 N) |', '|---|---:|---:|')
  for (const k of ['ga', 'na', 'da', 'ra_island', 'ra_sea']) { const p = metFreq.per_band[k]; L.push(`| ${bandKo[k]} (${p.min}) | ${(recPerBand as Record<string, number | null>)[k] ?? (k === 'ga' ? (p.first_met_n ?? '못 채움') : '못 채움')} | ${p.max_have} (N=${p.max_at_n}) |`) }
  L.push('', `- 다섯 구간 모두: ${recAllN ?? `훑은 범위(N ≤ ${NMAX})에서 못 채움`} · 나·다·열린 바다: ${recNdsN ?? '못 채움'}`)
  L.push(`- 참고(고유명사 앎 · 빈도 순): 모두 ${metProper.all_met_n ?? '못 채움'} · 나·다·열린 바다 ${metProper.na_da_sea_met_n ?? '못 채움'} · 구간별 ${['na', 'da', 'ra_island', 'ra_sea'].map((k) => `${bandKo[k]} ${metProper.per_band[k].first_met_n ?? `못 채움(최대 ${metProper.per_band[k].max_have})`}`).join(' · ')} (10 단위)`)
  L.push(`- 참고(책 수 순으로 고를 때): 모두 ${metDf.all_met_n ?? '못 채움'} · 나·다·열린 바다 ${metDf.na_da_sea_met_n ?? '못 채움'} · 구간별 ${['na', 'da', 'ra_island', 'ra_sea'].map((k) => `${bandKo[k]} ${metDf.per_band[k].first_met_n ?? '못 채움'}`).join(' · ')} (10 단위)`, '')
  {
    const R = remains.at_rec, NA = R.na_candidates_at_isl3_end
    L.push(`**권고 묶음 = ${recN}** (${recKind === 'all_met' ? '다섯 구간 모두 채움' : recKind === 'na_da_sea_met' ? '나·다·열린 바다 채움' : `어느 묶음도 모두 채우지 못함 → 유닛당 넷 규칙의 최대 ${PER_UNIT * U}`}). 그때 남는 것: 섬 6 끝에도 안 나옴 ${R.never}권(섬 6 끝 커버리지 중앙값 ${R.never_end_coverage.median}% · 95% 이상 ${R.never_end_ge95}권) · 그 책들의 모르는 토큰 ${R.never_unknown_tokens} 이 낱말 ${R.never_unknown_keys}개에 흩어짐(절반 ${R.keys_for_half_of_unknown}개 · 80% ${R.keys_for_80pct_of_unknown}개) · 나 후보(섬 3 끝까지 안 나온 ${NA.not_open_by_isl3}권) 읽어 주기 비율 90% 이상 ${NA.aloud_ge90} · 85% 이상 ${NA.aloud_ge85} · 80% 이상 ${NA.aloud_floor80}(중앙값 ${NA.aloud_quart.median}%).`, '')
    L.push(`남은 모르는 낱말 위 30(권고 시점): ${R.never_unknown_top30.map((x) => `${x.w}×${x.tokens}(${x.books}권)`).join(' · ')}`, '')
    L.push(`나 후보 가까운 15권(섬 3 끝 · 읽어 주기 % / 혼자 읽기 % / 뜻 낱말 토큰): ${NA.top15.map((x) => `${x.title} ${x.aloud}/${x.alone}/${x.aloud_tokens}`).join(' · ')}`, '')
  }
  L.push('### 훑기(빈도 순 · 50 단위 발췌)', '', '| N | 섬1 | 섬2 | 섬3 | 섬4 | 섬5 | 섬6 | 안 나옴 | 나 | 다 | 라 섬6 | 열린 바다 |', '|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
  for (const r of scanFreq.filter((x) => x.n % 50 === 0 && (x.n <= 600 || x.n % 200 === 0))) { const bi = r.byIsland as Record<string, number>, b = Object.fromEntries(r.bands.map((x) => [x.key, x.have])); L.push(`| ${r.n} | ${bi.island1} | ${bi.island2} | ${bi.island3} | ${bi.island4} | ${bi.island5} | ${bi.island6} | ${bi.never} | ${b.na} | ${b.da} | ${b.ra_island} | ${b.ra_sea} |`) }
  L.push('', '## 4. 코스 밖 낱말 빈도 위 300(묶기 셈 · 고유명사 추정 뺌)', '', '| # | 낱말 | 총 빈도 | 책 수 | 꼴 |', '|---:|---|---:|---:|---|')
  for (const f of out.freq_top300) L.push(`| ${f.rank} | ${f.word} | ${f.tokens} | ${f.books} | ${f.forms} |`)
  L.push('', `고유명사 추정(순위에서 뺌) 위 30: ${properTop.map((f) => `${f.key}×${f.tokens}(${f.books}권)`).join(' · ')}`, '', '## 근사·가정', '', ...assumptions.map((a) => `- ${a}`), '', '불규칙 표(IRREGULAR): ' + Object.entries(IRREGULAR).filter(([k]) => !k.endsWith('_')).map(([k, v]) => `${k}→${v}`).join(' · '), '')
  fs.writeFileSync(val('md')!, L.join('\n'))
}

// ── 배치 안(plan) ──
if (val('plan')) {
  const L: string[] = []
  L.push('# Play 자주 쓰는 낱말 갈래 — 배치 안(14차 계산 · 설계 초안)', '', `근거: \`scripts/play/open-books/frequent-words.mts\`(읽기만 · 시각 주입 ${now.toISOString()}) → \`scripts/play/open-books/reviews/r14/frequent-words.md\`·\`.json\`. 코스 파일·DB 는 바꾸지 않았다 — 이 문서는 넣을 낱말과 자리만 정한다.`, '')
  L.push('## 무엇을 하나', '', `- 575권(쪽 글 있는 책)에서 코스 1,597 낱말과 기능어 42 밖에서 가장 자주 나오는 낱말 **${recN}개**를 섬 3~5 가르치는 유닛에 **유닛당 넷씩**(빈도 순 · 앞 유닛부터) 더한다.`, '- 함께 **기본형 묶기**(굽은 따옴표 정규화 · said·went 같은 불규칙 표 · -ed·-ing·-s 원형)를 책 판정 셈에 넣는 것이 전제다 — 낱말만 더하고 셈을 앱 그대로 두면 이 숫자가 나오지 않는다(아래 표 「묶기만」 참조).', '- **섬 1~2 코스(발행됨)는 그대로다.** 낱말·활동·순서 어느 것도 바꾸지 않는다.', `- 되짚기 유닛 ${reviewUnits.length}개(${reviewUnits.join(' · ')})에는 넣지 않는다(새 낱말 0 인 복습 유닛).`, '')
  L.push('## 권고 묶음의 효과(코스 기준 재고)', '', '| | 섬1 | 섬2 | 섬3 | 섬4 | 섬5 | 섬6 | 안 나옴 | 나(40) | 다(80) | 라 섬6(60) | 열린 바다(150) |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
  const line = (label: string, s: ReturnType<typeof summarize>) => { const bi = s.byIsland as Record<string, number>; const b = (k: string) => { const x = s.bands.find((y) => y.key === k)!; return x.met ? `${x.have} 채움` : `${x.have} (−${x.short})` }; L.push(`| ${label} | ${bi.island1} | ${bi.island2} | ${bi.island3} | ${bi.island4} | ${bi.island5} | ${bi.island6} | ${bi.never} | ${b('na')} | ${b('da')} | ${b('ra_island')} | ${b('ra_sea')} |`) }
  line('12차 원래 셈', origSum); line('묶기만', group0Sum); for (const r of tableRows.filter((x) => x.n && x.n !== recN)) line(`묶기 + ${r.n}`, r.sum); line(`**권고: 묶기 + ${recN}**`, recSum)
  L.push('', recKind === 'all_met' ? `다섯 구간 모두 채우는 가장 작은 묶음 = ${recAllN}.` : recKind === 'na_da_sea_met' ? `다섯 구간을 모두 채우는 묶음은 훑은 범위(N ≤ ${NMAX})에 없다. 권고 ${recN} = 나·다·열린 바다를 모두 채우는 가장 작은 묶음.` : `**어느 묶음도 재고 최소를 채우지 못한다.** 300 까지는 물론, 넘친 낱말을 유닛마다 다섯째·여섯째…로 돌려 넣어 N=${NMAX} 까지 훑어도 라 섬6 만 N=${recPerBand.ra_island ?? '-'} 에서 채우고(유닛당 17~18 낱말 — 비현실) 나·다·열린 바다는 끝까지 못 채운다. 그래서 권고 = 유닛당 넷 규칙으로 넣을 수 있는 최대 **${recN}개**(자리 ${PER_UNIT * U} 꽉 채움). 낱말 갈래는 다·라·열린 바다의 「일부」를 푸는 수단이고, 나머지는 책 쪽(짧고 쉬운 책 확보·자체 이야기)으로 풀어야 한다.`, '')
  {
    const R = remains.at_rec, B0 = remains.at_group0, NA = R.na_candidates_at_isl3_end
    L.push('## 남는 것(권고 묶음 시점)', '',
      `- 섬 6 끝에도 안 나오는 책 ${R.never}권(묶기만 ${B0.never}권) — 섬 6 끝 혼자 읽기 커버리지 중앙값 ${R.never_end_coverage.median}%(묶기만 ${B0.never_end_coverage.median}%) · 95% 이상 ${R.never_end_ge95}권 · 90% 이상 ${R.never_end_ge90}권.`,
      `- 그 책들의 모르는 토큰 ${R.never_unknown_tokens} 은 낱말 ${R.never_unknown_keys}개에 흩어져 있다 — 절반을 덮는 데 ${R.keys_for_half_of_unknown}개, 80% 에 ${R.keys_for_80pct_of_unknown}개가 든다(긴 꼬리). 위 30: ${R.never_unknown_top30.map((x) => `${x.w}×${x.tokens}(${x.books}권)`).join(' · ')}.`,
      `- 나(섬 2~3): 섬 3 끝 코스까지 안 나온 책 ${NA.not_open_by_isl3}권 중 읽어 주기 뜻 낱말 비율 90% 이상 ${NA.aloud_ge90}권 · 85% 이상 ${NA.aloud_ge85}권 · 바닥 80% 이상 ${NA.aloud_floor80}권(중앙값 ${NA.aloud_quart.median}%). 섬 3 에 넣는 낱말(앞 ${slotUnits.filter((u) => u.island === 3).length * PER_UNIT}개)로는 나 구간이 늘지 않는다 — 섬 3 끝 배운 낱말 ${islandEnd.island3}+α 로 95% 가 되는 책이 거의 없다. 가까운 책: ${NA.top15.slice(0, 8).map((x) => `${x.title}(${x.aloud}%)`).join(' · ')}.`,
      `- 이름 몫(참고 · 고유명사 추정 꼴을 아는 것으로): 묶기 + ${recN} 에서 ${properRows[1].sum.bands.filter((b) => b.key !== 'ga').map((b) => `${bandKo[b.key]} ${b.have}${b.met ? ' 채움' : ` (−${b.short})`}`).join(' · ')} · 안 나옴 ${(properRows[1].sum.byIsland as Record<string, number>).never}권. 고유명사를 알아도 ${properRows[1].sum.allMet ? '모두 채운다' : '모두 채우지는 못한다'}. 훑기(고유명사 앎)로 구간별 처음 채우는 N: ${['na', 'da', 'ra_island', 'ra_sea'].map((k) => `${bandKo[k]} ${metProper.per_band[k].first_met_n ?? `못 채움(최대 ${metProper.per_band[k].max_have})`}`).join(' · ')}.`,
      '- 라 섬6: 낱말을 섬 3~5 에만 넣으면 책이 섬 6 보다 앞(섬 5)에서 열리는 몫이 늘어 섬 6 첫 등장은 천천히만 는다 — 섬 6 구간은 섬 6 유닛 낱말 또는 섬 6 수준 책으로 채우는 것이 맞다.', '')
  }
  L.push('## 유닛마다 넣을 넷', '', '| 섬-유닛 | 유닛 | 끝 코스 | 넣을 낱말(순위·총 빈도·책 수) | 파닉스 규칙 참고 |', '|---|---|---:|---|---|')
  for (const u of recPlacement) L.push(`| ${u.island}-${u.unitInIsland} | ${u.title} (\`${u.unit}\`) | ${u.last_course} | ${u.words.map((w) => `${w.key}(${w.rank}·${w.tokens}·${w.books}권)`).join(', ') || '—'} | ${u.phonics_fit} |`)
  L.push('', '## 근사·가정', '', ...assumptions.map((a) => `- ${a}`), '', '- 파닉스 참고는 섬 3 유닛의 앱 철자 패턴(phonics-island.ts PATTERNS 사본)에 낱말이 맞는지 정규식으로만 본 것 — 소리(IPA) 검증이 아니다. 규칙 밖 낱말은 「자주 보는 말」(통글자)로 가르친다는 전제.', '- 실제 학습 효과·아이 반응은 재지 않았다(코스 기준 「가진 책」이 열리는 수만).', '')
  fs.writeFileSync(val('plan')!, L.join('\n'))
}
console.log(JSON.stringify({ table: out.table.map((t) => ({ l: t.label, i: t.first_open_by_island, b: t.bands.map((b) => `${b.key}:${b.have}${b.met ? '✓' : ''}`).join(' ') })), split, min_n: out.min_n, rec: recN, slots: out.slots.capacity, top20: ranked.slice(0, 20).map((f) => `${f.key}:${f.tokens}/${f.books}`) }, null, 1))
