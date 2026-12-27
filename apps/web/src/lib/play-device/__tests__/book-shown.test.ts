// apps/web/src/lib/play-device/__tests__/book-shown.test.ts
// @vitest-environment happy-dom
// 12차 — 책 자리에 내보인 날(기기 쿠키): 꼴 · 상한 · 아이별 · 서버 만남으로 바꾸기.
import { afterEach, describe, expect, it } from 'vitest'
import { addBookShown, BOOK_SHOWN_CAP, BOOK_SHOWN_COOKIE, bookShownMeetings, markBookShown, parseBookShown, serializeBookShown } from '../book-shown'

const A = '5146a57f-f1a9-4806-8ddc-8296e66c376c'
const B = '777b3f51-555e-4590-8bcf-2f905f2cca0e'
const book1 = '468710dc-f493-4220-a351-b51025cb6f57'
const book2 = 'c9942e57-e9ec-4d3a-a85d-9db802be40e4'
const day = (d: number) => new Date(Date.UTC(2026, 11, d, 3))

afterEach(() => { document.cookie = `${BOOK_SHOWN_COOKIE}=; path=/; max-age=0` })

describe('내보인 날 기록', () => {
  it('책마다 가장 최근 날 하나 · 아이별 · 돌고 돌아 같은 값', () => {
    let log = addBookShown([], A, book1, day(20))
    log = addBookShown(log, A, book2, day(21))
    log = addBookShown(log, A, book1, day(22))
    log = addBookShown(log, B, book2, day(22))
    expect(parseBookShown(serializeBookShown(log))).toEqual(log)
    expect(log[0]).toEqual({ childId: B, items: [{ book: book2.slice(0, 12), day: '2026-12-22' }] })
    expect(log[1].items).toEqual([{ book: book1.slice(0, 12), day: '2026-12-22' }, { book: book2.slice(0, 12), day: '2026-12-21' }])
  })
  it('KST 날짜로 적는다(UTC 15시 = 다음 날)', () => {
    expect(addBookShown([], A, book1, new Date('2026-12-22T15:30:00Z'))[0].items[0].day).toBe('2026-12-23')
  })
  it('상한: 아이 셋 · 아이마다 책 32 — 쿠키 4KB 안', () => {
    let log = parseBookShown('')
    const kids = ['0', '1', '2', '3'].map(n => `${n.repeat(8)}-0000-0000-0000-000000000000`)
    for (const kid of kids) for (let i = 0; i < 40; i++) log = addBookShown(log, kid, `${String(i).padStart(12, '0')}-x`, day(1 + (i % 28)))
    expect(log).toHaveLength(BOOK_SHOWN_CAP.children)
    expect(log.every(item => item.items.length === BOOK_SHOWN_CAP.books)).toBe(true)
    expect(encodeURIComponent(serializeBookShown(log)).length).toBeLessThan(3800)
  })
  it('꼴이 맞지 않는 칸은 버린다', () => {
    expect(parseBookShown('nope')).toEqual([])
    expect(parseBookShown(`${A}*abc.261222_bad_x.99_!zz*a.261222`)).toEqual([{ childId: A, items: [{ book: 'abc', day: '2026-12-22' }] }])
    expect(parseBookShown('%E0%A4%A')).toEqual([])
  })
  it('서버 만남: 앞 12자가 책장 책 하나에만 맞을 때 · 그날 한국 낮 12시 · shown', () => {
    const raw = encodeURIComponent(serializeBookShown(addBookShown(addBookShown([], A, book1, day(21)), B, book2, day(22))))
    expect(bookShownMeetings(raw, A, [book1, book2])).toEqual([{ bookId: book1, at: '2026-12-21T12:00:00+09:00', shown: true }])
    expect(bookShownMeetings(raw, A, [book1, `${book1.slice(0, 12)}-other`])).toEqual([])
    expect(bookShownMeetings(undefined, A, [book1])).toEqual([])
  })
  it('기기: markBookShown 이 쿠키에 적고, 아이가 없으면 적지 않는다', () => {
    markBookShown(null, book1, day(22))
    expect(document.cookie.split('; ').find(item => item.startsWith(`${BOOK_SHOWN_COOKIE}=`) && item.length > BOOK_SHOWN_COOKIE.length + 1)).toBeUndefined()
    markBookShown(A, book1, day(22))
    markBookShown(A, book2, day(23))
    const raw = document.cookie.split('; ').find(item => item.startsWith(`${BOOK_SHOWN_COOKIE}=`))!.slice(BOOK_SHOWN_COOKIE.length + 1)
    expect(bookShownMeetings(raw, A, [book1, book2]).map(item => item.bookId)).toEqual([book2, book1])
  })
})
