// scripts/play/open-books/course-fit-isl456.mts
// 열리는 책 12차 — 구간 다·라 재고 재기(읽기만 · DB 쓰기 0 · 시각은 고정 주입).
// 섬 1~6 이어진 코스 차례 + 가진 책 전부가 처음 나오는 코스 + 구간별 재고(코스 기준 · 앱 band-stock 판정 둘 다).
// 코스 차례:
//   섬 1 = DB 운영 채널 manifest · 섬 2 = 앱 buildLetterIsland() · 섬 3 = 앱 buildPhonicsIsland() — 배운 낱말 = activityWords 합 누적(course-fit-isl23 과 같음).
//   섬 4~6 = 앱에 코스(활동) 생성기가 아직 없다(curriculum-plan.ts CURRICULUM_UNITS 의 유닛 계획만 있음) → 【근사】
//     유닛마다 5코스(5일), 그 유닛 newWords 를 유닛 끝 코스(5일째)에 배운 낱말로 더한다(sightWords 는 newWords 의 부분집합).
// 나오는 기준: 섬 1~3 코스 = 읽어 주기 95%(readAloudChoice eligible) 또는 혼자 읽기 98%(bookCoverage ≥ COVERAGE.independent),
//   섬 4~6 코스 = 혼자 읽기 98% 만. 배운 낱말은 늘기만 하므로 처음 되는 코스를 이분 탐색으로 찾고 앞 코스가 안 되는지 다시 확인한다.
// 책 = course-fit-isl23 과 같은 범위(판 없는 꾸러미 최신 개정 · elements.page_words 있음).
// 민감도(참고) = 섬 4 첫 코스부터 앱 기능어 목록(READ_ALOUD_FUNCTION_WORDS 39) 을 배운 낱말에 더했을 때 — 계획 newWords 에 is·was·my·his 같은 꼴이 없어서.
// 구간 재고(앱 판정) = band-stock-server loadStockBooks(db) → band-stock bandStock() 그대로(섬 = elements.level · 열린 바다 = 쓰임 판정에 open).
// 실행(Vocaflow-play-method/apps/web — 앱 tsconfig 의 @/ 경로):
//   node --env-file=<.env.local> --tls-max-v1.2 ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json
//   ../../../Vocaflow-play-method-admin/scripts/play/open-books/course-fit-isl456.mts --out <json> [--steps-out <json>] [--now <ISO>]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readAloudChoice } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/read-aloud-fit'
import { bookCoverage } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/book-reads'
import { COVERAGE } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/motto'
import { activityWords } from '../../../../Vocaflow-play-method/apps/web/src/components/kids/contracts'
import { buildLetterIsland } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/letter-island'
import { buildPhonicsIsland } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/phonics-island'
import { CURRICULUM_ISLANDS, CURRICULUM_UNITS } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/curriculum-plan'
import { BANDS, bandStock, bandsOf, isWordless, unmet, usesOpenSea } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-factory/band-stock'
import { loadStockBooks } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-factory/band-stock-server'
import { READ_ALOUD_FUNCTION_WORDS } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-factory/read-aloud-words'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
// 시각은 주입 — 고정값이 기본(시계를 읽지 않는다). TextFit 은 fsrs 가 비어 있어 now 가 결과를 바꾸지 않는다.
const now = new Date(val('now') ?? '2026-12-24T00:00:00Z')

type Manifest = { islands: { id: string; title: string; levels: { order: number; unitIds: string[] }[] }[]; units: { id: string; title: string; courseIds: string[] }[]; courses: { id: string; dayInUnit: number; activities: unknown[] }[] }
type Step = { n: number; island: number; islandTitle: string; unit: string; unitTitle: string; unitNo: number; unitInIsland: number; day: number; course: string; approx: boolean; learned: string[]; newWords: string[] }

/** 섬 1~3: 공장 manifest 의 코스 활동 낱말 합(course-fit-isl23 courseSteps 와 같은 셈). */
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

/** 섬 4~6 【근사】: 유닛 계획(CURRICULUM_UNITS) — 유닛마다 활동 날 수(5)만큼 코스, newWords 는 유닛 끝 코스에 더한다. */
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

// ── 코스 차례 ──
const rel = await db.from('play_bundle_releases').select('bundle_id').eq('channel', 'default').single()
if (rel.error) throw new Error(rel.error.message)
const one = (await db.from('play_content_bundles').select('manifest').eq('id', rel.data.bundle_id).single()).data!.manifest as Manifest
const steps: Step[] = []
const learnedAll = new Set<string>(), unitNo = { v: 0 }
manifestSteps([one, buildLetterIsland() as unknown as Manifest, buildPhonicsIsland() as unknown as Manifest], steps, learnedAll, unitNo)
planSteps(steps, learnedAll, unitNo)

