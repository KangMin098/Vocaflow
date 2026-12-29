// apps/web/src/app/kids/_data/__tests__/unit-fit-blockers.test.ts
// @vitest-environment node
// 58차 — 섬 3~6 유닛 맞춤 이야기(elements.own_unit)마다 아는 낱말 관문을 막는 낱말을 가른다(걷기 전용 · PLAY_WALK=1).
// 아이가 그 유닛을 마친 때 배운 낱말(꾸러미 차례로 그 유닛까지의 코스 activityReadWords)로 잰다.
// 갈래: 미리 만나기(premeet — 셈에서 빠짐) · 이름 · 배운 낱말의 굴절꼴 · 사이트 낱말(sight-pop 정답) · 가르치지 않은 기능어 · 진짜 모르는 낱말.
// 「옛 셈」은 58차 고침 전(activityWords · 굴절꼴 없음 · 소리 없는 책 이름 없음)이다. WALK_OUT_BLOCKERS=<파일> 이면 표를 쓴다.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { activityReadWords, activityWords, type KidsCourse } from '@/components/kids/contracts'
import { todayBookShelf, withDevOpenRows, type ShelfBook, type ShelfBundleRow } from '@/lib/play-content/today-book-shelf'
import { bookCoverage } from '@/lib/play-content/book-reads'
import { bookListenRead, knownLemmas } from '@/lib/play-content/listen-read'
import { lemmaOf, meaningLemmas } from '@/lib/play-factory/read-aloud-words'
import { bundleRelease } from '@/lib/play-factory/release-marker'

type Manifest = { units: { id: string; courseIds: string[] }[]; courses: (KidsCourse & { unitId: string })[] }
const root = resolve(process.cwd(), '../..')
const manifest = JSON.parse(readFileSync(resolve(root, 'scripts/play/bundle/dev-channel/story-island-release.manifest.json'), 'utf8')) as Manifest
const fixture = JSON.parse(readFileSync(resolve(process.cwd(), 'src/app/kids/_data/__tests__/fixtures/shelf-snapshot.json'), 'utf8')) as { bundles: ShelfBundleRow[]; books: ShelfBook[]; devOpen: string[]; devBundles: ShelfBundleRow[] }

/** 닫힌 갈래 낱말(대명사·한정사·전치사·접속사·조동사·부정·흔한 부사) — 이야기 낱말 관문의 「가르치지 않은 기능어」 판정용. */
const CLOSED = new Set('i me my mine you your yours we us our he him his she her they them their it its a an the this that these those here there is am are was were be been being can could will would shall should may might must do does did done have has had and but or so if not no yes too also very now then just up down out off over under into onto from for by with about as all some any each every one two three what who where when why how which than oh'.split(' '))

const now = new Date('2026-12-28T09:00:00Z')
const order = manifest.units.map(unit => unit.id)
const coursesOf = new Map(manifest.units.map(unit => [unit.id, unit.courseIds.map(id => manifest.courses.find(course => course.id === id)!).filter(Boolean)]))
/** 그 유닛까지(그 유닛 포함) 배운 낱말 — 새 셈(activityReadWords)과 옛 셈(activityWords). */
function learnedThrough(unitId: string, fresh: boolean): string[] {
  const upTo = order.slice(0, order.indexOf(unitId) + 1)
  const words = upTo.flatMap(id => (coursesOf.get(id) ?? []).flatMap(course => course.activities.flatMap(activity => fresh ? activityReadWords(activity) : activityWords(activity).map(word => word.word.toLowerCase()))))
  return [...new Set(words)]
}

