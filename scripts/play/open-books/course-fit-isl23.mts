// scripts/play/open-books/course-fit-isl23.mts
// 열리는 책 11차 §1·§2 — 구간 나(섬 2 글자 섬 · 섬 3 파닉스 섬) 코스의 유닛별 배운 낱말과, 가진 책 전부가 처음 나오는 코스(읽기만 · DB 쓰기 0).
// 앱과 같은 규칙(feat/play-method 앱 함수를 그대로 불러 씀):
//   배운 낱말 = 앱 learnedWordsOf — 마친 코스 활동 낱말(activityWords) 합. 코스 차례 = 섬 1(운영 채널 발행 묶음 manifest) → 섬 2 buildLetterIsland() → 섬 3 buildPhonicsIsland().
//   섬 2 아이는 섬 1 코스를 모두 마쳤다고 본다(낱말은 섬을 넘어 쌓인다).
//   읽어 주기(95%) = readAloudChoice(쪽 글, 배운 낱말, 미리 만나기).eligible — 뜻 낱말 95% · 80% 바닥 · 미리 만나기 셋 이하로 채움.
//   혼자 읽기(98%) = bookCoverage(쪽 글, 배운 낱말, now) ≥ COVERAGE.independent — 모든 낱말 TextFit 적합도.
// 책 = 판 없는 꾸러미(edition_id null)의 책마다 최신 개정 elements.page_words(앱 today-book-shelf 와 같음) · 미리 만나기 = elements.premeet.words(앞 20).
// 실행(Vocaflow-play-method/apps/web — 앱 tsconfig 의 @/ 경로): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json
//   ../../../Vocaflow-play-method-admin/scripts/play/open-books/course-fit-isl23.mts --out <json> [--stories <json: {stories:[{id,title,unit?,pages:[{text}],premeet:[]}]}>] [--now <ISO>]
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

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
// 시각은 주입 — 고정값이 기본(시계를 읽지 않는다). TextFit 은 fsrs 가 비어 있어 now 가 결과를 바꾸지 않는다.
const now = new Date(val('now') ?? '2026-12-24T00:00:00Z')

type Manifest = { islands: { id: string; title: string; levels: { order: number; unitIds: string[] }[] }[]; units: { id: string; title: string; courseIds: string[] }[]; courses: { id: string; dayInUnit: number; activities: unknown[] }[] }
export type Step = { n: number; island: number; islandTitle: string; unit: string; unitTitle: string; unitNo: number; unitInIsland: number; day: number; course: string; learned: string[]; newWords: string[] }

export function courseSteps(manifests: Manifest[]): Step[] {
  const steps: Step[] = []
  const learned = new Set<string>()
  let unitNo = 0
  manifests.forEach((m, mi) => {
    const units = new Map(m.units.map((u) => [u.id, u]))
    const courses = new Map(m.courses.map((c) => [c.id, c]))
    for (const isl of m.islands) {
      let inIsland = 0
      for (const lv of [...isl.levels].sort((a, b) => a.order - b.order)) for (const uid of lv.unitIds) {
        unitNo++; inIsland++
        for (const cid of units.get(uid)?.courseIds ?? []) {
          const c = courses.get(cid)
          if (!c) throw new Error(`코스 없음 ${cid}`)
          const before = new Set(learned)
          for (const a of c.activities) for (const w of activityWords(a as never)) learned.add(String(w.word).toLowerCase())
          steps.push({ n: steps.length + 1, island: mi + 1, islandTitle: isl.title, unit: uid, unitTitle: units.get(uid)?.title ?? uid, unitNo, unitInIsland: inIsland, day: c.dayInUnit, course: cid, learned: [...learned], newWords: [...learned].filter((w) => !before.has(w)) })
        }
      }
    }
  })
  return steps
}

export type FitBook = { id: string; title: string; kind: string; unit?: number | null; pages: { text: string }[]; premeet: string[] }
export function firstCourses(book: FitBook, steps: Step[]) {
  let aloud: Step | null = null, alone: Step | null = null
  for (const s of steps) {
    if (!aloud && readAloudChoice(book.pages, s.learned, book.premeet).eligible) aloud = s
    if (!alone && bookCoverage(book, s.learned, now) >= COVERAGE.independent) alone = s
    if (aloud && alone) break
  }
  const end = steps.at(-1)!
  const at = (s: Step | null) => s ? { n: s.n, island: s.island, unitNo: s.unitNo, unitInIsland: s.unitInIsland, day: s.day } : null
  return { aloud: at(aloud), alone: at(alone), end_aloud_base: Math.round(readAloudChoice(book.pages, end.learned, book.premeet).base.ratio * 1000) / 10, end_coverage: Math.round(bookCoverage(book, end.learned, now) * 1000) / 10 }
}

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

const rel = await db.from('play_bundle_releases').select('bundle_id').eq('channel', 'default').single()
if (rel.error) throw new Error(rel.error.message)
const one = (await db.from('play_content_bundles').select('manifest').eq('id', rel.data.bundle_id).single()).data!.manifest as Manifest
const steps = courseSteps([one, buildLetterIsland() as unknown as Manifest, buildPhonicsIsland() as unknown as Manifest])
const isl23 = steps.filter((s) => s.island >= 2)

