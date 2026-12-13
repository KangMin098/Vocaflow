// packages/library-pipeline/src/ingest/book-dash-illustrations.test.ts
// Book Dash 쪽 그림 — 본문 쪽(=문단)과 PDF 렌더 그림의 정합 · 라이선스 게이트가 그대로인지 · data: URL 보관.
// 실제 PDF(수 MB)는 커밋하지 않는다: 녹화한 쪽 텍스트(lets-go-looking) + 합성한 아주 작은 PDF 로 본다.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  bookDashRawBook,
  bookDashStoryPages,
  imageDataUrl,
  ingestFromBookDash,
  pdfPageTexts,
  renderPdfPages,
  type BookDashPost,
} from './book-dash'
import { archiveBookImages } from './archive-images'
import { tinyPdf, webpSize, type TinyPdfPage } from './__fixtures__/tiny-pdf'

const NOW = new Date('2026-12-13T00:00:00Z')
const bdFix = JSON.parse(readFileSync(join(__dirname, '__fixtures__', 'book-dash-lets-go-looking.json'), 'utf8')) as {
  post: BookDashPost
  pdf_pages: string[]
}
const imgFor = (pages: readonly number[]) => new Map(pages.map((p) => [p, `https://img.example/p${p}.webp`]))

describe('Book Dash 본문 쪽 고르기', () => {
  it('녹화한 책: 1~4쪽(표지·belongs to·빈 면·판권)과 17·18쪽(뒤 빈 면)을 빼고 5~16쪽', () => {
    const pages = bookDashStoryPages(bdFix.pdf_pages).map((p) => p.page)
    expect(pages).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
    // 이 책은 가운데 글 없는 장면이 없다 — 그림을 붙여도 같은 쪽
    expect(bookDashStoryPages(bdFix.pdf_pages, { imageOnlyPages: true }).map((p) => p.page)).toEqual(pages)
  })
  it('가운데 글 없는 장면 쪽은 그림이 있을 때만 남기고, 앞뒤 빈 면은 남기지 않는다', () => {
    const pdf = ['Cover', 'This book belongs to', '', 'one', '', 'two', '', 'ISBN 1']
    expect(bookDashStoryPages(pdf).map((p) => p.page)).toEqual([4, 6])
    expect(bookDashStoryPages(pdf, { imageOnlyPages: true })).toEqual([
      { page: 4, text: 'one' },
      { page: 5, text: '' },
      { page: 6, text: 'two' },
    ])
  })
})

describe('Book Dash 쪽 그림 정합(bookDashRawBook)', () => {
  it('그림이 없으면 이전과 같은 출력(illustrations 없음 · 12문단)', () => {
    const raw = bookDashRawBook(bdFix.post, bdFix.pdf_pages, NOW)
    expect('illustrations' in raw).toBe(false)
    expect(raw.raw_content.split('\n\n')).toHaveLength(12)
  })
  it('본문 쪽마다 그림 하나 — idx = 문단 인덱스, alt = 그 쪽 글, url = 그 PDF 쪽의 그림', () => {
    const raw = bookDashRawBook(bdFix.post, bdFix.pdf_pages, NOW, imgFor([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]))
    const paras = raw.raw_content.split('\n\n')
    expect(raw.illustrations).toHaveLength(paras.length)
    raw.illustrations!.forEach((ill, i) => {
      expect(ill.idx).toBe(i)
      expect(ill.url).toBe(`https://img.example/p${i + 5}.webp`)
      expect(ill.alt).toBe(paras[i])
    })
    expect(raw.illustrations![2]!.alt).toMatch(/slowly\./)
  })
  it('글 없는 장면 쪽은 문단 \' \' + alt 없는 그림으로 자리를 지킨다', () => {
    const pdf = [...bdFix.pdf_pages]
    pdf[9] = '' // 10쪽(Emma stopped)을 그림만 있는 쪽으로
    const raw = bookDashRawBook(bdFix.post, pdf, NOW, imgFor([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]))
    const paras = raw.raw_content.split('\n\n')
    expect(paras).toHaveLength(12)
    expect(paras[5]).toBe(' ')
    expect(raw.illustrations![5]).toEqual({ idx: 5, url: 'https://img.example/p10.webp' })
    // 그림이 없으면 그 쪽은 빠진다(이전 출력)
    expect(bookDashRawBook(bdFix.post, pdf, NOW).raw_content.split('\n\n')).toHaveLength(11)
  })
  it('본문 쪽의 그림이 하나라도 없으면 멈춘다(어긋난 그림책을 만들지 않는다)', () => {
    expect(() => bookDashRawBook(bdFix.post, bdFix.pdf_pages, NOW, imgFor([5, 6, 7]))).toThrow(/8쪽 그림 없음/)
  })
  it('라이선스 처리는 그대로 — NC·판권면 없음은 그림이 있어도 멈추고, 표기는 같다', () => {
    const nc = bdFix.pdf_pages.map((p) => p.replace(/Creative Commons Attribution 4\.0/, 'Creative Commons Attribution-NonCommercial 4.0'))
    const all = imgFor(Array.from({ length: 18 }, (_, i) => i + 1))
    expect(() => bookDashRawBook(bdFix.post, nc, NOW, all)).toThrow(/CC BY·CC0 만/)
    expect(() => bookDashRawBook(bdFix.post, bdFix.pdf_pages.filter((p) => !/Creative Commons/.test(p)), NOW, all)).toThrow(/판권면/)
    const withImg = bookDashRawBook(bdFix.post, bdFix.pdf_pages, NOW, all)
    const textOnly = bookDashRawBook(bdFix.post, bdFix.pdf_pages, NOW)
    expect(withImg.license).toBe('CC BY 4.0')
    expect(withImg.attribution).toBe(textOnly.attribution)
    expect(withImg.raw_content).toBe(textOnly.raw_content)
  })
})

