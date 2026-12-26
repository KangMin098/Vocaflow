// scripts/play/open-books/course-fit.mts
// 열리는 책 8차 §1·§3 — 읽어 줄 책이 섬 1 코스 몇 번째에서 처음 나오는가(읽기만 · DB 쓰기 0).
// 앱과 같은 규칙: 판정 = 앱 readAloudChoice(feat/play-method apps/web/src/lib/play-content/read-aloud-fit.ts 를 그대로 불러 씀 —
//   기능어 39 밖 뜻 낱말 토큰의 아는 비율 95% · 80% 바닥 · 미리 만나기 낱말 셋 이하로 채움).
// 배운 낱말 = 앱 learnedWordsOf: 마친 코스 활동 낱말(activityWords) 합. 코스 차례 = 운영 채널 발행 묶음 manifest 의 섬 단계(levels.order) → unitIds → 단원 courseIds.
// 책 쪽 글 = elements.page_words(앱 today-book-shelf 와 같음) · 미리 만나기 = readPremeetSplit(e).words(앞 20).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/course-fit.mts
//   [--out <json>] [--stories <json: {stories:[{id,title,unit?,pages:[{text}],premeet:[]}]}>]  (--stories 를 주면 그 이야기만 잰다)
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readAloudChoice } from '../../../../Vocaflow-play-method/apps/web/src/lib/play-content/read-aloud-fit'
import { activityWords } from '../../../../Vocaflow-play-method/apps/web/src/components/kids/contracts'
import { readPremeetSplit } from '../../../apps/web/src/lib/play-factory/premeet-split'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { groupsOf } from '../../../apps/web/src/lib/play-factory/band-stock'
import { knowledgeWords } from '../../../apps/web/src/lib/play-content/word-tokens'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient

type Course = { id: string; unitId: string; dayInUnit: number; activities: unknown[] }
export type CourseStep = { n: number; course: string; unit: string; unitNo: number; day: number; learned: string[]; newWords: string[] }

/** 운영 채널 발행 묶음에서 코스 차례와 코스마다 쌓인 배운 낱말. */
export async function courseSteps(client: SupabaseClient): Promise<CourseStep[]> {
  const rel = await client.from('play_bundle_releases').select('bundle_id').eq('channel', 'default').single()
  if (rel.error) throw new Error(rel.error.message)
  const b = await client.from('play_content_bundles').select('manifest').eq('id', rel.data.bundle_id).single()
  if (b.error) throw new Error(b.error.message)
  const m = b.data.manifest as { islands: { levels: { order: number; unitIds: string[] }[] }[]; units: { id: string; courseIds: string[] }[]; courses: Course[] }
  const units = new Map(m.units.map((u) => [u.id, u]))
  const courses = new Map(m.courses.map((c) => [c.id, c]))
  const order: string[] = []
  for (const isl of m.islands) for (const lv of [...isl.levels].sort((a, b) => a.order - b.order)) for (const u of lv.unitIds) order.push(u)
  const steps: CourseStep[] = []
  const learned = new Set<string>()
  order.forEach((uid, ui) => {
    for (const cid of units.get(uid)?.courseIds ?? []) {
      const c = courses.get(cid)
      if (!c) throw new Error(`코스 없음 ${cid}`)
      const before = new Set(learned)
      for (const a of c.activities) for (const w of activityWords(a as never)) learned.add(String(w.word).toLowerCase())
      steps.push({ n: steps.length + 1, course: cid, unit: uid, unitNo: ui + 1, day: c.dayInUnit, learned: [...learned], newWords: [...learned].filter((w) => !before.has(w)) })
    }
  })
  return steps
}

export type FitBook = { id: string; title: string; unit?: number; pages: { text: string }[]; premeet: string[] }
/** 처음 나오는 코스(readAloudChoice.eligible 이 처음 참인 코스 번호) · 그때 비율·미리 만나기 수 · 섬 1 끝 바닥 비율. */
export function firstCourse(book: FitBook, steps: CourseStep[]) {
  for (const s of steps) {
    const c = readAloudChoice(book.pages, s.learned, book.premeet)
    if (c.eligible) return { first: s.n, course: s.course, unitNo: s.unitNo, day: s.day, base: Math.round(c.base.ratio * 1000) / 10, premeetNeeded: c.premeetNeeded, total: c.base.total }
  }
  const last = readAloudChoice(book.pages, steps.at(-1)!.learned, book.premeet)
  return { first: null, course: null, unitNo: null, day: null, base: Math.round(last.base.ratio * 1000) / 10, premeetNeeded: last.premeetNeeded, total: last.base.total, unknownAtEnd: unknownAt(book, steps.at(-1)!.learned) }
}
const FUNC = new Set(['i', 'me', 'my', 'you', 'your', 'we', 'our', 'it', 'its', 'he', 'his', 'she', 'her', 'they', 'their', 'a', 'an', 'the', 'this', 'that', 'here', 'there', 'is', 'am', 'are', 'was', 'can', 'do', 'does', 'and', 'but', 'or', 'in', 'on', 'at', 'to', 'of', 'with', 'see'])
function unknownAt(book: FitBook, learned: string[]) {
  const k = new Set(learned)
  const out = new Map<string, number>()
  // 앎 판정(knowledgeWords) — 모르는 낱말: 줄임꼴은 풀어 부분마다(don't → do·not), 굽은 따옴표도 같게.
  for (const p of book.pages) for (const w of knowledgeWords(p.text)) {
    if (FUNC.has(w) || k.has(w) || (w.endsWith('es') && k.has(w.slice(0, -2))) || (w.endsWith('s') && k.has(w.slice(0, -1)))) continue
    out.set(w, (out.get(w) ?? 0) + 1)
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w, n]) => `${w}×${n}`)
}