const unitsOf = (island: number) => [...new Set(steps.filter((s) => s.island === island).map((s) => s.unit))].map((u) => {
  const ss = steps.filter((s) => s.unit === u)
  return { island, unitNo: ss[0].unitNo, unitInIsland: ss[0].unitInIsland, unit: u, title: ss[0].unitTitle, courses: [ss[0].n, ss.at(-1)!.n], new_words: ss.flatMap((s) => s.newWords), learned_count: ss.at(-1)!.learned.length, learned_through: ss.at(-1)!.learned }
})
const units = [...unitsOf(2), ...unitsOf(3)]
if (val('steps-out')) {
  // 섬 2 유닛 맞춤 이야기 쓰기·검사용(DB 없이): 섬 1~3 코스마다 배운 낱말 + 섬 2·3 유닛 표
  fs.writeFileSync(val('steps-out')!, JSON.stringify({ source: 'course-fit-isl23.mts — 섬1 DB 운영 manifest + 앱 buildLetterIsland/buildPhonicsIsland · activityWords 합', made_at: now.toISOString(), units, steps: steps.map((s) => ({ n: s.n, island: s.island, unitNo: s.unitNo, unitInIsland: s.unitInIsland, day: s.day, learned: s.learned })) }, null, 1) + '\n')
  console.log(`steps ${steps.length} · units ${units.length} → ${val('steps-out')}`)
  process.exit(0)
}

let loaded: { books: FitBook[]; noText: { id: string; title: string; kind: string }[] }
if (val('stories')) loaded = { books: (JSON.parse(fs.readFileSync(val('stories')!, 'utf8')).stories as FitBook[]).map((b) => ({ ...b, kind: b.kind ?? 'story' })), noText: [] }
else loaded = await loadBooks()
const rows = loaded.books.map((b) => ({ id: b.id, title: b.title, kind: b.kind, unit: b.unit ?? null, ...firstCourses(b, steps) }))

// 섬 2~3 유닛마다: 그 유닛에서 처음 되는 책(읽어 주기·혼자 읽기) · 그때까지 되는 책 누계(섬 1 에서 이미 된 책 포함)
const perUnit = units.map((u) => {
  const inU = (f: { n: number } | null) => !!f && f.n >= u.courses[0] && f.n <= u.courses[1]
  const upTo = (f: { n: number } | null) => !!f && f.n <= u.courses[1]
  return { island: u.island, unitInIsland: u.unitInIsland, title: u.title, courses: u.courses, new_aloud: rows.filter((r) => inU(r.aloud)).map((r) => r.title), new_alone: rows.filter((r) => inU(r.alone)).map((r) => r.title), cum_aloud: rows.filter((r) => upTo(r.aloud)).length, cum_alone: rows.filter((r) => upTo(r.alone)).length }
})
// 빈 구간 = 새로 되는 책(읽어 주기)이 0 인 유닛이 이어진 구간
const gaps: { from: string; to: string; units: number; courses: [number, number] }[] = []
let cur: (typeof perUnit)[number][] = []
const flush = () => { if (cur.length) gaps.push({ from: `섬${cur[0].island}-${cur[0].unitInIsland}`, to: `섬${cur.at(-1)!.island}-${cur.at(-1)!.unitInIsland}`, units: cur.length, courses: [cur[0].courses[0], cur.at(-1)!.courses[1]] }); cur = [] }
for (const u of perUnit) { if (u.new_aloud.length) flush(); else cur.push(u) }
flush()

const by = (k: 'aloud' | 'alone', isl: number | 'none') => rows.filter((r) => isl === 'none' ? !r[k] : r[k]?.island === isl).length
const summary = {
  made_with: 'course-fit-isl23.mts · 섬1 DB 운영 manifest + 앱 buildLetterIsland/buildPhonicsIsland · readAloudChoice 95% · bookCoverage 98%',
  now: now.toISOString(),
  courses: { island1: steps.filter((s) => s.island === 1).length, island2: steps.filter((s) => s.island === 2).length, island3: steps.filter((s) => s.island === 3).length },
  units: { island2: unitsOf(2).length, island3: unitsOf(3).length },
  books: rows.length, no_page_text: loaded.noText.length,
  first_aloud: { island1: by('aloud', 1), island2: by('aloud', 2), island3: by('aloud', 3), never: by('aloud', 'none') },
  first_alone: { island1: by('alone', 1), island2: by('alone', 2), island3: by('alone', 3), never: by('alone', 'none') },
  gaps,
}
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify({ ...summary, units, per_unit: perUnit, rows: rows.sort((a, b) => (a.aloud?.n ?? 9999) - (b.aloud?.n ?? 9999) || a.title.localeCompare(b.title)), no_page_text: loaded.noText, steps: isl23.map(({ learned, ...s }) => ({ ...s, learned_count: learned.length })) }, null, 1) + '\n')
console.log(JSON.stringify(summary, null, 1))