// 합성 PDF — 쪽마다 크기가 달라 렌더 그림의 가로세로로 어느 쪽인지 안다
// pdfjs 는 쪽 밖으로 나간 글자를 버린다 — 판권 쪽은 넓게(400pt)
const LEGAL = ['Every child should own a hundred books.', 'Written by Ann Lee', 'Illustrated by Bo Kim', 'This work is licensed under a', 'Creative Commons Attribution 4.0 Licence']
const PAGES: TinyPdfPage[] = [
  { width: 100, height: 100, lines: ['Ann Lee Bo Kim'] }, // 1 표지
  { width: 100, height: 100, lines: ['This book belongs to'] }, // 2
  { width: 200, height: 100 }, // 3 앞 빈 면
  { width: 400, height: 100, lines: LEGAL }, // 4 판권
  { width: 200, height: 100, fill: [1, 0, 0], lines: ['Tom sees a red ball.'] }, // 5 → 2:1
  { width: 100, height: 100, fill: [0, 0, 1] }, // 6 글 없는 장면 → 1:1
  { width: 300, height: 100, fill: [0, 1, 0], lines: ['Tom kicks the ball.'] }, // 7 → 3:1
  { width: 200, height: 100 }, // 8 뒤 빈 면
  { width: 200, height: 100, lines: ['ISBN 978-0-00-000000-0'] }, // 9 뒤표지
]
const POST: BookDashPost = { slug: 'tiny-ball', link: 'https://bookdash.org/books/tiny-ball/', title: { rendered: 'Tiny Ball' } }
const render60 = (pdf: Uint8Array, pages: readonly number[]) => renderPdfPages(pdf, pages, { maxEdge: 60 })

