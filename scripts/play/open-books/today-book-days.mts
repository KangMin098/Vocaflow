// scripts/play/open-books/today-book-days.mts
// 11차 §2 — 유닛 맞춤 이야기 31편(어드민 고정본)이 섬 1 코스 1~155 에서 오늘의 책으로 어떻게 나오는가(읽기만 · DB 0).
// 판정·고르기 = 앱 readAloudChoice · pickTodayBook 그대로. 하루 = 코스 하나(코스 k 를 마친 날의 배운 낱말 = 코스 1..k 활동 낱말 합).
// 두 경우: A 아이가 고른 책을 그날 읽는다(읽은 책 기록이 쌓인다) · B 읽지 않는다(기록 없음).
// 입력: --stories <unit-fit-passed-*.json> --steps <unit-fit-steps.json>(어드민 course-fit.mts --steps-out, DB manifest 에서 만든 것) [--out <json>]
// 실행(apps/web): node <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/today-book-days.mts --stories … --steps …
import fs from 'node:fs'
import { readAloudChoice } from '../../../apps/web/src/lib/play-content/read-aloud-fit'
import { pickTodayBook, type TodayBook } from '../../../apps/web/src/lib/play-content/book-reads'

const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
type Story = { id: string; unitNo: number; title: string; premeet: string[]; pages: { n: number; text: string }[]; first_course: number }
const stories = (JSON.parse(fs.readFileSync(val('stories')!, 'utf8')) as { stories: Story[] }).stories
const steps = (JSON.parse(fs.readFileSync(val('steps')!, 'utf8')) as { steps: { n: number; course: string; unitNo: number; day: number; learned: string[] }[] }).steps

const books: TodayBook[] = stories.map(story => ({
  id: story.id, title: story.title, level: 1, cover: '', pictureLed: true, questions: [],
  premeet: story.premeet.map(word => word.toLowerCase()),
  pages: [...story.pages].sort((a, b) => a.n - b.n).map(page => ({ image: '', imageAlt: '', text: page.text, audio: '' })),
}))
const now = new Date('2026-12-23T03:00:00Z')

type Row = { n: number; course: string; unitNo: number; candidates: number; candidatesUnread: number; pickA: string | null; pickB: string | null; pickP?: string | null }
const rows: Row[] = []
const readA: string[] = []
for (const step of steps) {
  const eligible = books.filter(book => readAloudChoice(book.pages, step.learned, book.premeet ?? []).eligible)
  const a = pickTodayBook(books, { learnedWords: step.learned, readBookIds: readA, now, island: 1 })
  const b = pickTodayBook(books, { learnedWords: step.learned, readBookIds: [], now, island: 1 })
  rows.push({ n: step.n, course: step.course, unitNo: step.unitNo, candidates: eligible.length, candidatesUnread: eligible.filter(book => !readA.includes(book.id)).length, pickA: a?.book.id ?? null, pickB: b?.book.id ?? null })
  if (a) readA.push(a.book.id)
}

function runs(key: 'pickA' | 'pickB' | 'pickP') {
  const out: { book: string | null; from: number; to: number; days: number }[] = []
  for (const row of rows) {
    const last = out.at(-1)
    if (last && last.book === row[key]) { last.to = row.n; last.days++ } else out.push({ book: row[key], from: row.n, to: row.n, days: 1 })
  }
  return out
}
const summary = (key: 'pickA' | 'pickB' | 'pickP') => {
  const r = runs(key)
  const books_ = r.filter(x => x.book)
  return {
    zeroDays: rows.filter(row => !row[key]).length,
    firstBookCourse: rows.find(row => row[key])?.n ?? null,
    distinctBooks: new Set(rows.map(row => row[key]).filter(Boolean)).size,
    longestSameBook: books_.reduce((m, x) => x.days > m.days ? x : m, { book: null as string | null, from: 0, to: 0, days: 0 }),
    longestZero: r.filter(x => !x.book).reduce((m, x) => x.days > m.days ? x : m, { book: null as string | null, from: 0, to: 0, days: 0 }),
    runs: r,
  }
}
// 고칠 안(시뮬레이션만 — 앱 규칙은 그대로): 되는 책 모두를 후보로, 아직 안 만난 책 먼저(앱 순서: 미리 만나기 수 → id),
// 다 만났으면 가장 오래전에 만난 책(그림 산책과 같은 규칙). 「만남」 = 그날 내보임 — 매일 읽는 아이(A)와 같고, 안 읽는 아이도 다음 날 다른 책이 나온다.
function proposed() {
  const last = new Map<string, number>()
  return rows.map((row, index) => {
    const learned = steps[index].learned
    const fit = books.map(book => ({ book, fit: readAloudChoice(book.pages, learned, book.premeet ?? []) })).filter(item => item.fit.eligible)
    const fresh = fit.filter(item => !last.has(item.book.id)).sort((a, b) => (a.fit.premeetNeeded ?? 0) - (b.fit.premeetNeeded ?? 0) || a.book.id.localeCompare(b.book.id))
    const pick = fresh[0]?.book ?? fit.sort((a, b) => last.get(a.book.id)! - last.get(b.book.id)! || a.book.id.localeCompare(b.book.id))[0]?.book ?? null
    if (pick) last.set(pick.id, row.n)
    return { ...row, pickP: pick?.id ?? null }
  })
}
const prop = proposed()
for (const [i, row] of prop.entries()) (rows[i] as Row & { pickP?: string | null }).pickP = row.pickP
function maxGap(key: 'pickP') {
  const seenAt = new Map<string, number[]>()
  for (const row of rows as (Row & { pickP?: string | null })[]) if (row[key]) seenAt.set(row[key]!, [...(seenAt.get(row[key]!) ?? []), row.n])
  let gap = 0
  for (const at of seenAt.values()) for (let i = 1; i < at.length; i++) gap = Math.max(gap, at[i] - at[i - 1])
  return { maxReturnGap: gap, maxTimesOne: Math.max(...[...seenAt.values()].map(at => at.length)) }
}
const result = { made_from: { stories: val('stories'), steps: val('steps') }, courses: rows.length, books: books.length, A_reads_daily: summary('pickA'), B_never_reads: summary('pickB'), P_proposed: { ...summary('pickP'), ...maxGap('pickP') }, rows }
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify(result, null, 1) + '\n')
for (const key of ['A_reads_daily', 'B_never_reads', 'P_proposed'] as const) {
  const s = result[key]
  console.log(`${key}: 0권 ${s.zeroDays}일 · 처음 책 코스 ${s.firstBookCourse} · 나온 책 ${s.distinctBooks} · 최장 같은 책 ${s.longestSameBook.days}일(${s.longestSameBook.book} ${s.longestSameBook.from}~${s.longestSameBook.to}) · 최장 0권 ${s.longestZero.days}일(${s.longestZero.from}~${s.longestZero.to})`)
  console.log('  ' + s.runs.map(x => `${x.from}-${x.to}:${x.book ? x.book.replace('unit-fit-', '') : '0'}`).join(' | '))
}
console.log('후보 수(코스:후보/안읽은후보) ' + rows.filter(row => row.n % 5 === 0 || row.n <= 3).map(row => `${row.n}:${row.candidates}/${row.candidatesUnread}`).join(' '))
