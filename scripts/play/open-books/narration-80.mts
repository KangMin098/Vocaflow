// scripts/play/open-books/narration-80.mts
// 열리는 책 16차 — 낭독을 더 만들 책 80권 고르기(읽기만 · DB·Storage 쓰기 0 · 대기열·차례·장부 파일 쓰기 0 · TTS 호출 0 · 시각은 주입 · 시계를 읽지 않는다).
// 사용자 결정(16차): 들으며 읽기 문턱 95% · 이름은 모르는 낱말로 세지 않음 · 자주 쓰는 낱말 300 을 섬 3~5 에.
// 셈 엔진 = 15차 names-listen.mts 13~526행 그대로(그 파일은 최상위에서 실행되므로 import 하지 않는다 · 아래 「15차 그대로」 구간).
//   바꾼 곳은 하나: 책 읽기 뒤 --base-ids <15차 listen-threshold.json> 이 있으면 이름 판정·300·빈도·시작 대조를 그 575권(books_rows)으로 고정하고,
//   그 뒤 생긴 책(쪽 글 있는 최신 꾸러미 중 목록 밖)은 평가(섬·구간)에만 넣는다. 575권 중 빠진 책이 있으면 멈춘다.
//   시작 대조(12차 원래 셈 · 엔진 앱 셈 · 14차 빈도 위 300)를 통과해야 16차 셈으로 간다.
// 16차: 낭독 완성 집합은 지금 DB(band-stock narrationComplete) · 대기열(queued/blocked)·완성 책은 후보에서 뺀다 · 권리·아이용에 막힌 책은 따로 표시하고 고르지 않는다.
//   요청 수 = main scripts/kids/voice/queue/cli.mjs buildScope(담기 assemble · config.mjs · 또렷한 벌만 · 장부 열쇠 dedupe) — 연출표 있는 책은 그 연출표, 없는 책은 꾸러미 page_words 로 draftDirection 임시 연출표.
// 실행(Vocaflow-play-method/apps/web — 앱 tsconfig 의 @/ 경로):
//   node --env-file=<main>/apps/web/.env.local --tls-max-v1.2 ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json
//   ../../../Vocaflow-play-method-admin/scripts/play/open-books/narration-80.mts --base-ids <r15 listen-threshold.json> --r12 <r12 json> --r14 <r14 json>
//   --out <json> --md <md> --books-out <txt> [--now <ISO>] [--start 2026-12-25] [--n 80] [--thr 0.95] [--queue-dir <main>/scripts/kids/voice/queue]
// ════════════════ 15차 그대로(names-listen.mts 13~526행 · 가져오기에 16차 것을 더함 · 책 집합 고정 옵션) ════════════════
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
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { draftDirection } from '../../../../Vocaflow-main-serving/apps/web/src/lib/play-content/narration'
// @ts-ignore .mjs(타입 없음)
import { buildScope, publishDirections } from '../../../../Vocaflow-main-serving/scripts/kids/voice/queue/cli.mjs'
// @ts-ignore .mjs(타입 없음)
import { loadConfig } from '../../../../Vocaflow-main-serving/scripts/kids/voice/queue/config.mjs'
// @ts-ignore .mjs(타입 없음)
import { totals } from '../../../../Vocaflow-main-serving/scripts/kids/voice/queue/assemble.mjs'
// @ts-ignore .mjs(타입 없음)
import { bookOrderComparator, itemRank } from '../../../../Vocaflow-main-serving/scripts/kids/voice/queue/book-order.mjs'
// @ts-ignore .mjs(타입 없음)
import { narrationTargets } from '../../../../Vocaflow-main-serving/scripts/kids/voice/queue/targets.mjs'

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
// ── 16차: 책 집합 고정(--base-ids) — 이름·300·빈도·시작 대조는 15차 575권, 그 뒤 생긴 책은 평가에만 ──
const loadedAll = await loadBooks()
const BASE_IDS: Set<string> | null = val('base-ids') ? new Set((JSON.parse(fs.readFileSync(val('base-ids')!, 'utf8')) as { books_rows: { id: string }[] }).books_rows.map((r) => r.id)) : null
if (BASE_IDS) { const miss = [...BASE_IDS].filter((id) => !loadedAll.books.some((b) => b.id === id)); if (miss.length) throw new Error(`고정 책 목록 중 지금 쪽 글 없는 책 ${miss.length}권 — ${miss.slice(0, 5).join(',')}`) }
const loaded = BASE_IDS ? { books: loadedAll.books.filter((b) => BASE_IDS.has(b.id)), noText: loadedAll.noText } : loadedAll
const extraBooks = BASE_IDS ? loadedAll.books.filter((b) => !BASE_IDS.has(b.id)) : []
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