const unitList = [...new Set(steps.map((s) => s.unit))].map((u) => {
  const ss = steps.filter((s) => s.unit === u)
  return { island: ss[0].island, unitNo: ss[0].unitNo, unitInIsland: ss[0].unitInIsland, unit: u, title: ss[0].unitTitle, approx: ss[0].approx, courses: [ss[0].n, ss.at(-1)!.n] as [number, number], new_words: ss.flatMap((s) => s.newWords), learned_count: ss.at(-1)!.learned.length, learned_through: ss.at(-1)!.learned }
})
const islandEnd = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`island${i}`, steps.filter((s) => s.island === i).at(-1)?.learned.length ?? null]))
const islandCourses = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => { const ss = steps.filter((s) => s.island === i); return [`island${i}`, ss.length ? [ss[0].n, ss.at(-1)!.n] : null] }))
// 섬 1~3 확인값(r11 course-fit-isl23): 섬 1 끝 74 · 섬 2 끝 247 · 섬 3 끝 498
const check = { island1: islandEnd.island1 === 74, island2: islandEnd.island2 === 247, island3: islandEnd.island3 === 498 }

if (val('steps-out')) {
  fs.writeFileSync(val('steps-out')!, JSON.stringify({
    source: 'course-fit-isl456.mts — 섬1 DB 운영 manifest + 앱 buildLetterIsland/buildPhonicsIsland(activityWords 합) · 섬4~6 근사 = curriculum-plan CURRICULUM_UNITS newWords 를 유닛 끝 코스에 더함',
    approx_note: '섬 4~6 은 앱에 코스(활동) 생성기가 없어 유닛 계획으로 근사(approx: true). 유닛마다 5코스, 1~4일째 코스는 배운 낱말이 늘지 않는다.',
    made_at: now.toISOString(), island_end_learned: islandEnd, island_courses: islandCourses, check_isl1_3: check,
    units: unitList,
    steps: steps.map((s) => ({ n: s.n, island: s.island, unitNo: s.unitNo, unitInIsland: s.unitInIsland, day: s.day, approx: s.approx, learned: s.learned })),
  }, null, 1) + '\n')
  console.log(`steps ${steps.length} · units ${unitList.length} · 섬 끝 배운 낱말 ${JSON.stringify(islandEnd)} · 섬1~3 확인 ${JSON.stringify(check)} → ${val('steps-out')}`)
}

// ── 책마다 처음 나오는 코스 ──
const lastIsl3 = steps.filter((s) => s.island <= 3).at(-1)!.n
/** 배운 낱말이 늘기만 하므로 pred 는 n 에 단조 — [lo, hi] 안 처음 참인 코스(이분 탐색 + 앞 코스 거짓 확인). */
function firstTrue(lo: number, hi: number, pred: (s: Step) => boolean): Step | null {
  const at = (n: number) => steps[n - 1]
  if (!pred(at(hi))) return null
  let a = lo, b = hi
  while (a < b) { const m = (a + b) >> 1; if (pred(at(m))) b = m; else a = m + 1 }
  if (a > lo && pred(at(a - 1))) throw new Error(`단조 아님 ${a}`)
  return at(a)
}
const pos = (s: Step | null) => s ? { n: s.n, island: s.island, unitNo: s.unitNo, unitInIsland: s.unitInIsland, day: s.day, approx: s.approx } : null
const loaded = await loadBooks()
const rows = loaded.books.map((b) => {
  const aloud = firstTrue(1, lastIsl3, (s) => readAloudChoice(b.pages, s.learned, b.premeet).eligible)
  const alone = firstTrue(1, steps.length, (s) => bookCoverage(b, s.learned, now) >= COVERAGE.independent)
  const open = [aloud, alone].filter(Boolean).sort((x, y) => x!.n - y!.n)[0] ?? null
  const aloneFw = firstTrue(1, steps.length, (s) => bookCoverage(b, s.island >= 4 ? [...s.learned, ...READ_ALOUD_FUNCTION_WORDS] : s.learned, now) >= COVERAGE.independent)
  const openFw = [aloud, aloneFw].filter(Boolean).sort((x, y) => x!.n - y!.n)[0] ?? null
  const end = steps.at(-1)!
  return { id: b.id, title: b.title, kind: b.kind, aloud_isl1_3: pos(aloud), alone: pos(alone), open: pos(open), open_by: open ? (open === aloud ? 'aloud95' : 'alone98') : null, open_sens_fw: pos(openFw), end_isl6_coverage_fw: Math.round(bookCoverage(b, [...steps.at(-1)!.learned, ...READ_ALOUD_FUNCTION_WORDS], now) * 1000) / 10, end_isl3_coverage: Math.round(bookCoverage(b, steps[lastIsl3 - 1].learned, now) * 1000) / 10, end_isl6_coverage: Math.round(bookCoverage(b, end.learned, now) * 1000) / 10 }
})

