// scripts/play/open-books/today-book-days.mts
// 11차 §2 · 12차 §3 — 유닛 맞춤 이야기 31편(어드민 고정본)이 섬 1 코스 1~155 에서 오늘의 책으로 어떻게 나오는가(읽기만 · DB 0).
// 판정·고르기 = 앱 readAloudChoice · pickTodayBook 그대로(12차 차례: 안 만난 책 먼저 → 가장 오래전에 만난 책 · 오늘 내보인 책은 그날 그대로).
// 하루 = 코스 하나(코스 k 를 마친 날의 배운 낱말 = 코스 1..k 활동 낱말 합). 날마다 앱처럼 만남을 쌓는다 —
//   A 매일 읽는 아이: 내보인 기록(기기) + 읽은 책 기록(서버) · B 읽지 않는 아이: 내보인 기록만 · C 읽지 않고 기기 기록도 없음(쿠키를 못 쓰는 기기).
// 입력: --stories <unit-fit-passed-*.json> --steps <unit-fit-steps.json>(어드민 course-fit.mts --steps-out, DB manifest 에서 만든 것) [--out <json>]
// 실행(apps/web): node <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/today-book-days.mts --stories … --steps …
import fs from 'node:fs'
import { readAloudChoice } from '../../../apps/web/src/lib/play-content/read-aloud-fit'
import { pickTodayBook, type BookMeeting, type TodayBook } from '../../../apps/web/src/lib/play-content/book-reads'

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
const start = Date.parse('2026-12-01T03:00:00Z') // 첫 코스 날 KST 정오

type Scenario = 'A' | 'B' | 'C'
const SCENARIOS: Record<Scenario, string> = { A: '매일 읽는 아이', B: '읽지 않는 아이(기기 기록 있음)', C: '읽지 않는 아이(기기 기록 없음)' }
type Row = { n: number; course: string; unitNo: number; candidates: number } & Record<Scenario, string | null>
const rows: Row[] = steps.map(step => ({ n: step.n, course: step.course, unitNo: step.unitNo, candidates: books.filter(book => readAloudChoice(book.pages, step.learned, book.premeet ?? []).eligible).length, A: null, B: null, C: null }))
let sameDayChanged = 0
for (const key of Object.keys(SCENARIOS) as Scenario[]) {
  const meetings: BookMeeting[] = []
  const reads: string[] = []
  steps.forEach((step, index) => {
    const now = new Date(start + index * 86400000)
    const pick = () => pickTodayBook(books, { learnedWords: step.learned, readBookIds: reads, now, island: 1, meetings })?.book.id ?? null
    const id = pick()
    rows[index][key] = id
    if (!id) return
    if (key !== 'C') meetings.push({ bookId: id, at: new Date(now.getTime() + 3600000).toISOString(), shown: true })
    // 같은 날 다시 열어도 같은 책(읽기 전)
    if (key !== 'A' && pick() !== id) sameDayChanged++
    if (key === 'A') { reads.push(id); meetings.push({ bookId: id, at: new Date(now.getTime() + 7200000).toISOString() }) }
  })
}

function runs(key: Scenario) {
  const out: { book: string | null; from: number; to: number; days: number }[] = []
  for (const row of rows) {
    const last = out.at(-1)
    if (last && last.book === row[key]) { last.to = row.n; last.days++ } else out.push({ book: row[key], from: row.n, to: row.n, days: 1 })
  }
  return out
}
function summary(key: Scenario) {
  const r = runs(key)
  const longest = (items: typeof r) => items.reduce((m, x) => x.days > m.days ? x : m, { book: null as string | null, from: 0, to: 0, days: 0 })
  const seenAt = new Map<string, number[]>()
  for (const row of rows) if (row[key]) seenAt.set(row[key]!, [...(seenAt.get(row[key]!) ?? []), row.n])
  let gap = 0
  for (const at of seenAt.values()) for (let i = 1; i < at.length; i++) gap = Math.max(gap, at[i] - at[i - 1])
  return {
    label: SCENARIOS[key],
    zeroDays: rows.filter(row => !row[key]).map(row => row.n),
    distinctBooks: seenAt.size,
    longestSameBook: longest(r.filter(x => x.book)),
    maxReturnGap: gap,
    runs: r,
  }
}
const result = { made_from: { stories: val('stories'), steps: val('steps') }, rule: '12차 pickTodayBook(섬 1~2): 안 만난 책 먼저 → 가장 오래전에 만난 책 · 오늘 내보인 책은 그날 그대로', courses: rows.length, books: books.length, sameDayChanged,
  A: summary('A'), B: summary('B'), C: summary('C'), rows }
if (val('out')) fs.writeFileSync(val('out')!, JSON.stringify(result, null, 1) + '\n')
for (const key of Object.keys(SCENARIOS) as Scenario[]) {
  const s = result[key]
  console.log(`${key} ${s.label}: 0권 ${s.zeroDays.length}일(${s.zeroDays.join(',') || '-'}) · 나온 책 ${s.distinctBooks} · 같은 책 연속 최장 ${s.longestSameBook.days}일(${s.longestSameBook.book} ${s.longestSameBook.from}~${s.longestSameBook.to}) · 다시 오는 간격 최대 ${s.maxReturnGap}일`)
}
console.log(`같은 날 다시 열어 바뀐 날 ${sameDayChanged}`)
console.log('후보 수 ' + rows.filter(row => row.n % 10 === 0 || row.n <= 2).map(row => `${row.n}:${row.candidates}`).join(' '))
