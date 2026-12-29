// apps/web/src/components/kids/papercut/__tests__/book-page-covers.test.ts
// 27차 /dev/play-day: 섬 2 마침 화면의 책 표지가 비었다 — 섬 2 책 쪽 그림은 낱말 그림을 올리는 빈 무대(book-stage.webp)였다.
// 낱말 그림을 올리는 쪽(wordArt)은 그 쪽 낱말의 종이 그림을 표지 후보로 쓰고, 그림이 없으면 건너뛴다.
import { describe, expect, it } from 'vitest'
import { bookPageCovers, homeBookCover, parseCell, spriteCell } from '../PaperComplete'
import { buildStoryIsland } from '@/lib/play-content/story-island.draft'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { WORD_ART } from '../game-art/word-art.generated'
import { bookSceneCovers } from '../PaperComplete'

// 게시판 §84 표지 규칙: 첫 장면 쪽이 낱말 그림(첫 쪽이 낱말 무대여도)보다 먼저
describe('bookSceneCovers', () => {
  const pages = [
    { image: '/stage.webp', wordArt: true, words: [{ word: 'cat' }] },
    { image: '/scene-2.webp', line: { text: 'A cat naps.' } },
    { image: '/scene-3.webp', line: { text: 'The cat runs.' } },
  ]
  it('takes only scene pages, in order', () => {
    expect(bookSceneCovers(pages, s => s)).toEqual(['/scene-2.webp', '/scene-3.webp'])
  })
  it('home cover is the first scene page, not the word picture of page 1', () => {
    const cover = homeBookCover([...bookSceneCovers(pages, s => s), ...bookPageCovers(pages, s => s, { cat: '/word-cat.webp' })])
    expect(cover).toBe('/scene-2.webp')
  })
  it('no scene page → falls back to word pictures as before', () => {
    expect(homeBookCover([...bookSceneCovers(pages.slice(0, 1), s => s), ...bookPageCovers(pages.slice(0, 1), s => s, { cat: '/word-cat.webp' })])).toBe('/word-cat.webp')
  })
})
import reviewed from '@/lib/play-content/reviewed-story-art.generated.json'

const flat = (src: string) => `flat:${src}`
const table = { cat: '/w/cat.webp', hat: '/w/hat.webp' }

describe('bookPageCovers', () => {
  it('uses accepted story pages on home and completion covers only for unchanged text', () => {
    const [id, pages] = Object.entries(reviewed)[0]
    const image = `/own-stories/${id}/immutable.webp`
    expect(bookPageCovers([{ image, line: { text: pages[0].text } }], flat)).toEqual([flat(pages[0].src)])
    expect(bookPageCovers([{ image, line: { text: 'Changed.' } }], flat)).toEqual([flat(image)])
  })
  it('그림 쪽은 그 그림 · 무대 쪽은 낱말 그림 · 없는 낱말은 건너뛴다', () => {
    expect(bookPageCovers([
      { image: '/stage.webp', wordArt: true, words: [{ word: 'Cat' }, { word: 'zzz' }] },
      { image: '/p2.webp' },
      { image: '/stage.webp', wordArt: true, words: [{ word: 'hat' }] },
    ], flat, table)).toEqual(['/w/cat.webp', 'flat:/p2.webp', '/w/hat.webp'])
  })
  it('종이 그림이 없으면 그 낱말의 그림판 한 칸 · 칸 주소를 되읽는다', () => {
    const picture = { src: '/w/sheet.webp', x: 2, y: 1, columns: 4, rows: 4 }
    expect(bookPageCovers([{ image: '/stage.webp', wordArt: true, words: [{ word: 'sand', picture }] }], flat, table)).toEqual(['flat:/w/sheet.webp#cell=2,1,4,4'])
    expect(parseCell(spriteCell(picture))).toEqual({ url: '/w/sheet.webp', x: 2, y: 1, columns: 4, rows: 4 })
    expect(parseCell('/a.webp')).toBeNull()
    expect(parseCell('/a.webp#cell=4,0,4,4')).toBeNull()
  })
  it('무대 쪽만 있고 낱말 그림이 없으면 후보가 없다(덮인 책 그림)', () => {
    expect(bookPageCovers([{ image: '/stage.webp', wordArt: true, words: [{ word: 'zzz' }] }], flat, table)).toEqual([])
  })
  it('섬 2 책은 빈 무대를 표지로 쓰지 않는다', () => {
    const books = buildLetterIsland().courses.flatMap(c => c.activities.filter(a => a.kind === 'book'))
    expect(books.length).toBeGreaterThan(0)
    const covers = books.map(b => bookPageCovers((b as { pages: Parameters<typeof bookPageCovers>[0] }).pages, flat, WORD_ART))
    expect(covers.every(list => list.every(src => !src.includes('book-stage')))).toBe(true)
    // 실제로 낱말 그림 표지가 서는 책의 비율(빈 목록이면 덮인 책 그림)
    expect(covers.every(list => list.length > 0)).toBe(true)
  })
})

// 게시판 §82: 섬 6 첫 유닛 1일의 홈 책이 백지였다 — 섬 6 낱말 그림은 모두 4×4 그림판 칸이라 「통째 그림만」 고르던 홈이 표지를 못 골랐다.
describe('homeBookCover', () => {
  const cell = spriteCell({ src: '/s.webp', x: 1, y: 2, columns: 4, rows: 4 } as never)
  it('prefers a whole picture, else a sprite cell, else null', () => {
    expect(homeBookCover([cell, '/whole.webp'])).toBe('/whole.webp')
    expect(homeBookCover([cell])).toBe(cell)
    expect(homeBookCover([])).toBeNull()
  })
  it('gives island 6 unit 1 day 1 a cover', () => {
    const day1 = buildStoryIsland().courses.find(c => c.unitId === 'i6-l26-u1' && c.dayInUnit === 1)!
    const book = day1.activities.find(a => a.kind === 'book')
    expect(book).toBeTruthy()
    const cover = homeBookCover(bookPageCovers((book as Extract<typeof book, { kind: 'book' }>)!.pages, s => s))
    expect(cover).toBeTruthy()
    expect(parseCell(cover!)).not.toBeNull()
  })
})