// 유닛마다 새로 나오는 책 · 누계
const perUnit = unitList.map((u) => {
  const inU = (f: { n: number } | null) => !!f && f.n >= u.courses[0] && f.n <= u.courses[1]
  const upTo = (f: { n: number } | null) => !!f && f.n <= u.courses[1]
  return { island: u.island, unitInIsland: u.unitInIsland, unit: u.unit, title: u.title, approx: u.approx, courses: u.courses, learned_count: u.learned_count, new_open: rows.filter((r) => inU(r.open)).map((r) => r.title), cum_open: rows.filter((r) => upTo(r.open)).length }
})
const gaps: { from: string; to: string; units: number; courses: [number, number]; approx: boolean }[] = []
let cur: (typeof perUnit)[number][] = []
const flush = () => { if (cur.length) gaps.push({ from: `섬${cur[0].island}-${cur[0].unitInIsland}`, to: `섬${cur.at(-1)!.island}-${cur.at(-1)!.unitInIsland}`, units: cur.length, courses: [cur[0].courses[0], cur.at(-1)!.courses[1]], approx: cur.some((u) => u.approx) }); cur = [] }
for (const u of perUnit) { if (u.new_open.length) flush(); else cur.push(u) }
flush()

// ── 구간 재고: 코스 기준(처음 나오는 섬) ──
const groupOfIsl = (i: number) => BANDS.find((d) => d.islands.includes(i))!.key
const byIsland = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`island${i}`, rows.filter((r) => r.open?.island === i).length]))
const never = rows.filter((r) => !r.open)
const courseBand = Object.fromEntries(BANDS.filter((d) => d.islands.length).map((d) => [d.key, rows.filter((r) => r.open && groupOfIsl(r.open.island) === d.key).length]))

// ── 구간 재고: 앱 판정(band-stock 그대로) ──
const stock = await loadStockBooks(db)
const bs = bandStock(stock)
const appRows = bs.rows.map((r) => ({ key: r.def.key, label: r.def.label, min: r.def.min, easyMin: r.def.easyMin, prod: r.prod, dev: r.dev, draft: r.draft, walk: r.walk, gapProd: r.gapProd, gapDev: r.gapDev, members: stock.filter((b) => bandsOf(b).includes(r.def.key)).length }))
const stockById = new Map(stock.map((b) => [b.bookId, b]))
// 열린 바다(코드 정의 = 쓰임 판정에 open 구간) × 섬 6 끝 미도달 책
const seaOf = (id: string) => usesOpenSea(stockById.get(id)?.usage ?? null)
const seaCross = {
  never_after_isl6: never.length,
  never_with_open_usage: never.filter((r) => seaOf(r.id)).length,
  never_with_open_usage_dev_open: never.filter((r) => { const b = stockById.get(r.id); return !!b && usesOpenSea(b.usage) && !isWordless(b) && unmet(b, 'dev').length === 0 }).length,
  never_by_kind: never.reduce((a, r) => { a[r.kind] = (a[r.kind] ?? 0) + 1; return a }, {} as Record<string, number>),
  open_usage_all_575: rows.filter((r) => seaOf(r.id)).length,
}
// 책의 elements.level(앱 band-stock 의 섬) × 코스 기준 처음 섬
const levelVsCourse: Record<string, number> = {}
for (const r of rows) { const k = `level${stockById.get(r.id)?.island ?? '-'}→open${r.open?.island ?? 'never'}`; levelVsCourse[k] = (levelVsCourse[k] ?? 0) + 1 }

const summary = {
  made_with: 'course-fit-isl456.mts · 섬1 DB 운영 manifest + 앱 buildLetterIsland/buildPhonicsIsland · 섬4~6 근사(CURRICULUM_UNITS newWords 유닛 끝) · 섬1~3 readAloudChoice 95% 또는 bookCoverage 98% · 섬4~6 bookCoverage 98% · band-stock bandStock(loadStockBooks)',
  now: now.toISOString(),
  island_end_learned: islandEnd, island_courses: islandCourses, check_isl1_3: check,
  books: rows.length, by_kind: rows.reduce((a, r) => { a[r.kind] = (a[r.kind] ?? 0) + 1; return a }, {} as Record<string, number>), no_page_text: loaded.noText.length,
  first_open_by_island: { ...byIsland, never: never.length },
  first_alone_by_island: { ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`island${i}`, rows.filter((r) => r.alone?.island === i).length])), never: rows.filter((r) => !r.alone).length },
  course_band: courseBand,
  sens_function_words: { note: '참고 — 섬 4부터 앱 기능어 39 를 배운 낱말에 더함', first_open_by_island: { ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`island${i}`, rows.filter((r) => r.open_sens_fw?.island === i).length])), never: rows.filter((r) => !r.open_sens_fw).length } },
  gaps,
  app_band_stock: { focus: bs.focus, worst: bs.worst, stock_books: bs.books, rows: appRows },
  open_sea: seaCross,
  level_vs_course: levelVsCourse,
}
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify({ ...summary, per_unit: perUnit.filter((u) => u.island >= 4 || u.new_open.length), rows: rows.sort((a, b) => (a.open?.n ?? 9999) - (b.open?.n ?? 9999) || a.title.localeCompare(b.title)), no_page_text: loaded.noText }, null, 1) + '\n')
console.log(JSON.stringify(summary, null, 1))