describe('Book Dash PDF → 쪽 그림(합성 PDF · 실제 pdfjs 렌더)', () => {
  it('본문 쪽만 렌더해 WebP data: URL 로 — 쪽 순서·크기가 문단과 맞는다', async () => {
    const getPdf = vi.fn(async () => tinyPdf(PAGES))
    const renderPages = vi.fn(render60)
    const raw = await ingestFromBookDash('tiny-ball', { getPost: async () => POST, getPdf, renderPages, now: () => NOW })
    expect(getPdf).toHaveBeenCalledTimes(1) // PDF 한 번만 받는다(그림용 추가 요청 없음)
    expect(renderPages.mock.calls[0]![1]).toEqual([5, 6, 7])
    expect(raw.raw_content.split('\n\n')).toEqual(['Tom sees a red ball.', ' ', 'Tom kicks the ball.'])
    expect(raw.license).toBe('CC BY 4.0')
    expect(raw.author).toBe('Ann Lee')
    const ills = raw.illustrations!
    expect(ills.map((i) => [i.idx, i.alt])).toEqual([
      [0, 'Tom sees a red ball.'],
      [1, undefined],
      [2, 'Tom kicks the ball.'],
    ])
    const sizes = ills.map((i) => {
      expect(i.url.startsWith('data:image/webp;base64,')).toBe(true)
      return webpSize(new Uint8Array(Buffer.from(i.url.split(',')[1]!, 'base64')))
    })
    expect(sizes).toEqual([
      { width: 60, height: 30 },
      { width: 60, height: 60 },
      { width: 60, height: 20 },
    ])
  }, 30_000)
  it('텍스트 층은 그대로 읽힌다(pdfPageTexts)', async () => {
    const texts = await pdfPageTexts(tinyPdf(PAGES))
    expect(texts).toHaveLength(9)
    expect(texts[3]!.replace(/\s+/g, ' ')).toMatch(/Creative Commons Attribution 4\.0 Licence/)
    expect(texts[4]).toMatch(/Tom sees a red ball\./)
    expect(texts[5]!.trim()).toBe('')
  })
  it('NC 판권면이면 렌더하기 전에 멈춘다', async () => {
    const nc = PAGES.map((p, i) => (i === 3 ? { ...p, lines: LEGAL.map((l) => l.replace('Attribution 4.0', 'Attribution-NonCommercial 4.0')) } : p))
    const renderPages = vi.fn(render60)
    await expect(
      ingestFromBookDash('tiny-ball', { getPost: async () => POST, getPdf: async () => tinyPdf(nc), renderPages, now: () => NOW }),
    ).rejects.toThrow(/CC BY·CC0 만/)
    expect(renderPages).not.toHaveBeenCalled()
  })
  it('렌더한 그림 수가 본문 쪽 수와 다르면 멈춘다 · illustrations:false 면 텍스트만', async () => {
    await expect(
      ingestFromBookDash('tiny-ball', { getPost: async () => POST, getPdf: async () => tinyPdf(PAGES), renderPages: async () => [], now: () => NOW }),
    ).rejects.toThrow(/쪽 그림 0장/)
    const renderPages = vi.fn(render60)
    const raw = await ingestFromBookDash('tiny-ball', {
      getPost: async () => POST,
      getPdf: async () => tinyPdf(PAGES),
      renderPages,
      illustrations: false,
      now: () => NOW,
    })
    expect(raw.illustrations).toBeUndefined()
    expect(raw.raw_content.split('\n\n')).toEqual(['Tom sees a red ball.', 'Tom kicks the ball.'])
    expect(renderPages).not.toHaveBeenCalled()
  })
})

describe('data: URL 삽화 보관(archiveBookImages)', () => {
  it('기본 내려받기로 data: URL 바이트를 올리고, data: 문자열은 source_url 로 남기지 않는다', async () => {
    const [webp] = await renderPdfPages(tinyPdf(PAGES), [5], { maxEdge: 40 })
    const sha = createHash('sha256').update(webp!).digest('hex')
    const upload = vi.fn(async (key: string) => `https://cdn.example/${key}`)
    const out = await archiveBookImages(
      { source: 'book_dash', source_id: 'tiny-ball', illustrations: [{ idx: 0, url: imageDataUrl(webp!), alt: 'Tom sees a red ball.' }] },
      { upload },
    )
    expect(upload).toHaveBeenCalledWith(`book_dash/tiny-ball/${sha}.webp`, webp, 'image/webp')
    expect(out.illustrations).toEqual([{ idx: 0, alt: 'Tom sees a red ball.', url: `https://cdn.example/book_dash/tiny-ball/${sha}.webp`, sha256: sha }])
  })
  it('data: URL 이 이미지가 아니면 오류 문구에 본문을 통째로 싣지 않는다', async () => {
    const bad = `data:image/webp;base64,${Buffer.from('x'.repeat(3000)).toString('base64')}`
    const err = await archiveBookImages({ source: 'book_dash', source_id: 't', illustrations: [{ idx: 0, url: bad }] }, { upload: async (k) => k }).catch(
      (e: Error) => e,
    )
    expect((err as Error).message).toMatch(/이미지 형식 아님/)
    expect((err as Error).message.length).toBeLessThan(120)
  })
})
