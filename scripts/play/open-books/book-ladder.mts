// scripts/play/open-books/book-ladder.mts
// 열리는 책 13차 — 「책 사다리」(읽기만 · DB·Storage 쓰기 0 · 시각은 고정 주입 · 시계를 읽지 않는다).
// 아는 낱말 = 코스에서 배운 낱말 + 앞서 읽은 책에서 만난 낱말. 12차 course-fit-isl456 은 코스 낱말만 셌다(섬 5~6 첫 등장 0권).
// 코스 차례·책 집합·낱말 세기는 course-fit-isl456.mts 와 같다(아래 manifestSteps/planSteps/loadBooks 는 그 파일에서 그대로 옮김 —
//   그 파일은 최상위에서 바로 실행되므로 import 하지 않는다).
//   섬 1 = DB 운영 채널 manifest · 섬 2·3 = 앱 buildLetterIsland/buildPhonicsIsland(activityWords 합 누적)
//   섬 4~6 = 【근사】 CURRICULUM_UNITS newWords 를 유닛 5번째(끝) 코스에 더함(유닛당 5코스).
//   낱말 세기 = 앱 bookTokens(소문자 [a-z']+ · 끝 's 제거 · 기능어 42 는 분모에만) + bookWordBases(-s·-es·-ies 원형) + analyzeTextFit 커버리지.
// 출발: 섬 4 첫 코스. 섬 1~3 에서 이미 열리는 책(12차와 같은 판정 — 섬 1~3 코스에서 readAloudChoice 95% eligible 또는 bookCoverage 98%)은
//   출발 전에 읽은 것으로 보고, 조건의 더하는 규칙대로 그 책 낱말을 아는 낱말에 더한다.
// 사다리: 코스마다 (아는 낱말로) 기준 이상인 안 읽은 책이 있으면 한 권 읽는다 — 커버리지 높은 것 → 낱말 수(totalTokens) 적은 것 → book id.
//   읽으면 그 책 낱말을 더하고 같은 코스에서 다시 찾는다. 더 없으면 다음 코스. 섬 6 끝 코스에서는 더 열리는 책이 없을 때까지 반복(코스 고정).
// 조건: A = 98% · 한 책 안 3회 이상 낱말만 더함 / B = 98% · 모든 낱말 / C = 95% · 모든 낱말(모르는 낱말은 눌러 듣기 가정 — 더하는 규칙은 B 와 같음).
// 실행(Vocaflow-play-method/apps/web — 앱 tsconfig 의 @/ 경로):
//   node --env-file=<.env.local> --tls-max-v1.2 ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json
//   ../../../Vocaflow-play-method-admin/scripts/play/open-books/book-ladder.mts --out <json> --md <md> [--now <ISO>]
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

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
// 시각은 주입 — 고정값이 기본. TextFit 은 fsrs 가 비어 있어 now 가 결과를 바꾸지 않는다.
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

// ── 코스 차례 ──
const rel = await db.from('play_bundle_releases').select('bundle_id').eq('channel', 'default').single()
if (rel.error) throw new Error(rel.error.message)
const one = (await db.from('play_content_bundles').select('manifest').eq('id', rel.data.bundle_id).single()).data!.manifest as Manifest
const steps: Step[] = []
manifestSteps([one, buildLetterIsland() as unknown as Manifest, buildPhonicsIsland() as unknown as Manifest], steps, new Set<string>(), { v: 0 })
{ const learned = new Set(steps.at(-1)!.learned); const unitNo = { v: steps.at(-1)!.unitNo }; planSteps(steps, learned, unitNo) }
const islandEnd = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`island${i}`, steps.filter((s) => s.island === i).at(-1)?.learned.length ?? null]))
// 12차 확인값: 섬 끝 배운 낱말 74 · 247 · 498 · 847 · 1222 · 1597 · 코스 905
const check = islandEnd.island1 === 74 && islandEnd.island2 === 247 && islandEnd.island3 === 498 && islandEnd.island4 === 847 && islandEnd.island5 === 1222 && islandEnd.island6 === 1597 && steps.length === 905
if (!check) throw new Error(`코스 차례가 12차와 다르다 ${JSON.stringify(islandEnd)} · ${steps.length}`)
const lastIsl3 = steps.filter((s) => s.island <= 3).at(-1)!.n
const startN = lastIsl3 + 1

