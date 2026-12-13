// packages/library-pipeline/src/ingest/book-dash-text-layer.test.ts
// Book Dash 쪽 텍스트 층 — 그림 속 글(효과음·손글씨·숫자) 거르기 · 펼침면 읽는 순서 · 쪼개진 글자 잇기 · 영어 책 판정.
// 픽스처는 실제 e-book PDF(2026-12-13 AI QA 지적 책)의 pdfjs getTextContent 항목에서 고른 쪽만 뽑았다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  bookDashPageTexts,
  bookDashRawBook,
  bookDashStoryPages,
  englishWordShare,
  isMostlyEnglish,
  layoutPdfText,
  type BookDashPost,
  type PdfTextItem,
  type PdfTextPage,
} from './book-dash'

const fix = JSON.parse(readFileSync(join(__dirname, '__fixtures__', 'book-dash-text-layers.json'), 'utf8')) as {
  books: Record<string, { pdf_pages: number[]; pages: PdfTextPage[] }>
  hello_baby_page_texts: string[]
}
/** 책 → PDF 쪽 번호 → 거른 글 */
function textOf(slug: string, pdfPage: number): string {
  const b = fix.books[slug]!
  return bookDashPageTexts(b.pages)[b.pdf_pages.indexOf(pdfPage)]!.replace(/\s+/g, ' ').trim()
}

describe('Book Dash 본문 글 고르기(실제 PDF 항목)', () => {
  it('펼침면은 왼쪽 면 → 오른쪽 면(Can We Eat a Rainbow? 5쪽 · That’s Not Thabi 6·7쪽)', () => {
    expect(textOf('can-we-eat-a-rainbow', 5)).toBe(
      'This is Pabi. This is her dog Boo. Boo has a very clever nose. They are going to find a rainbow with Boo’s nose. Let’s go!',
    )
    expect(textOf('thats-not-thabi-thats-a-hippopotamus', 6)).toBe('“Where’s Thabi?” Lucy asked Ma. “Thabi’s in the kitchen eating breakfast.”')
    expect(textOf('thats-not-thabi-thats-a-hippopotamus', 7)).toBe('“That’s not Thabi!” “That’s a hippopotamus!”')
  })
  it('본문 줄에 붙은 강조 낱말은 크기·글꼴이 달라도 남긴다(rainbow 32pt · M U SI C!)', () => {
    expect(textOf('can-we-eat-a-rainbow', 15)).toBe(
      'Yes! Look! ‘We are cooking a big, juicy, sweet, crispy, beautiful rainbow,’ says Pabi. ‘Can we eat our rainbow, Boo?’',
    )
    expect(textOf('tikky-boom-tish', 5)).toBe('This book is full of MUSIC!')
  })
  it('큰 효과음·회전 글은 버린다(Shhhhh! DOOF · ZZZ · TEET TOOOT · Tikky 「Bo o m!」)', () => {
    expect(textOf('shhhhh', 5)).toBe('Baby is sleeping.')
    expect(textOf('shhhhh', 6)).toBe('Shh, Sister! Baby is sleeping!')
    expect(textOf('shhhhh', 10)).toBe('Shhhh, radio! Baby is sleeping!')
    expect(textOf('shhhhh', 16)).toBe('Baby is noisy!')
    expect(textOf('tikky-boom-tish', 6)).toBe('When you see a drum, like THIS, say “Boom!” out loud')
  })
  it('그림 속 숫자·손글씨는 버린다(Tlotlego 「1 2 3 4 5」 · 「best dad」)', () => {
    expect(textOf('tlotlegos-tea-party', 6)).toBe('Tlotlego counts the teacups as he takes them from the kitchen. “One, two, three, four, and one for Koko!”')
    expect(textOf('tlotlegos-tea-party', 7)).not.toMatch(/best|dad|\b[1-5]\b/)
  })
  it('본문이 말풍선보다 먼저 · 한 말풍선 안 다른 글꼴 줄도 잇는다(Zanele Situ 6쪽)', () => {
    const t = textOf('zanele-situ-my-story', 6)
    expect(t.startsWith('My father was a builder')).toBe(true)
    expect(t).toMatch(/We must do some special tests to find out\./)
  })
  it('글자 단위로 흩어진 「This book belongs to」 쪽은 앞장으로 뺀다(How Do You Eat? 2쪽)', () => {
    const b = fix.books['how-do-you-eat']!
    const story = bookDashStoryPages(bookDashPageTexts(b.pages), { imageOnlyPages: true }).map((p) => b.pdf_pages[p.page - 1])
    expect(story).toEqual([5, 6])
    expect(textOf('how-do-you-eat', 5)).toBe('Miri likes to crunch her toast.')
  })
})

describe('layoutPdfText', () => {
  const it0 = (o: Partial<PdfTextItem>): PdfTextItem => ({ str: '', font: 'f', size: 20, x: 0, y: 100, width: 10, angle: 0, ...o })
  it('같은 줄의 붙은 조각은 잇고 간격이 있으면 띄우며, hasEOL 뒤는 띈다', () => {
    const items = [
      it0({ str: 'S', x: 0, width: 10 }),
      it0({ str: 'IC', x: 10.5, width: 15 }),
      it0({ str: 'now', x: 40, width: 30 }),
      it0({ str: 'end', x: 70, width: 20, eol: true }),
      it0({ str: 'x', x: 90, width: 5 }),
      it0({ str: 'below', x: 0, y: 70, width: 40 }),
    ]
    expect(layoutPdfText(items, 500, 500)).toBe('SIC nowend x\nbelow')
  })
  it('펼침면이 아니면(정사각 쪽) 위→아래만 본다', () => {
    const items = [it0({ str: 'right-low', x: 300, y: 50 }), it0({ str: 'left-high', x: 10, y: 400 })]
    expect(layoutPdfText(items, 500, 500)).toBe('left-high\nright-low')
    expect(layoutPdfText(items, 1100, 500)).toBe('left-high\nright-low')
    expect(layoutPdfText([it0({ str: 'R', x: 600, y: 400 }), it0({ str: 'L', x: 10, y: 50 })], 1100, 500)).toBe('L\nR')
  })
})

describe('영어 본문 판정', () => {
  it('Hello, baby!(다국어 인사말 책)는 영어 책이 아니다 — 입고 거부', () => {
    const texts = fix.hello_baby_page_texts
    const story = bookDashStoryPages(texts).map((p) => p.text)
    expect(isMostlyEnglish(story)).toBe(false)
    const post: BookDashPost = { slug: 'hello-baby', link: 'https://bookdash.org/books/hello-baby/', title: { rendered: 'Hello, baby!' } }
    expect(() => bookDashRawBook(post, texts, new Date('2026-12-13T00:00:00Z'))).toThrow(/영어 본문 아님/)
  })
  it('짧은 영어 문장 책·효과음 쪽이 많은 책은 영어로 남는다', () => {
    expect(isMostlyEnglish(['Baby is sleeping.', 'Shh, Sister! Baby is sleeping!', 'Baby is noisy!'])).toBe(true)
    expect(isMostlyEnglish(['When you see a drum, like THIS, say “Boom!” out loud', 'Boom!', 'Tikky Boom Tikky Boom!', 'When you see a rattle, like THIS, say “Tikky!”'])).toBe(true)
    expect(englishWordShare('Ukuphi umntwana? Luphi usana?')).toBe(0)
  })
})