describe.runIf(process.env.PLAY_WALK === '1')('유닛 맞춤 이야기 — 막는 낱말 가르기', () => {
  it('이야기마다 갈래를 센다', () => {
    const devOpen = new Set(fixture.devOpen)
    const rows = withDevOpenRows(fixture.bundles, fixture.devBundles.filter(row => bundleRelease(row.elements) === 'dev'), devOpen)
    const books = fixture.books.map(book => ({ ...book, illustrations: Array.isArray(book.illustrations) ? book.illustrations : [] }))
    const shelf = new Map(todayBookShelf(rows, books, { devOpen }).map(book => [book.id, book]))
    // 유닛 = elements.own_unit(섬 4~6), 없으면 그림 주소의 own-stories/unit-fitN-<유닛>(섬 2·3 은 own_unit 칸이 없다).
    const unitFromArt = (bookId: string) => { const hit = JSON.stringify(books.find(book => book.id === bookId)?.illustrations ?? []).match(/own-stories\/unit-fit\d-(i(\d)-l\d+-u\d+)\//); return hit ? { unit: hit[1], island: Number(hit[2]) } : undefined }
    const seen = new Set<string>()
    const own = [...fixture.devBundles, ...fixture.bundles].flatMap(row => {
      const unit = (row.elements as { own_unit?: { unit: string; island: number } }).own_unit ?? unitFromArt(row.book_id)
      if (!unit || unit.island < 3 || !order.includes(unit.unit) || seen.has(row.book_id)) return []
      seen.add(row.book_id)
      return [{ row, unit }]
    })
    const table = own.map(({ row, unit }) => {
      const book = shelf.get(row.book_id)
      if (!book) return { unit: unit.unit, island: unit.island, book: row.book_id, onShelf: false }
      const premeetRaw = ((row.elements as { premeet?: { words?: { word?: string }[] } }).premeet?.words ?? []).map(w => String(w?.word ?? '').toLowerCase()).filter(Boolean)
      const namesRaw = ((row.elements as { premeet?: { names?: string[] } }).premeet?.names ?? []).map(name => name.trim().toLowerCase())
      const oldLearned = learnedThrough(unit.unit, false), newLearned = learnedThrough(unit.unit, true)
      const oldKnown = new Set(oldLearned.flatMap(word => [word, lemmaOf(word)])), newKnown = knownLemmas(newLearned)
      const sight = new Set(newLearned.filter(word => !oldLearned.includes(word)))
      const premeet = new Set(premeetRaw), names = new Set(namesRaw.flatMap(name => [name, lemmaOf(name)]))
      const lemmas = meaningLemmas(book.pages.map(page => page.text))
      const oldBlock = lemmas.filter(lemma => !oldKnown.has(lemma) && !premeet.has(lemma) && !(book.silent ? false : names.has(lemma)))
      const kinds = { premeet: lemmas.filter(l => premeet.has(l) && !oldKnown.has(l)).length, name: 0, inflection: 0, sight: 0, closed: 0, unknown: 0 }
      const unknown: string[] = [], closed: string[] = []
      for (const lemma of oldBlock) {
        if (names.has(lemma)) kinds.name++
        else if (sight.has(lemma)) kinds.sight++
        else if (newKnown.has(lemma)) kinds.inflection++
        else if (CLOSED.has(lemma)) { kinds.closed++; closed.push(lemma) }
        else { kinds.unknown++; unknown.push(lemma) }
      }
      const island = Math.max(3, unit.island)
      const before = lemmas.length ? (lemmas.length - oldBlock.length) / lemmas.length : null
      const after = bookListenRead(book, newLearned, island)
      const coverage = island === 3 ? +bookCoverage(book, newLearned, now, book.names).toFixed(3) : null
      return { unit: unit.unit, island: unit.island, book: row.book_id, title: book.title, silent: book.silent === true, lemmas: lemmas.length, before: before === null ? null : +before.toFixed(3), after: after.ratio === null ? null : +after.ratio.toFixed(3), mode: after.mode, coverage, kinds, closed, unknown }
    })
    if (process.env.WALK_OUT_BLOCKERS) writeFileSync(process.env.WALK_OUT_BLOCKERS, JSON.stringify(table, null, 1) + '\n')
    expect(table.length).toBeGreaterThan(0)
  })
})