// ── 책 ──
const loaded = await loadBooks()
type Prep = { b: FitBook; total: number; entries: { w: string; c: number; bases: string[] }[]; counts: Record<string, number>; capOnly: Set<string> }
type Mode = 'app' | 'sens'
// 【민감도 · 참고】 앱 셈이 아닌 정규화 셈: ’‘ → ' · 앞뒤 따옴표 ' 떼기 · 줄임꼴(n't·'ll·'m·'re·'ve·'d) 앞부분을 원형 후보로 ·
//   -ed/-d/-ied/-ing(+e · 겹자음) 원형 후보 · 앱 기능어 39(READ_ALOUD_FUNCTION_WORDS) 를 아는 낱말로. 불규칙형(said·came·children)은 그대로 모름.
const APP_FW42 = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'is', 'am', 'are', 'was', 'were', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'this', 'that', 'can', 'do', 'does', 'not', 'no', 'yes', 'be', 'has', 'have']) // book-reads.ts FUNCTION_WORDS 사본(내보내지 않음)
function sensTokens(pages: { text: string }[]) {
  const counts: Record<string, number> = {}
  let totalTokens = 0
  for (const page of pages) for (const raw0 of page.text.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z']+/g) ?? []) {
    const raw = raw0.replace(/^'+|'+$/g, '')
    if (!raw) continue
    const word = raw.replace(/'s$/, '')
    totalTokens += 1
    if (!APP_FW42.has(word)) counts[word] = (counts[word] ?? 0) + 1
  }
  return { counts, totalTokens }
}
function sensBases(word: string): string[] {
  const out = new Set(bookWordBases(word))
  const m = word.match(/^([a-z]+)(n't|'ll|'m|'re|'ve|'d)$/)
  if (m) { const h = m[1]; out.add(h); if (m[2] === "n't") { if (h === 'ca') out.add('can'); if (h === 'wo') out.add('will'); if (h === 'sha') out.add('shall') } }
  const w = word
  if (w.endsWith('ied') && w.length > 4) out.add(w.slice(0, -3) + 'y')
  if (w.endsWith('ed') && w.length > 3) { const s = w.slice(0, -2); out.add(s); out.add(w.slice(0, -1)); if (/([b-df-hj-np-tv-z])\1$/.test(s)) out.add(s.slice(0, -1)) }
  if (w.endsWith('ing') && w.length > 4) { const s = w.slice(0, -3); out.add(s); out.add(s + 'e'); if (/([b-df-hj-np-tv-z])\1$/.test(s)) out.add(s.slice(0, -1)) }
  return [...out]
}
function makePreps(mode: Mode): Prep[] {
  return loaded.books.map((b) => {
    const pages = mode === 'app' ? b.pages : b.pages.map((p) => ({ text: p.text.replace(/[’‘]/g, "'") }))
    const { counts, totalTokens } = mode === 'app' ? bookTokens(b) : sensTokens(pages)
    // 고유명사 추정용: 원문 대소문자 — 한 번도 소문자로 안 나오고, 문장 첫머리가 아닌 자리에 한 번은 나온 낱말.
    const lower = new Set<string>(), midCap = new Set<string>()
    for (const p of pages) for (const m of p.text.matchAll(/[A-Za-z']+/g)) {
      const key = m[0].toLowerCase().replace(/^'+|'+$/g, '').replace(/'s$/, '')
      if (/^'*[a-z]/.test(m[0])) { lower.add(key); continue }
      const before = p.text.slice(0, m.index).trimEnd()
      if (before && !/[.!?:"“”‘’'(\-—–]$/.test(before)) midCap.add(key)
    }
    const capOnly = new Set(Object.keys(counts).filter((w) => !lower.has(w) && midCap.has(w)))
    return { b, total: totalTokens, counts, entries: Object.entries(counts).map(([w, c]) => ({ w, c, bases: mode === 'app' ? bookWordBases(w) : sensBases(w) })), capOnly }
  })
}
const dfOf = (P: Prep[]) => { const df = new Map<string, number>(); for (const p of P) for (const e of p.entries) df.set(e.w, (df.get(e.w) ?? 0) + 1); return df }
const preps = makePreps('app')

/** bookCoverage 와 같은 셈(analyzeTextFit: 모르는 토큰 질량 / 전체 토큰 · 같은 순서로 더함). 결과마다 bookCoverage 로 다시 확인한다. */
function fastCov(p: Prep, known: Set<string>): number {
  if (p.total <= 0) return 1
  let unknown = 0
  for (const e of p.entries) if (!e.bases.some((x) => known.has(x))) unknown += e.c
  return Math.min(1, Math.max(0, 1 - Math.min(unknown, p.total) / p.total))
}
let verified = 0
function verifyApp(p: Prep, known: Set<string>, got: number) {
  const ref = bookCoverage(p.b, known, now)
  if (ref !== got) throw new Error(`커버리지 불일치 ${p.b.id} ${got} vs ${ref}`)
  verified++
}
const r1 = (x: number) => Math.round(x * 1000) / 10

// 섬 1~3 에서 열리는 책(12차 판정 그대로)
const preRead = preps.map((p) => {
  const aloud = firstTrue(steps, 1, lastIsl3, (s) => readAloudChoice(p.b.pages, s.learned, p.b.premeet).eligible)
  const alone = firstTrue(steps, 1, lastIsl3, (s) => bookCoverage(p.b, s.learned, now) >= COVERAGE.independent)
  const open = [aloud, alone].filter(Boolean).sort((x, y) => x!.n - y!.n)[0] ?? null
  return { p, open, by: open ? (open === aloud ? 'aloud95' : 'alone98') : null }
}).filter((x) => x.open)
const preByIsland = Object.fromEntries([1, 2, 3].map((i) => [`island${i}`, preRead.filter((x) => x.open!.island === i).length]))

type Cond = { key: 'A' | 'B' | 'C'; label: string; threshold: number; minCount: number; note: string }
const CONDS: Cond[] = [
  { key: 'A', label: '(가) 98% · 한 책 안 3회 이상 낱말만 더함', threshold: COVERAGE.independent, minCount: 3, note: '읽은 책에서 bookTokens 셈(표면형 · 끝 \'s 제거)으로 3회 이상 나온 내용어만 아는 낱말에 더함' },
  { key: 'B', label: '(나) 98% · 모든 낱말 더함', threshold: COVERAGE.independent, minCount: 1, note: '읽은 책의 내용어 전부를 더함' },
  { key: 'C', label: '(다) 95% · 모든 낱말 더함', threshold: COVERAGE.today, minCount: 1, note: '모르는 낱말(최대 5%)은 눌러 듣기로 들었다고 보고 B 와 같이 전부 더함' },
]

function runCond(cond: Cond, mode: Mode = 'app') {
  const P = mode === 'app' ? preps : makePreps(mode)
  const df = dfOf(P)
  const byId = new Map(P.map((p) => [p.b.id, p]))
  const verify = mode === 'app' ? verifyApp : () => {}
  const add = (known: Set<string>, p: Prep) => { let n = 0; for (const e of p.entries) if (e.c >= cond.minCount && !known.has(e.w)) { known.add(e.w); n++ } return n }
  const bookWords = new Set<string>()
  const read = new Set<string>(preRead.map((x) => x.p.b.id))
  for (const x of preRead) add(bookWords, byId.get(x.p.b.id)!)
  const preBookWords = bookWords.size
  const known = new Set<string>(mode === 'sens' ? [...READ_ALOUD_FUNCTION_WORDS] : [])
  const ladder: { step: number; n: number; island: number; unitInIsland: number; day: number; afterEnd: boolean; id: string; title: string; kind: string; coverage: number; tokens: number; added: number; known: number }[] = []
  let cache = new Map<string, { size: number; cov: number }>()
  const cov = (p: Prep) => { const c = cache.get(p.b.id); if (c && c.size === known.size) return c.cov; const v = fastCov(p, known); cache.set(p.b.id, { size: known.size, cov: v }); return v }
  let atStart: number | null = null
  for (let n = startN; n <= steps.length; n++) {
    const s = steps[n - 1]
    for (const w of s.learned) known.add(w)
    if (n === startN) for (const w of bookWords) known.add(w)
    const startReads = ladder.length
    for (;;) {
      let best: { p: Prep; c: number } | null = null
      for (const p of P) {
        if (read.has(p.b.id)) continue
        const c = cov(p)
        if (c < cond.threshold) continue
        if (!best || c > best.c || (c === best.c && (p.total < best.p.total || (p.total === best.p.total && p.b.id < best.p.b.id)))) best = { p, c }
      }
      if (!best) break
      verify(best.p, known, best.c)
      read.add(best.p.b.id)
      const k0 = known.size
      for (const e of best.p.entries) if (e.c >= cond.minCount) { known.add(e.w); bookWords.add(e.w) }
      ladder.push({ step: ladder.length + 1, n, island: s.island, unitInIsland: s.unitInIsland, day: s.day, afterEnd: n === steps.length && ladder.length > startReads, id: best.p.b.id, title: best.p.b.title, kind: best.p.b.kind, coverage: r1(best.c), tokens: best.p.total, added: known.size - k0, known: known.size })
    }
    if (n === startN) atStart = ladder.length
  }
  // 끝내 안 열린 책
  const never = P.filter((p) => !read.has(p.b.id)).map((p) => {
    const c = fastCov(p, known); verify(p, known, c)
    const unk = p.entries.filter((e) => !e.bases.some((x) => known.has(x)))
    const mass = unk.reduce((a, e) => a + e.c, 0)
    const proper = unk.filter((e) => p.capOnly.has(e.w))
    const rare = unk.filter((e) => !p.capOnly.has(e.w) && (df.get(e.w) ?? 0) <= 2)
    const pMass = proper.reduce((a, e) => a + e.c, 0), rMass = rare.reduce((a, e) => a + e.c, 0)
    const need = Math.max(0, Math.ceil(mass - (1 - cond.threshold) * p.total - 1e-9)) // 기준까지 더 알아야 할 토큰
    const covNoProper = p.total ? 1 - Math.max(0, mass - pMass) / p.total : 1
    const share = (x: number) => mass ? x / mass : 0
    const cause = share(pMass) >= 0.5 ? 'proper' : share(rMass) >= 0.5 ? 'rare' : share(pMass + rMass) >= 0.5 ? 'proper+rare' : 'common'
    const sizeBand = p.total <= 200 ? '≤200' : p.total <= 500 ? '201-500' : p.total <= 1000 ? '501-1000' : '>1000'
    return { id: p.b.id, title: p.b.title, kind: p.b.kind, tokens: p.total, types: p.entries.length, coverage: r1(c), unknown_tokens: mass, unknown_types: unk.length, need_tokens: need, proper_share: r1(share(pMass)), rare_share: r1(share(rMass)), cov_if_proper_known: r1(covNoProper), opens_if_proper_known: covNoProper >= cond.threshold, cause, size: sizeBand, near1pt: c >= cond.threshold - 0.01,
      top_unknown: unk.sort((a, b) => b.c - a.c || a.w.localeCompare(b.w)).slice(0, 8).map((e) => `${e.w}×${e.c}${p.capOnly.has(e.w) ? '(대)' : ''}${(df.get(e.w) ?? 0) <= 2 ? '(드)' : ''}`) }
  }).sort((a, b) => b.coverage - a.coverage || a.title.localeCompare(b.title))
  // 안 열린 책 전체에서 모르는 토큰 질량이 큰 낱말(마지막 시점)
  const unkMass = new Map<string, { c: number; books: number }>()
  for (const p of P) if (!read.has(p.b.id)) for (const e of p.entries) if (!e.bases.some((x) => known.has(x))) { const u = unkMass.get(e.w) ?? { c: 0, books: 0 }; u.c += e.c; u.books++; unkMass.set(e.w, u) }
  const unkTotal = [...unkMass.values()].reduce((a, u) => a + u.c, 0)
  const neverUnknownTop = [...unkMass].sort((a, b) => b[1].c - a[1].c || a[0].localeCompare(b[0])).slice(0, 40).map(([w, u]) => ({ w, tokens: u.c, books: u.books, share: r1(u.c / unkTotal) }))
  const count = <T,>(xs: T[], f: (x: T) => string) => xs.reduce((a, x) => { const k = f(x); a[k] = (a[k] ?? 0) + 1; return a }, {} as Record<string, number>)
  const quart = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const q = (f: number) => s.length ? s[Math.min(s.length - 1, Math.floor(f * (s.length - 1)))] : null; return { min: q(0), p25: q(0.25), median: q(0.5), p75: q(0.75), max: q(1) } }
  return {
    key: cond.key, label: cond.label, threshold: cond.threshold, min_count: cond.minCount, note: cond.note,
    pre_read: preRead.length, pre_read_book_words: preBookWords,
    ladder_opened: ladder.length, opened_at_isl4_first_course: atStart,
    total_opened_incl_pre: ladder.length + preRead.length,
    by_island: { ...Object.fromEntries([4, 5, 6].map((i) => [`island${i}`, ladder.filter((l) => l.island === i).length])), island6_last_course: ladder.filter((l) => l.n === steps.length).length },
    by_island_unit: count(ladder, (l) => `섬${l.island}-${l.unitInIsland}`),
    known_end: known.size, known_end_from_books: [...bookWords].filter((w) => !steps.at(-1)!.learned.includes(w)).length,
    never: never.length, never_by_cause: count(never, (x) => x.cause), never_by_size: count(never, (x) => x.size), never_by_kind: count(never, (x) => x.kind),
    never_near_1pt: never.filter((x) => x.near1pt).length, never_open_if_proper_known: never.filter((x) => x.opens_if_proper_known).length,
    never_coverage: quart(never.map((x) => x.coverage)), never_tokens: quart(never.map((x) => x.tokens)),
    opened_tokens: quart(ladder.map((l) => l.tokens)),
    never_unknown_tokens_total: unkTotal, never_unknown_top40: neverUnknownTop,
    ladder, never_rows: never,
  }
}

const results = CONDS.map((c) => runCond(c, 'app'))
const sens = CONDS.map((c) => runCond(c, 'sens'))
const out = {
  made_with: 'book-ladder.mts · 코스 차례·책·낱말 세기 = course-fit-isl456(12차)와 같음 · 사다리 = 코스 낱말 + 읽은 책 낱말',
  now: now.toISOString(),
  courses: { total: steps.length, start_course: startN, island_end_learned: islandEnd, check_same_as_r12: check },
  books: preps.length, by_kind: preps.reduce((a, p) => { a[p.b.kind] = (a[p.b.kind] ?? 0) + 1; return a }, {} as Record<string, number>),
  no_page_text: loaded.noText.length,
  pre_read: { count: preRead.length, by_island: preByIsland, by: preRead.reduce((a, x) => { a[x.by!] = (a[x.by!] ?? 0) + 1; return a }, {} as Record<string, number>), books: preRead.map((x) => ({ id: x.p.b.id, title: x.p.b.title, island: x.open!.island, n: x.open!.n, by: x.by })) },
  coverage_checks_against_bookCoverage: verified,
  assumptions: [
    '출발 = 섬 4 첫 코스(코스 ' + startN + '). 섬 1~3 에서 열리는 책은 12차 판정(readAloudChoice 95% eligible 또는 bookCoverage 98%) 그대로 출발 전에 읽은 것으로 보고, 조건의 더하는 규칙으로 낱말을 더했다. 섬 1~2 는 그림 책 읽어 주기 구간이라 혼자 읽기 사다리(98%)로 굴리면 앱의 실제 책 고르기와 다르기 때문이다.',
    '섬 4~6 코스는 12차와 같은 근사(앱에 코스 생성기 없음): 유닛당 5코스, 유닛 newWords 는 5번째 코스에만 더해진다 → 1~4번째 코스는 코스 낱말이 늘지 않고 앞 책 낱말로만 사다리가 오른다.',
    '한 코스에서 열리는 책을 모두 바로 읽는다(하루 권수 제한 없음). 「코스 하나에 책 여러 권」은 실제 하루 차례보다 빠른 상한이다.',
    '책을 읽으면 그 책 낱말을 「안다」로 친다(한 번 만남 = 앎). 잊음·FSRS 감쇠는 없다. 실제 습득보다 넉넉한 쪽의 가정이다 — (가)는 3회 이상 나온 낱말만 더해 이를 줄인 경우.',
    '낱말 세기 = 앱 bookTokens(표면형 · 끝 \'s 제거 · 기능어 42 는 아는 것) + bookWordBases(-s·-es·-ies). -ed·-ing 는 원형으로 안 묶인다 — 책에서 만난 표면형 그대로 더한다. (가)의 3회도 표면형 기준.',
    '고르는 순서의 「낱말 수」 = totalTokens(기능어 포함 러닝 워드).',
    '까닭 분류(마지막 시점 · 모르는 토큰 질량 기준): proper = 대문자로만 나오고 문장 첫머리 아닌 자리에 한 번은 나온 낱말(고유명사 추정)이 절반 이상 / rare = 고유명사 아닌 낱말 중 575권 중 2권 이하에만 나온 낱말이 절반 이상 / proper+rare = 둘을 합쳐 절반 이상 / common = 그 밖(여러 책에 나오는 흔한 낱말이 사다리에 안 들어옴). 휴리스틱 — 표본은 never_rows.top_unknown 으로 눈 확인.',
    '본문 없음(page_words 없음) 책은 12차와 같이 575권 밖(no_page_text) — 사다리에 들어가지 않는다.',
  ],
  conditions: results.map(({ ladder, never_rows, ...r }) => ({ ...r, ladder_first20: ladder.slice(0, 20) })),
  detail: results.map((r) => ({ key: r.key, ladder: r.ladder, never_rows: r.never_rows })),
  sensitivity: {
    note: '참고 — 앱 셈이 아님. 굽은 따옴표 ’‘ → 곧은 따옴표 정규화 · 따옴표 떼기 · 줄임꼴 앞부분 · -ed/-d/-ied/-ing 원형 후보 · 앱 기능어 39 를 아는 낱말로. 불규칙형(said·came·children 등)은 여전히 모름. bookCoverage 대조 없음.',
    conditions: sens.map(({ ladder, never_rows, ...r }) => ({ ...r, ladder_first20: ladder.slice(0, 20) })),
    detail: sens.map((r) => ({ key: r.key, ladder: r.ladder, never_rows: r.never_rows })),
  },
}
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify(out, null, 1) + '\n')

// ── md ──
if (val('md')) {
  const L: string[] = []
  const causeKo: Record<string, string> = { proper: '고유명사 몰림', rare: '드문 낱말 몰림', 'proper+rare': '고유명사+드문 낱말', common: '흔한 낱말 다수(사다리 밖)' }
  L.push('# 책 사다리 — 13차(읽기만)', '', `만든 것: \`scripts/play/open-books/book-ladder.mts\` · 시각 주입 ${now.toISOString()} · 결과 JSON \`reviews/r13/book-ladder.json\``, '')
  L.push('아는 낱말 = 코스에서 배운 낱말 + 앞서 읽은 책에서 만난 낱말. 코스 차례·책 집합·낱말 세기는 12차 `course-fit-isl456` 과 같다(섬 끝 배운 낱말 74·247·498·847·1222·1597 · 코스 905 확인).', '')
  L.push(`책 ${preps.length}권(본문 없음 ${loaded.noText.length}권은 밖) · 출발 전 읽음(섬 1~3 에서 열림) ${preRead.length}권 = 섬1 ${preByIsland.island1} · 섬2 ${preByIsland.island2} · 섬3 ${preByIsland.island3} · 커버리지 셈 ${verified}회 모두 앱 bookCoverage 와 같음.`, '')
  {
    const B = results[1], tot = B.never_unknown_tokens_total
    const sum = (ws: string[]) => ws.reduce((a, w) => a + (B.never_unknown_top40.find((x) => x.w === w)?.tokens ?? 0), 0)
    const pct = (x: number) => `${Math.round((x / tot) * 1000) / 10}%`
    const apos = sum(['s', 't', 'don', 'll', 'm', 're', 've', 'd']), pron = sum(['me', 'them', 'him', 'us']), past = sum(['said', 'had', 'did', 'asked', 'looked', 'made', 'called', 'went', 'saw', 'came', 'got'])
    L.push('## 읽는 법(이 결과에서 바로 보이는 것)', '',
      `- 사다리는 거의 오르지 않는다: 98% 에서는 (가)·(나) 모두 ${results[0].ladder_opened}·${B.ladder_opened}권만 더 열리고(섬 4), 섬 5~6 첫 열림은 0권 그대로다. 95%(다)에서만 ${results[2].ladder_opened}권이 열려 섬 5 ${results[2].by_island.island5} · 섬 6 ${results[2].by_island.island6} 권이 생긴다.`,
      `- 까닭: 끝내 안 열린 책은 섬 6 끝(코스 낱말 1,597 + 책 낱말)에서도 커버리지 중앙값 ${B.never_coverage.median}% — 기준까지 20%p 넘게 모자란다. 사다리의 연료는 이미 열린 짧은 책(열린 책 토큰 중앙값 ${B.opened_tokens.median})뿐이라 책에서 더해지는 낱말이 (가) ${results[0].known_end_from_books} · (나) ${B.known_end_from_books} · (다) ${results[2].known_end_from_books} 개에 그친다.`,
      `- 안 열린 책들의 모르는 토큰 ${tot} 중: 굽은 따옴표가 앱 bookTokens([a-z']+)에서 갈라진 조각(s·t·don·ll·m·re·ve·d — 상위 40 안의 것) ${apos} = ${pct(apos)} · 계획 낱말과 기능어 42 어디에도 없는 대명사 me·them·him·us ${pron} = ${pct(pron)} · 과거형(said·had·did·asked·looked·made·called·went·saw·came·got) ${past} = ${pct(past)}.`,
      `- 따옴표 조각·규칙 -ed/-ing·앱 기능어 39(me 포함, him·them·us 는 없음)를 아는 쪽으로 돌린 정규화 셈(아래 참고 민감도 · 불규칙 과거형은 여전히 모름)으로 다시 굴려도 열림은 ${sens.map((r) => r.ladder_opened).join(' / ')}권, 안 열린 책 커버리지 중앙값 ${sens[1].never_coverage.median}% — 셈 방식보다 낱말 폭(계획 1,597 낱말 밖의 흔한 낱말)이 주된 벽이다.`, '')
  }
  L.push('## 조건별 요약', '', '| | (가) 98% · 3회+ | (나) 98% · 전부 | (다) 95% · 전부 |', '|---|---:|---:|---:|')
  const row = (name: string, f: (r: (typeof results)[number]) => string | number) => L.push(`| ${name} | ${results.map(f).join(' | ')} |`)
  row('사다리로 열린 책', (r) => r.ladder_opened)
  row('└ 섬 4 첫 코스에서 바로', (r) => r.opened_at_isl4_first_course ?? 0)
  row('섬 4', (r) => r.by_island.island4)
  row('섬 5', (r) => r.by_island.island5)
  row('섬 6', (r) => r.by_island.island6)
  row('└ 섬 6 마지막 코스(끝 뒤 반복 포함)', (r) => r.by_island.island6_last_course)
  row('출발 전 읽음 포함 합계', (r) => r.total_opened_incl_pre)
  row('끝내 안 열림', (r) => r.never)
  row('└ 기준까지 1%p 안', (r) => r.never_near_1pt)
  row('└ 고유명사를 알면 열림', (r) => r.never_open_if_proper_known)
  row('안 열린 책 마지막 커버리지 중앙값(%)', (r) => r.never_coverage.median ?? '-')
  row('안 열린 책 낱말 수 중앙값', (r) => r.never_tokens.median ?? '-')
  row('열린 책 낱말 수 중앙값', (r) => r.opened_tokens.median ?? '-')
  row('끝 아는 낱말(코스 1597 + 책)', (r) => `${r.known_end} (책 ${r.known_end_from_books})`)
  L.push('', '## 끝내 안 열린 책 — 까닭(마지막 시점 모르는 토큰 기준)', '', '| 까닭 | (가) | (나) | (다) |', '|---|---:|---:|---:|')
  for (const k of ['proper', 'rare', 'proper+rare', 'common']) row(causeKo[k], (r) => r.never_by_cause[k] ?? 0)
  L.push('', '| 낱말 수(토큰) | (가) | (나) | (다) |', '|---|---:|---:|---:|')
  for (const k of ['≤200', '201-500', '501-1000', '>1000']) row(k, (r) => r.never_by_size[k] ?? 0)
  L.push('', `본문 없음: ${loaded.noText.length}권(사다리 밖 · 12차와 같은 집합).`)
  L.push('', '## 안 열린 책들의 모르는 낱말 — 토큰 질량 상위 25(마지막 시점 · (나) 기준 · 앱 셈)', '', `모르는 토큰 합 ${results[1].never_unknown_tokens_total}. 낱말×토큰(책 수):`, '')
  L.push(results[1].never_unknown_top40.slice(0, 25).map((x) => `${x.w}×${x.tokens}(${x.books}권)`).join(' · '))
  for (const r of results) {
    L.push('', `## ${r.label} — 사다리 첫 20 걸음`, '', r.note, '', '| # | 코스 | 섬-유닛·날 | 책 | 커버리지 | 토큰 | 더한 낱말 | 아는 낱말 |', '|---:|---:|---|---|---:|---:|---:|---:|')
    for (const l of r.ladder.slice(0, 20)) L.push(`| ${l.step} | ${l.n} | ${l.island}-${l.unitInIsland}·${l.day}${l.afterEnd ? ' (끝 뒤)' : ''} | ${l.title.replace(/\|/g, '/')} | ${l.coverage}% | ${l.tokens} | ${l.added} | ${l.known} |`)
    if (!r.ladder.length) L.push('| - | - | - | (열린 책 없음) | | | | |')
    const nr = results.find((x) => x.key === r.key)!.never_rows
    L.push('', `안 열린 책 중 커버리지 높은 10권(${r.label}):`, '', '| 책 | 토큰 | 커버리지 | 모자란 토큰 | 까닭 | 모르는 낱말 상위 |', '|---|---:|---:|---:|---|---|')
    for (const x of nr.slice(0, 10)) L.push(`| ${x.title.replace(/\|/g, '/')} | ${x.tokens} | ${x.coverage}% | ${x.need_tokens} | ${causeKo[x.cause]} | ${x.top_unknown.join(' ')} |`)
  }
  L.push('', '## 참고 — 낱말 세기 민감도(앱 셈 아님)', '', out.sensitivity.note, '', '| | (가) | (나) | (다) |', '|---|---:|---:|---:|')
  const srow = (name: string, f: (r: (typeof sens)[number]) => string | number) => L.push(`| ${name} | ${sens.map(f).join(' | ')} |`)
  srow('사다리로 열린 책', (r) => r.ladder_opened)
  srow('섬 4 / 5 / 6', (r) => `${r.by_island.island4} / ${r.by_island.island5} / ${r.by_island.island6}`)
  srow('끝내 안 열림', (r) => r.never)
  srow('안 열린 책 마지막 커버리지 중앙값(%)', (r) => r.never_coverage.median ?? '-')
  srow('까닭 proper / rare / proper+rare / common', (r) => ['proper', 'rare', 'proper+rare', 'common'].map((k) => r.never_by_cause[k] ?? 0).join(' / '))
  L.push('', '표기: (대) = 대문자로만 나옴(고유명사 추정) · (드) = 575권 중 2권 이하에만 나옴.', '', '## 근사·가정', '', ...out.assumptions.map((a) => `- ${a}`), '')
  fs.writeFileSync(val('md')!, L.join('\n'))
}
console.log(JSON.stringify({ sens: out.sensitivity.conditions.map(({ ladder_first20, ...r }) => ({ k: r.key, o: r.ladder_opened, bi: r.by_island, nv: r.never, med: r.never_coverage.median, cause: r.never_by_cause })), books: out.books, pre_read: out.pre_read.count, pre_by_island: preByIsland, verified, conditions: out.conditions.map(({ ladder_first20, ...r }) => r) }, null, 1))