const steps = await courseSteps(db)
if (val('steps-out')) {
  // 이야기 쓰기·검사용(DB 없이): 코스마다 배운 낱말 + 유닛 이름·유닛에서 처음 배우는 낱말
  const rel = await db.from('play_bundle_releases').select('bundle_id').eq('channel', 'default').single()
  const man = (await db.from('play_content_bundles').select('manifest').eq('id', rel.data!.bundle_id).single()).data!.manifest as { units: { id: string; title: string }[] }
  const titles = new Map(man.units.map((u) => [u.id, u.title]))
  const units = [...new Set(steps.map((s) => s.unit))].map((u, i) => {
    const ss = steps.filter((s) => s.unit === u)
    return { unitNo: i + 1, unit: u, title: titles.get(u) ?? u, courses: [ss[0].n, ss.at(-1)!.n], new_words: ss.flatMap((s) => s.newWords), learned_through: ss.at(-1)!.learned }
  })
  fs.writeFileSync(val('steps-out')!, JSON.stringify({ source: 'play_bundle_releases default → play_content_bundles manifest · 앱 activityWords 합', made_at: new Date().toISOString(), units, steps: steps.map((s) => ({ n: s.n, course: s.course, unitNo: s.unitNo, day: s.day, learned: s.learned })) }, null, 1) + '\n')
  console.log(`steps ${steps.length} · units ${units.length} → ${val('steps-out')}`)
  process.exit(0)
}
let books: FitBook[] = []
if (val('stories')) {
  books = (JSON.parse(fs.readFileSync(val('stories')!, 'utf8')).stories as FitBook[])
} else {
  const stock = (await loadStockBooks(db)).filter((b) => groupsOf(b).includes('가'))
  for (const b of stock) {
    const { data, error } = await db.from('play_book_bundles').select('elements').eq('book_id', b.bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1)
    if (error) throw new Error(error.message)
    const e = data?.[0]?.elements as Record<string, unknown> | undefined
    if (!e?.read_aloud) continue
    const pw = ((e.page_words as { page: number; text: string }[] | undefined) ?? []).sort((x, y) => x.page - y.page)
    books.push({ id: b.bookId, title: `${b.title}${e.release === 'dev' ? ' ★' : ''}`, pages: pw.map((p) => ({ text: p.text })), premeet: readPremeetSplit(e).words.map((w) => w.word).filter(Boolean).slice(0, 20) })
  }
}
const rows = books.map((b) => ({ id: b.id, title: b.title, unit: b.unit ?? null, ...firstCourse(b, steps) })).sort((a, b) => (a.first ?? 999) - (b.first ?? 999) || a.title.localeCompare(b.title))
const summary = { courses: steps.length, units: new Set(steps.map((s) => s.unit)).size, books: rows.length, by_course_5: steps.filter((s) => s.n % 5 === 0).map((s) => `${s.n}:${s.unit}:${s.learned.length}`), rows }
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify({ ...summary, steps: steps.map(({ learned, ...s }) => ({ ...s, learned_count: learned.length })) }, null, 1) + '\n')
for (const r of rows) console.log(`${String(r.first ?? '-').padStart(3)} ${r.unitNo ? `유닛${r.unitNo}·${r.day}일` : '없음      '} base ${r.base}% 미리${r.premeetNeeded ?? '-'} 뜻${r.total} | ${r.title}${r.unit ? ` (목표 유닛 ${r.unit})` : ''}${'unknownAtEnd' in r && r.unknownAtEnd ? ` · 끝까지 모름 ${(r.unknownAtEnd as string[]).join(' ')}` : ''}`)
console.log(JSON.stringify({ courses: summary.courses, units: summary.units, books: summary.books, appearing: rows.filter((r) => r.first).length }))