// ════════════════ 16차 ════════════════
const THR = Number(val('thr') ?? 0.95)
const N_PICK = Number(val('n') ?? 80)
const START = val('start') ?? '2026-12-25'
const PRICE_UP = '2027-01-01' // 이날부터 값 두 배
const PER_DAY = 90 // 생산 70 + 고침 20 한 줄(book-order share_lanes)
const HERE16 = path.dirname(fileURLToPath(import.meta.url))
const QDIR = val('queue-dir') ?? path.resolve(HERE16, '../../../../Vocaflow-main-serving/scripts/kids/voice/queue')
const MAIN_ROOT = path.resolve(QDIR, '../../../..')
const readJ = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))
const queue = readJ(path.join(QDIR, 'queue.json')) as { items: { id: string; lane: string; state: string; priority: number; added?: string; seconds: number; segments: { key?: string; book_id?: string; set?: string; sentence?: string }[] }[] }
const ledger = readJ(path.join(QDIR, 'ledger.json')) as { clips: Record<string, unknown> }
const bookOrder = readJ(path.join(QDIR, 'book-order.json'))
const mainDirs = readJ(path.join(MAIN_ROOT, 'apps/web/src/lib/play-content/narration-directions.json')).directions as { book_id: string; title: string; sentences: { id: string; text: string; refrain_of?: string }[] }[]
const allDirs = publishDirections(mainDirs) as typeof mainDirs
const dirOf = new Map(allDirs.map((d) => [d.book_id, d]))
const { cast, cfg } = loadConfig()
const addDays = (k: string, n: number) => { const d = new Date(`${k}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

// ── 책 585(고정 575 + 평가에만 넣는 책) ──
const allFit = [...loaded.books, ...extraBooks]
const allPreps = [...prepsGroup, ...extraBooks.map((b) => prep(b, 'group'))]
const baseAll = [...base15, ...evalBooks(allPreps.slice(prepsGroup.length), la15, laA15)]
const stockOf = new Map(stock.map((s) => [s.bookId, s]))
function evalOne(i: number, narrated: boolean, thr: number): LRes {
  const p = allPreps[i], b = baseAll[i]
  const listen = narrated ? firstCov(p, la15, thr, isl4Start) : null
  const cands = [b.aloud, b.alone, listen].filter((x): x is number => x != null)
  const open = cands.length ? Math.min(...cands) : null
  const via = open == null ? null : b.aloud === open ? 'aloud' : b.alone === open ? 'alone' : 'listen'
  return { id: p.b.id, aloud: b.aloud, alone: b.alone, listen, open, island: open ? islandOfN(open) : null, via, sea: b.sea, seaListen: b.sea || (listen != null && seaUsage(p.b.id)) }
}
// 대조: 575권 부분은 15차 evalListen 과 같아야 한다
{
  const ref = evalListen(THR, narratedNow)
  const bad = ref.filter((r, i) => JSON.stringify(r) !== JSON.stringify(evalOne(i, narratedNow.has(r.id), THR)))
  if (bad.length) throw new Error(`evalOne 이 15차 evalListen 과 다르다 ${bad.length}권`)
}
const narr16 = new Set(allFit.filter((b) => narrationComplete(stockOf.get(b.id)?.narration ?? null)).map((b) => b.id))

// ── 대기열 ──
const inQueue = new Set<string>(), qKeys = new Set<string>()
for (const it of queue.items) if (it.state === 'queued' || it.state === 'blocked') for (const s of it.segments) { if (s.book_id) inQueue.add(s.book_id); if (s.key && it.state === 'queued') qKeys.add(s.key) }
/** 대기열(queued)이 끝나면 또렷한 벌이 모든 문장에 갖춰지는 책(연출표 열쇠가 장부 또는 queued 조각에) — 시작 재고에 넣는다. */
const clearKeys = (d: (typeof allDirs)[number]) => (narrationTargets([d], { model: cfg.model, perSegmentStyle: cfg.per_segment_style }) as { set: string; key?: string; text: string; voice: string; style: string; model: string; sentence: string; book_id: string }[]).filter((s) => s.set === 'clear')
const queueComplete = new Set<string>()
for (const [i, b] of allFit.entries()) {
  if (narr16.has(b.id) || !inQueue.has(b.id)) continue
  const { d } = directionFor(i) // 연출표 파일, 없으면 page_words 임시 연출표(또렷한 벌 열쇠 = 글+Sulafat+CLEAR_STYLE+모델 — 책과 무관하게 같은 글이면 같은 열쇠)
  const segs = buildScope({ cfg, cast, directions: [d], guideLines: { clips: [] }, index: {}, ledger: { clips: {} }, bookIds: [b.id], sets: ['clear'], include: { narration: true } }).fresh as { key: string }[]
  if (segs.length && segs.every((s) => ledger.clips[s.key] || qKeys.has(s.key))) queueComplete.add(b.id)
}
const narrStart = new Set([...narr16, ...queueComplete])

// ── 구간 셈 ──
const BKEYS = ['da', 'ra_island', 'ra_sea'] as const
const minOf = (k: string) => BAND_ROWS.find((d) => d.key === k)!.min
const bandOf = (r: LRes) => (r.island == null ? null : BAND_ROWS.find((d) => d.key !== 'ra_sea' && d.islands.includes(r.island!))?.key ?? null)
const resOf = (narr: ReadonlySet<string>) => allFit.map((b, i) => evalOne(i, narr.has(b.id), THR))
const haveOf = (rs: LRes[]) => ({ da: rs.filter((r) => r.island === 4 || r.island === 5).length, ra_island: rs.filter((r) => r.island === 6).length, ra_sea: rs.filter((r) => r.seaListen).length } as Record<string, number>)
const resNow = resOf(narr16), resStart = resOf(narrStart)
const startNow = haveOf(resNow), start = haveOf(resStart)

// ── 후보 ──
const rightsBad = (id: string) => { const s = stockOf.get(id); return !s || !(s.ageBand === 'kids' && s.licenseOk) || !!s.open?.reasons.some((x) => x.startsWith('kids_rights')) }
type Cand = { i: number; id: string; title: string; from: string | null; to: string | null; seaGain: boolean; withR: LRes; press: number; pressWords: string[]; rights: boolean; otherUnmet: string[] }
const cands: Cand[] = []
allFit.forEach((b, i) => {
  if (narrStart.has(b.id) || inQueue.has(b.id)) return
  const before = resStart[i], after = evalOne(i, true, THR)
  const from = bandOf(before), to = bandOf(after), seaGain = !before.seaListen && after.seaListen
  if (from === to && !seaGain) return
  const types = new Set<string>()
  if (after.open != null) for (const e of allPreps[i].alone.entries) if (minK(e, la15) > after.open) types.add(keyOf(e.w))
  const s = stockOf.get(b.id)
  const otherUnmet = s?.open ? [...new Set(s.open.reasons.map((x) => x.split('.')[0]))].filter((x) => x !== 'narration' && x !== 'kids_rights') : []
  cands.push({ i, id: b.id, title: b.title.replace(/ ★$/, ''), from, to, seaGain, withR: after, press: types.size, pressWords: [...types].sort(), rights: rightsBad(b.id), otherUnmet })
})
const blocked = cands.filter((c) => c.rights), open16 = cands.filter((c) => !c.rights)

// ── 책별 연출표·요청 ──
type DirX = (typeof allDirs)[number]
function directionFor(i: number): { d: DirX; provisional: boolean } {
  const b = allFit[i], d = dirOf.get(b.id)
  if (d) return { d, provisional: false }
  return { d: draftDirection({ id: b.id, title: b.title.replace(/ ★$/, ''), pages: b.pages.map((p) => p.text), island: null }) as unknown as DirX, provisional: true }
}
type Req = { id: string; seconds: number; book_id: string; segments: { key: string }[] }
const scopeOf = (ds: DirX[]) => buildScope({ cfg, cast, directions: ds, guideLines: { clips: [] }, index: {}, ledger, bookIds: ds.map((d) => d.book_id), sets: ['clear'], include: { narration: true } }) as { all: unknown[]; rejected: { id: string; why: string[] }[]; fresh: { key: string }[]; reused: unknown[]; requests: Req[] }
const perBook = new Map<string, { provisional: boolean; sentences: number; clearTargets: number; requests: number; fresh: number; rejected: number; seconds: number }>()
function bookCost(c: Cand) {
  if (!perBook.has(c.id)) {
    const { d, provisional } = directionFor(c.i)
    const sc = scopeOf([d])
    perBook.set(c.id, { provisional, sentences: d.sentences.length, clearTargets: clearKeys(d).length, requests: sc.requests.length, fresh: sc.fresh.length, rejected: sc.rejected.length, seconds: Math.round(sc.requests.reduce((a, r) => a + r.seconds, 0)) })
  }
  return perBook.get(c.id)!
}
open16.forEach(bookCost)

// ── 고르기(탐욕) ──
// 1단: 아직 모자란 구간(다·라 섬6·열린 바다)을 채우는 수가 가장 큰 책(15차 narrNeed 와 같은 이득 — 채운 구간을 최소 밑으로 떨어뜨리면 −2).
// 2단(셋 다 채운 뒤 N 권까지): 구간 하나라도 더하는 책(여유분) · 떨어뜨리는 책은 안 고름.
// 같은 이득이면 눌러 들어야 할 낱말 적은 책 → 요청 적은 책 → bookId.
const have = { ...start }
const gain1 = (c: Cand) => { let g = 0; if (c.to && c.to !== c.from && have[c.to] !== undefined && have[c.to] < minOf(c.to)) g++; if (c.seaGain && have.ra_sea < minOf('ra_sea')) g++; if (c.from && c.from !== c.to && have[c.from] !== undefined && have[c.from] - 1 < minOf(c.from)) g -= 2; return g }
const gain2 = (c: Cand) => { if (c.from && c.from !== c.to && have[c.from] !== undefined && have[c.from] - 1 < minOf(c.from)) return 0; return (c.to && c.to !== c.from && have[c.to] !== undefined ? 1 : 0) + (c.seaGain ? 1 : 0) }
const tie = (a: Cand, b: Cand) => a.press - b.press || bookCost(a).requests - bookCost(b).requests || a.id.localeCompare(b.id)
type Pick = Cand & { order: number; phase: 1 | 2; gain: number; adds: string[]; haveAfter: Record<string, number> }
const picks: Pick[] = []
let metAt: number | null = null
const used = new Set<string>()
while (picks.length < N_PICK) {
  const met = BKEYS.every((k) => have[k] >= minOf(k))
  if (met && metAt == null) metAt = picks.length
  const pickBy = (g: (c: Cand) => number) => {
    let best: Cand | null = null, bg = 0
    for (const c of open16) { if (used.has(c.id)) continue; const x = g(c); if (x > bg || (x === bg && x > 0 && best && tie(c, best) < 0)) { bg = x; best = c } }
    return { best, bg }
  }
  // 1단 후보가 바닥나면(모자란 구간을 더 채울 책 없음) 2단 여유분으로 N 권까지
  let { best, bg } = met ? pickBy(gain2) : pickBy(gain1)
  const phase2 = met || !best
  if (!best) ({ best, bg } = pickBy(gain2))
  if (!best) break
  used.add(best.id)
  const adds: string[] = []
  if (best.from && best.from !== best.to && have[best.from] !== undefined) { have[best.from]--; adds.push(`-${best.from}`) }
  if (best.to && best.to !== best.from && have[best.to] !== undefined) { have[best.to]++; adds.push(best.to) }
  if (best.seaGain) { have.ra_sea++; adds.push('ra_sea') }
  picks.push({ ...best, order: picks.length + 1, phase: phase2 ? 2 : 1, gain: bg, adds, haveAfter: { ...have } })
}
if (metAt == null && BKEYS.every((k) => have[k] >= minOf(k))) metAt = picks.length
const primary = (p: Pick) => (p.to && p.to !== p.from ? p.to : 'ra_sea')

// ── 대기열에 있으나 대기열만으로는 또렷한 벌이 다 갖춰지지 않는 책(후보에서 뺌) — 구간 기여·빠진 문장 요청 ──
const ledgerPlusQ = { clips: { ...ledger.clips, ...Object.fromEntries([...qKeys].map((k) => [k, true])) } }
const queueGap = allFit.flatMap((b, i) => {
  if (!inQueue.has(b.id) || narrStart.has(b.id)) return []
  const before = resStart[i], after = evalOne(i, true, THR)
  const from = bandOf(before), to = bandOf(after), seaGain = !before.seaListen && after.seaListen
  const { d, provisional } = directionFor(i)
  const sc = buildScope({ cfg, cast, directions: [d], guideLines: { clips: [] }, index: {}, ledger: ledgerPlusQ, bookIds: [b.id], sets: ['clear'], include: { narration: true } }) as { fresh: unknown[]; requests: Req[] }
  return [{ title: b.title.replace(/ ★$/, ''), bookId: b.id, from, to, seaGain, contributes: from !== to || seaGain, island: after.island, missing_segments: sc.fresh.length, missing_requests: sc.requests.length, direction: provisional ? 'provisional' : 'file', rights_blocked: rightsBad(b.id) }]
})
const gapContrib = queueGap.filter((g) => g.contributes)
// 고른 80권 + 대기열 빈 곳(기여하는 책)을 채우면 재고
const haveWithGap = { ...have }
for (const g of gapContrib) { if (g.rights_blocked) continue; if (g.from && g.from !== g.to && haveWithGap[g.from] !== undefined) haveWithGap[g.from]--; if (g.to && g.to !== g.from && haveWithGap[g.to] !== undefined) haveWithGap[g.to]++; if (g.seaGain) haveWithGap.ra_sea++ }

// ── 요청(80권 함께 — 책 사이 같은 열쇠도 dedupe) ──
const pickDirs = picks.map((p) => directionFor(p.i).d)
const scope80 = scopeOf(pickDirs)
const reqByBook = new Map<string, Req[]>()
for (const r of scope80.requests) { if (!reqByBook.has(r.book_id)) reqByBook.set(r.book_id, []); reqByBook.get(r.book_id)!.push(r) }
const newReqs = picks.flatMap((p) => reqByBook.get(p.id) ?? [])
const tot80 = totals(scope80.requests, cfg) as { requests: number; segments: number; seconds: number; minutes: number; audioTokens: number; dollars: number }
const inQueueKeys = scope80.fresh.filter((s) => qKeys.has(s.key)).length
const sumBook = picks.reduce((a, p) => a + bookCost(p).requests, 0)

// ── 범위 sha ──
const clearLines = pickDirs.flatMap((d) => clearKeys(d).map((s) => `${s.book_id}\t${s.sentence}\t${s.text}`)).sort()
const rangeSha = crypto.createHash('sha256').update(clearLines.join('\n')).digest('hex')
const booksText = picks.map((p) => p.id).join('\n') + '\n'
const booksSha = crypto.createHash('sha256').update(booksText).digest('hex')

// ── 날짜 어림 ──
const sentProd = queue.items.filter((i) => i.lane === 'production' && ['done', 'fix', 'split'].includes(i.state)).length
const fixRatio = queue.items.filter((i) => i.lane === 'fix').length / sentProd
const cmp = bookOrderComparator(bookOrder)
const queued = queue.items.filter((i) => i.state === 'queued' && i.lane !== 'test').sort((a, b) => cmp(a, b) || a.priority - b.priority || (a.added ?? '').localeCompare(b.added ?? '') || a.id.localeCompare(b.id))
const NONBOOK = bookOrder.nonbook_rank ?? 3000
const head = queued.filter((it) => itemRank(it, bookOrder) < NONBOOK), tail = queued.filter((it) => itemRank(it, bookOrder) >= NONBOOK)
const reqDollars = (r: Req) => Math.round(r.seconds * cfg.tokens_per_second) * cfg.dollars_per_million / 1e6
function simulate(where: 'ga' | 'na', withFix: boolean) {
  const mult = withFix ? 1 + fixRatio : 1
  const seq: ({ kind: 'old' } | { kind: 'new'; r: Req })[] = where === 'ga'
    ? [...queued.map(() => ({ kind: 'old' as const })), ...newReqs.map((r) => ({ kind: 'new' as const, r }))]
    : [...head.map(() => ({ kind: 'old' as const })), ...newReqs.map((r) => ({ kind: 'new' as const, r })), ...tail.map(() => ({ kind: 'old' as const }))]
  let cum = 0, dec = 0, jan = 0, decReq = 0, janReq = 0, firstNew: string | null = null, lastNew = START, lastAll = START
  const bookDay = new Map<string, string>()
  for (const x of seq) {
    cum += mult
    const day = addDays(START, Math.ceil(cum / PER_DAY - 1e-9) - 1)
    lastAll = day
    if (x.kind !== 'new') continue
    firstNew ??= day; lastNew = day
    const usd = reqDollars(x.r) * mult
    if (day < PRICE_UP) { dec += usd; decReq++ } else { jan += usd * 2; janReq++ }
    const cur = bookDay.get(x.r.book_id); if (!cur || day > cur) bookDay.set(x.r.book_id, day)
  }
  const byDec = picks.filter((p) => (bookDay.get(p.id) ?? START) < PRICE_UP)
  const bandDec = Object.fromEntries(['da', 'ra_island', 'ra_sea'].map((k) => [k, byDec.filter((p) => primary(p) === k).length]))
  return { where, with_fix: withFix, mult: Math.round(mult * 1000) / 1000, first_new_day: firstNew, last_new_day: lastNew, last_day_all: lastAll, books_done_by_1231: byDec.length, books_done_by_1231_by_band: bandDec, requests_dec: decReq, requests_jan: janReq, usd_dec: Math.round(dec * 100) / 100, usd_jan: Math.round(jan * 100) / 100, usd_total: Math.round((dec + jan) * 100) / 100, book_day: Object.fromEntries(bookDay) }
}
const sims = [simulate('ga', false), simulate('ga', true), simulate('na', false), simulate('na', true)]

// ── 쓰기 ──
const stepLabel = (n: number | null) => (n == null ? '-' : `섬${steps[n - 1].island} ${steps[n - 1].unit} d${steps[n - 1].day} (#${n})`)
const bandKo: Record<string, string> = { da: '다(섬4~5)', ra_island: '라 섬6', ra_sea: '열린 바다' }
const rows = picks.map((p) => { const c = bookCost(p); return { order: p.order, phase: p.phase, band: primary(p), adds: p.adds, title: p.title, bookId: p.id, island: p.withR.island, course: p.withR.open, course_label: stepLabel(p.withR.open), via: p.withR.via, from_band: p.from, press_words: p.press, press_list: p.pressWords, sentences: c.sentences, clear_targets: c.clearTargets, requests_alone: c.requests, requests_in_80: reqByBook.get(p.id)?.length ?? 0, seconds: c.seconds, direction: c.provisional ? 'provisional' : 'file', other_unmet: p.otherUnmet } })
const assumptions = [
  `15차 엔진 그대로(names-listen.mts 13~526행) · 이름 판정·300·빈도·시작 대조 = 15차 575권 고정(--base-ids · 대조 통과). 그 뒤 생긴 쪽 글 책 ${extraBooks.length}권은 평가에만(${extraBooks.map((b) => b.title.replace(/ ★$/, '')).join(' · ')}).`,
  `들으며 읽기 ${Math.round(THR * 100)}% = 섬 4 첫 코스(${isl4Start})부터, 낭독 있는 책만, 혼자 읽기 셈(이름 앎 · 300 · 묶기)이 문턱 이상이면 그 코스에서 연다. 섬 1~3 은 읽어 주기 95% · 혼자 98% 그대로.`,
  `시작 재고 = 지금 낭독 완성(DB 꾸러미 narrationComplete ${narr16.size}권) + 대기열(queued)이 끝나면 또렷한 벌 모든 문장이 갖춰지는 책 ${queueComplete.size}권. 후보 = 그 밖이고 대기열(queued·blocked) 조각에 없는 책 중 낭독을 더하면 구간이 바뀌거나 열린 바다에 드는 책.`,
  '권리·아이용(band-stock ageBand=kids && licenseOk, 또는 관문 사유 kids_rights)에 막힌 후보는 고르지 않고 따로 표시한다(어차피 못 엶).',
  '고르기 = 탐욕: 1단은 아직 모자란 구간을 채우는 수(다·라 섬6·바다 · 둘 다면 2 · 채운 구간을 최소 밑으로 떨어뜨리면 −2)가 큰 책, 셋 다 채운 뒤 N 권까지는 구간 하나라도 더하는 책(여유). 같은 이득이면 눌러 들을 낱말 적은 책 → 요청 적은 책 → bookId. 구간별 몫은 비례 배분이 아니라 이 탐욕의 결과다.',
  '눌러 들을 낱말 = 열리는 코스 시점 모르는 묶음 열쇠(타입) 수 · 이름·기능어 42 제외(15차 pressStats 와 같음).',
  '요청 수 = main cli.mjs buildScope(또렷한 벌만 · 글 검사 · 장부 ledger.json 열쇠 dedupe · assemble: 문장 14개 이하 · 요청 6분 이하 · config.mjs/cast quota). 연출표 = narration-directions.json + publishDirections 의 *-directions.json(같은 책이면 앞 파일), 없으면 꾸러미 page_words 를 draftDirection 으로 나눈 임시 연출표(또렷한 벌은 늘 Sulafat 한 목소리·CLEAR_STYLE). 「80권 함께」는 책 사이 같은 열쇠(같은 글)도 한 번만.',
  `날짜 = 하루 ${PER_DAY}요청(생산 70 + 고침 20 한 줄) · 시작 ${START} · 지금 대기열 queued(시험 길 뺌) ${queued.length}요청을 book-order 차례로 앞에 둠. (가) 새 요청을 그 뒤 · (나) 차례 ${NONBOOK} 앞(섬 2·3 이야기 57편 뒤 · 책 없는 조각 앞) ${head.length}요청 뒤, 나머지 ${tail.length}요청 앞. 고침 넣음 = 모든 요청을 1+고침 비율(${fixRatio.toFixed(3)} = fix 길 ${queue.items.filter((i) => i.lane === 'fix').length} / 보낸 생산 ${sentProd})로 셈.`,
  `$ = 요청 초 × ${cfg.tokens_per_second} 토큰/초 × $${cfg.dollars_per_million}/1M · ${PRICE_UP} 부터 두 배. 고침 넣음 줄은 고침 요청도 같은 크기로 어림(상한 쪽).`,
  '재고는 「가진 책」 기준 — 낭독 말고 다른 관문 조건(질문·미리 만나기 등)은 「다른 미충족」 칸에 참고로만. 학습 효과는 재지 않았다.',
]
const result = {
  made_with: 'narration-80.mts', now: now.toISOString(), thr: THR, start_day: START, books_fixed: loaded.books.length, books_eval_only: extraBooks.map((b) => [b.id, b.title]),
  narration: { complete_now: narr16.size, queue_complete: queueComplete.size, in_queue_books: inQueue.size },
  stock: { min: Object.fromEntries(BKEYS.map((k) => [k, minOf(k)])), start_now_only: startNow, start, after: have, met_after: metAt },
  candidates: { total: cands.length, rights_blocked: blocked.length, eligible: open16.length },
  picks_by_band: Object.fromEntries(['da', 'ra_island', 'ra_sea'].map((k) => [k, picks.filter((p) => primary(p) === k).length])),
  phase1: picks.filter((p) => p.phase === 1).length,
  requests: { total_80: tot80, sum_per_book: sumBook, provisional_books: rows.filter((r) => r.direction === 'provisional').length, rejected_segments: scope80.rejected, fresh_keys_already_in_queue: inQueueKeys },
  fix_ratio: fixRatio, queue_queued: queued.length, queue_head_before_nonbook: head.length, sims,
  range_sha: { sha256: rangeSha, lines: clearLines.length, definition: 'pick 80권 연출표의 또렷한 벌 대상(narrationTargets set=clear · 되풀이 refrain_of 제외)마다 `${bookId}\\t${문장 id}\\t${글}` 한 줄 → 문자열 정렬 → \\n 으로 이음(끝 줄바꿈 없음) → sha256(utf8). 장부 dedupe 전.' },
  books_file: { path: val('books-out'), sha256: booksSha, definition: '고른 차례대로 bookId 한 줄씩 + 끝 줄바꿈(LF) · 파일 바이트 sha256' },
  queue_gap: { books: queueGap.length, contributing: gapContrib.length, missing_requests_contributing: gapContrib.reduce((a, g) => a + g.missing_requests, 0), stock_after_picks_and_gap: haveWithGap, rows: queueGap },
  assumptions, rows,
  rights_blocked: blocked.map((c) => ({ title: c.title, bookId: c.id, from: c.from, to: c.to, seaGain: c.seaGain, press: c.press, ageBand: stockOf.get(c.id)?.ageBand ?? null, licenseOk: stockOf.get(c.id)?.licenseOk ?? null })),
  not_picked: open16.filter((c) => !used.has(c.id)).map((c) => ({ title: c.title, bookId: c.id, from: c.from, to: c.to, seaGain: c.seaGain, press: c.press, requests: bookCost(c).requests })),
}
if (val('books-out')) fs.writeFileSync(val('books-out')!, booksText)
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify(result, null, 1) + '\n')
if (val('md')) {
  const L: string[] = []
  const usd = (x: number) => `$${x.toFixed(2)}`
  L.push('# 낭독을 더 만들 책 80권 — 16차(읽기만 · 계획만)', '', `만든 것: \`scripts/play/open-books/narration-80.mts\` · 시각 주입 ${now.toISOString()} · 결과 \`reviews/r16/narration-80.json\` · 책 목록 \`reviews/r16/narration-80-books.txt\``, '')
  L.push('## 요약', '',
    `- 문턱 들으며 읽기 ${Math.round(THR * 100)}% · 재고 최소 다 ${minOf('da')} · 라 섬6 ${minOf('ra_island')} · 열린 바다 ${minOf('ra_sea')}.`,
    `- 낭독 완성(지금 DB) ${narr16.size}권 → 다 ${startNow.da} · 라 ${startNow.ra_island} · 바다 ${startNow.ra_sea}. 대기열이 끝나면 완성될 책 ${queueComplete.size}권을 더한 시작 재고: 다 ${start.da} · 라 ${start.ra_island} · 바다 ${start.ra_sea}.`,
    `- 후보 ${cands.length}권(권리·아이용에 막힘 ${blocked.length}권 → 고르지 않고 아래 따로) · 고를 수 있는 ${open16.length}권 중 **${picks.length}권**. 셋 다 채우는 데 ${metAt ?? '못 채움'}권(1단) · 나머지 ${picks.length - (metAt ?? picks.length)}권은 여유분(2단).`,
    `- 고른 뒤 재고: 다 ${have.da} · 라 섬6 ${have.ra_island} · 열린 바다 ${have.ra_sea} (${BKEYS.every((k) => have[k] >= minOf(k)) ? '셋 다 채움' : '못 채움'}).`,
    `- 구간(주 기여)별 권수: 다 ${result.picks_by_band.da} · 라 섬6 ${result.picks_by_band.ra_island} · 열린 바다만 ${result.picks_by_band.ra_sea}.`,
    `- 낭독 요청(80권 함께 · 장부 dedupe): **${tot80.requests}요청** · 조각 ${tot80.segments} · ${tot80.minutes}분 · 오디오 토큰 ${tot80.audioTokens} · ${usd(tot80.dollars)}(12월 값) — 책별 단독 합 ${sumBook} · 임시 연출표 책 ${result.requests.provisional_books}권 · 글 검사 걸림 ${scope80.rejected.length} · 새 열쇠 중 이미 대기열에 있는 것 ${inQueueKeys}.`, '')
  L.push('## 날짜 · $ 어림', '', `시작 ${START} · 하루 ${PER_DAY}요청 · 지금 대기열 ${queued.length}요청(차례 ${NONBOOK} 앞 ${head.length} · 뒤 ${tail.length}) · 고침 비율 ${fixRatio.toFixed(3)} · ${PRICE_UP} 부터 값 두 배`, '',
    '| 놓임 | 고침 | 새 요청 첫날 | 새 요청 마지막 날 | 12-31까지 끝나는 권수(다·라·바다) | 12월 요청 · $ | 1월 요청 · $(두 배) | 합 $ | 대기열 전체 마지막 날 |', '|---|---|---|---|---|---|---|---|---|')
  for (const s of sims) L.push(`| ${s.where === 'ga' ? '(가) 지금 대기열 뒤' : '(나) 섬2·3 이야기 뒤·책 없는 조각 앞'} | ${s.with_fix ? `넣음 ×${s.mult}` : '안 넣음'} | ${s.first_new_day} | ${s.last_new_day} | ${s.books_done_by_1231}(${s.books_done_by_1231_by_band.da}·${s.books_done_by_1231_by_band.ra_island}·${s.books_done_by_1231_by_band.ra_sea}) | ${s.requests_dec} · ${usd(s.usd_dec)} | ${s.requests_jan} · ${usd(s.usd_jan)} | ${usd(s.usd_total)} | ${s.last_day_all} |`)
  L.push('', '## 범위 sha', '', `- 범위 sha256 \`${rangeSha}\` (${clearLines.length}줄) — ${result.range_sha.definition}`, `- 책 목록 파일 \`reviews/r16/narration-80-books.txt\` sha256 \`${booksSha}\` — ${result.books_file.definition}`, '')
  L.push('## 고른 책', '', '들으며 읽기 열림 = 낭독이 생기면 처음 열리는 섬/코스(섬 1~3 읽어 주기·혼자 98% 가 더 이르면 그 코스). 요청 = 책 단독(장부 dedupe) · 「80권 안」은 함께 담을 때 그 책 몫.', '')
  for (const k of ['da', 'ra_island', 'ra_sea']) {
    const rs = rows.filter((r) => r.band === k)
    L.push(`### ${bandKo[k]} — ${rs.length}권`, '', '| 차례 | 제목 | bookId | 기여 | 처음 열리는 섬/코스 | 눌러 들을 낱말 | 문장 | 낭독 요청(단독·80권 안) | 연출표 | 다른 미충족 |', '|---:|---|---|---|---|---:|---:|---|---|---|')
    for (const r of rs) L.push(`| ${r.order}${r.phase === 2 ? '′' : ''} | ${r.title.replace(/\|/g, '/')} | \`${r.bookId}\` | ${r.adds.map((a) => (a.startsWith('-') ? `−${bandKo[a.slice(1)]}` : bandKo[a])).join(' + ')} | ${r.course_label} | ${r.press_words} | ${r.clear_targets}/${r.sentences} | ${r.requests_alone} · ${r.requests_in_80} | ${r.direction === 'file' ? '연출표' : '임시'} | ${r.other_unmet.join(' · ') || '-'} |`)
    const sub = rs.reduce((a, r) => ({ s: a.s + r.clear_targets, q: a.q + r.requests_alone, q8: a.q8 + r.requests_in_80, p: a.p + r.press_words }), { s: 0, q: 0, q8: 0, p: 0 })
    L.push(`| | **소계 ${rs.length}권** | | | | 평균 ${rs.length ? (sub.p / rs.length).toFixed(1) : '-'} | ${sub.s} | ${sub.q} · ${sub.q8} | | |`, '')
  }
  L.push('′ = 셋 다 채운 뒤 여유분(2단). 문장 = 또렷한 벌 대상(되풀이 제외)/연출표 문장.', '')
  L.push(`## 대기열에 있으나 대기열만으로는 또렷한 벌이 다 갖춰지지 않는 책 ${queueGap.length}권(후보에서 뺌)`, '', `구간을 바꾸는 책 ${gapContrib.length}권 — 빠진 문장(장부·대기열에 없는 또렷한 벌) 요청 합 ${gapContrib.reduce((a, g) => a + g.missing_requests, 0)}. 고른 80권 + 이 책들의 빠진 문장까지 채우면 재고: 다 ${haveWithGap.da} · 라 섬6 ${haveWithGap.ra_island} · 열린 바다 ${haveWithGap.ra_sea}.`, '', '| 제목 | bookId | 지금 → 낭독 뒤 | 바다 | 빠진 조각 · 요청 | 연출표 |', '|---|---|---|---|---|---|')
  for (const g of gapContrib) L.push(`| ${g.title.replace(/\|/g, '/')} | \`${g.bookId}\` | ${g.from ? bandKo[g.from] : '-'} → ${g.to ? bandKo[g.to] : '-'} | ${g.seaGain ? '+' : ''} | ${g.missing_segments} · ${g.missing_requests} | ${g.direction === 'file' ? '연출표' : '임시'}${g.rights_blocked ? ' · 권리 막힘' : ''} |`)
  L.push('')
  L.push(`## 권리·아이용에 막혀 뺀 후보 ${blocked.length}권`, '', blocked.length ? blocked.map((c) => `${c.title}(\`${c.id.slice(0, 8)}\` · ${c.to ? bandKo[c.to] : ''}${c.seaGain ? ' 바다' : ''} · ageBand ${stockOf.get(c.id)?.ageBand ?? '-'} · licenseOk ${stockOf.get(c.id)?.licenseOk})`).join(' · ') : '없음', '')
  L.push(`## 안 고른 후보 ${result.not_picked.length}권(눌러 들을 낱말 순 위 30)`, '', [...result.not_picked].sort((a, b) => a.press - b.press).slice(0, 30).map((c) => `${c.title}(${c.to ? bandKo[c.to] : '-'}${c.seaGain ? '+바다' : ''} · ${c.press}낱말 · ${c.requests}요청)`).join(' · ') || '없음', '')
  L.push('## 근사·가정', '', ...assumptions.map((a) => `- ${a}`), '')
  fs.writeFileSync(val('md')!, L.join('\n'))
}
console.log(JSON.stringify({ narration: result.narration, stock: result.stock, candidates: result.candidates, picks_by_band: result.picks_by_band, phase1: result.phase1, requests: { ...result.requests, rejected_segments: scope80.rejected.length }, fix_ratio: fixRatio, sims: sims.map(({ book_day, ...s }) => s), range_sha: rangeSha, books_sha: booksSha, queue_gap: { books: queueGap.length, contributing: gapContrib.length, missing_requests: gapContrib.reduce((a, g) => a + g.missing_requests, 0), after: haveWithGap } }, null, 1))
