// apps/web/src/app/kids/_data/__tests__/edition-isl12-walk.test.ts
// @vitest-environment node
// 섬 1·2 새 판(isl12-e2) 작은 걷기: 섬 1·2 의 305 코스를 차례로 걸으며 @1 코스가 @2 에서 같은 주소 · 같은 활동으로 찾히는지,
// 개발 책장(fixtures/shelf-snapshot.json — today-book-server 와 같은 순서)에 판을 입혀도 섬 1 이야기 책이 빠지지 않고
// 판의 쪽 그림 · 새 물음이 아이 화면 값(TodayBook)까지 닿는지 본다. DB 에는 닿지 않는다.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { todayBookShelf, withDevOpenRows, type ShelfBook, type ShelfBundleRow } from '@/lib/play-content/today-book-shelf'
import { bundleRelease } from '@/lib/play-factory/release-marker'
import { editionElements, editionIdMap, editionIllustrations, readPlayEdition, type PlayEdition } from '@/lib/play-content/play-edition'
import { catalogCourse, validatePlayBundle, type PlayBundle } from '../bundles'

const root = resolve(process.cwd(), '../..')
const base = validatePlayBundle(JSON.parse(readFileSync(resolve(root, 'scripts/play/bundle/dev-channel/story-island-release.manifest.json'), 'utf8')))
const editionBlock = JSON.parse(readFileSync(resolve(root, 'scripts/play/edition/isl12-e2/edition.json'), 'utf8'))
const next = validatePlayBundle({ ...base, revision: '2', edition: editionBlock }) as PlayBundle
const edition = readPlayEdition({ edition: editionBlock }) as PlayEdition
const fixture = JSON.parse(readFileSync(resolve(process.cwd(), 'src/app/kids/_data/__tests__/fixtures/shelf-snapshot.json'), 'utf8')) as { bundles: ShelfBundleRow[]; books: ShelfBook[]; devOpen: string[]; devBundles: ShelfBundleRow[] }
const devOpen = new Set(fixture.devOpen)
const rows = withDevOpenRows(fixture.bundles, fixture.devBundles.filter(row => bundleRelease(row.elements) === 'dev'), devOpen)
const books = fixture.books.map(b => ({ ...b, illustrations: Array.isArray(b.illustrations) ? b.illustrations : [] }))

function shelfOf(e: PlayEdition | null) {
  const r = e ? rows.map(row => ({ ...row, elements: editionElements(row.book_id, row.elements as Record<string, unknown>, e) as ShelfBundleRow['elements'] })) : rows
  const b = books.map(book => ({ ...book, illustrations: editionIllustrations(book.id, book.illustrations, e).illustrations }))
  return todayBookShelf(r, b, { devOpen })
}

describe('섬 1·2 새 판 걷기 — isl12-e2', () => {
  const island12 = base.islands.slice(0, 2).flatMap(i => i.levels.flatMap(l => l.unitIds))
  const courseIds = base.units.filter(u => island12.includes(u.id)).flatMap(u => u.courseIds)

  it('walks the 305 island 1·2 courses in order: every completed course id · revision is found unchanged in the new edition', () => {
    expect(courseIds).toHaveLength(305)
    const catalog = { ...next, history: [base] }
    for (const id of courseIds) {
      const old = base.courses.find(c => c.id === id)!
      const found = catalogCourse(catalog, id, old.revision)
      expect(found, id).toBeDefined()
      expect(found).toEqual(old)
    }
    expect(editionIdMap(base, next).changed).toEqual([])
  })

  it('the dev shelf keeps every island 1 story book, wearing the edition pictures and new questions', () => {
    const before = shelfOf(null)
    const after = shelfOf(edition)
    expect(after.map(b => b.id)).toEqual(before.map(b => b.id))
    const artIds = Object.keys(edition.art.books)
    let pages = 0
    for (const id of artIds) {
      const a = after.find(b => b.id === id)
      const o = before.find(b => b.id === id)
      expect(a, id).toBeDefined()
      const wanted = new Set(edition.art.books[id].pages.map(p => p.src))
      const shown = a!.pages.filter(p => wanted.has(p.image)).length
      expect(shown, id).toBe(wanted.size)
      pages += shown
      expect(a!.pages.map(p => p.text)).toEqual(o!.pages.map(p => p.text))
      expect(a!.questions.length, id).toBeGreaterThanOrEqual(o!.questions.length)
    }
    expect(pages).toBe(177)
    const asked = Object.keys(edition.questions.books).filter(id => {
      const q = edition.questions.books[id].question
      const shownBook = after.find(b => b.id === id)
      return shownBook?.questions.some(x => x.layer?.index === 0 && x.layer.choices.join() === q.choices.join())
    })
    expect(asked.length).toBe(15)
  })
})
