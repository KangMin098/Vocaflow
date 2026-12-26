// apps/web/src/components/kids/papercut/__tests__/book-page-covers.test.ts
// 27차 /dev/play-day: 섬 2 마침 화면의 책 표지가 비었다 — 섬 2 책 쪽 그림은 낱말 그림을 올리는 빈 무대(book-stage.webp)였다.
// 낱말 그림을 올리는 쪽(wordArt)은 그 쪽 낱말의 종이 그림을 표지 후보로 쓰고, 그림이 없으면 건너뛴다.
import { describe, expect, it } from 'vitest'
import { bookPageCovers, parseCell, spriteCell } from '../PaperComplete'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { WORD_ART } from '../game-art/word-art.generated'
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
