// packages/library-pipeline/src/ingest/book-dash.ts
// LCP — Book Dash ingester (남아공 아동 그림책 · 소스 정책상 전권 CC BY 4.0 — 그래도 책마다 판권면을 읽는다).
//
// 경로(2026-12-04 실측):
//   1. WP REST GET bookdash.org/wp-json/wp/v2/books?slug=<slug>&_embed=wp:featuredmedia → 제목·링크·표지.
//   2. 원본 파일 목록 /book-source-files/?book=<slug>&folder=/e-book → 언어 폴더(en_*) → `?download=…pdf` 링크.
//      그 링크는 302 로 CloudFront 를 가리키고, CloudFront 는 Referer(bookdash.org) 없으면 403 이다.
//   3. 책 본문은 이미지 위 글자라 웹 페이지에 없다 — e-book PDF 의 텍스트 층을 쪽마다 읽는다(pdfjs-dist).
//   판권면(「This work is licensed under a Creative Commons Attribution 4.0 Licence」 + Written/Illustrated by …)
//   에서 라이선스·크레디트를 읽고, 표지·「This book belongs to」·Book Dash 소개 쪽은 본문에서 뺀다.
//   4. 쪽 그림(2026-12-13): 이미 받은 같은 PDF 의 본문 쪽만 렌더해(pdfjs + @napi-rs/canvas) WebP data: URL 로 낸다 —
//      요청이 늘지 않는다. 원천의 images/ 폴더(쪽 JPG)는 쓰지 않는다: robots.txt 가 /book-source-files/ 를 막고,
//      책마다 번호 규칙(cover+page1..N 이 PDF 1쪽에 맞는지 2쪽에 맞는지)이 다르며, 원본 해상도(4724px·4MB)가 크다.
//      data: URL 은 archiveBookImages 가 내용 주소로 저장소에 올려 바꾼다 — 보관 없이 DB 에 넣으면 안 된다
//      (apps/web picture-book-assets 의 ARCHIVED_IMAGE_SOURCES 에 book_dash 필수).

import type { BookIllustration, RawBook } from '../types'
import { assertPictureBookLicense, fetchBytes, mentionsRestrictedTerms, tidyText } from './_picture-book'

const SITE = 'https://bookdash.org'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

export interface BookDashPost {
  slug: string
  link: string
  title: { rendered: string }
  excerpt?: { rendered: string } | null
  _embedded?: { 'wp:featuredmedia'?: Array<{ source_url?: string }> } | null
}

export interface BookDashDeps {
  getPost?: (slug: string) => Promise<BookDashPost | null>
  /** e-book PDF 의 쪽별 텍스트 — 주면 텍스트만 쓴다(쪽 그림 없음 · 녹화 자료 시험용 옛 경로). */
  getPdfPages?: (slug: string) => Promise<string[]>
  /** e-book PDF 바이트(기본: 원본 파일 목록 → CloudFront). */
  getPdf?: (slug: string) => Promise<Uint8Array>
  /** PDF 의 쪽(1부터)들 → 이미지 바이트(같은 순서) — 기본 renderPdfPages(WebP). */
  renderPages?: (pdf: Uint8Array, pageNumbers: readonly number[]) => Promise<Uint8Array[]>
  /** false 면 쪽 그림을 만들지 않는다(텍스트만 · 쪽 그림 이전과 같은 출력). 기본 true. */
  illustrations?: boolean
  now?: () => Date
}

const NON_STORY = /This book belongs to|Every child should own a hundred books|Creative Commons|licen[cs]ed under|ISBN|bookdash\.org/i
const CREDIT_ROLES = ['Written', 'Illustrated', 'Designed', 'Edited', 'Translated'] as const

/** 판권면 글 → 라이선스 표기. CC BY 계열/CC0 문장을 읽고, 못 읽으면 null(호출부가 멈춘다). */
export function bookDashLicense(text: string): string | null {
  const t = text.replace(/\s+/g, ' ')
  if (mentionsRestrictedTerms(t)) {
    const m = t.match(/Creative Commons ([A-Za-z-]+(?:[- ][A-Za-z]+)*) (\d\.\d)/)
    return m ? `CC ${m[1]} ${m[2]}` : 'restricted'
  }
  if (/CC0|Public Domain Dedication|publicdomain\/zero/i.test(t)) return 'CC0'
  const m = t.match(/Creative Commons Attribution (\d\.\d) Licen[cs]e|creativecommons\.org\/licenses\/by\/(\d\.\d)/i)
  const v = m?.[1] ?? m?.[2]
  if (v) return `CC BY ${v}`
  return null
}

function credit(text: string, role: string): string | null {
  const re = new RegExp(`${role} by (.+?)(?=\\s+(?:${CREDIT_ROLES.join('|')}) by\\b|\\s+with the help\\b|\\s+ISBN\\b|\\s+Typeset\\b|\\s+This work\\b|$)`, 'i')
  return text.match(re)?.[1]?.trim() ?? null
}

export interface BookDashStoryPage {
  /** PDF 쪽 번호(1부터) */
  page: number
  /** 쪽 글(정리됨) — 그림만 있는 쪽은 '' */
  text: string
}

/**
 * 본문 쪽 고르기. 1쪽(표지)·「belongs to」·Book Dash 소개·판권·뒤표지(ISBN) 쪽은 뺀다.
 * imageOnlyPages=true 면 첫 글 쪽과 마지막 글 쪽 사이의 글 없는 쪽(그림만 있는 장면)도 남긴다 —
 * 앞뒤의 빈 면지·뒤표지 그림은 남기지 않는다. false 면 글 있는 쪽만(쪽 그림 이전 출력과 같다).
 */
export function bookDashStoryPages(pdfPages: readonly string[], opts: { imageOnlyPages?: boolean } = {}): BookDashStoryPage[] {
  // 1쪽 = 표지(크레디트 이름만) — 본문 아님
  const candidates = pdfPages
    .map((p, i) => ({ page: i + 1, text: tidyText(p) }))
    .slice(1)
    .filter((p) => !NON_STORY.test(p.text))
  const withText = candidates.filter((p) => p.text)
  if (!opts.imageOnlyPages || withText.length === 0) return withText
  const first = withText[0]!.page
  const last = withText[withText.length - 1]!.page
  return candidates.filter((p) => p.page >= first && p.page <= last)
}

/**
 * WP 글 + PDF 쪽 텍스트 → RawBook. 순수 함수(고정 자료로 시험).
 * @param pageImages PDF 쪽 번호(1부터) → 쪽 그림 URL. 주면 본문 쪽마다 그림이 있어야 한다(없으면 throw —
 *   쪽과 그림이 어긋난 그림책을 만들지 않는다). 그림이 있으면 글 없는 장면 쪽도 문단(' ')으로 남겨 idx 를 맞춘다
 *   (StoryWeaver 와 같은 계약: illustrations[].idx = 문단 인덱스, alt = 쪽 글).
 */
export function bookDashRawBook(
  post: BookDashPost,
  pdfPages: readonly string[],
  fetchedAt: Date,
  pageImages?: ReadonlyMap<number, string>,
): RawBook {
  const id = post.slug
  const pages = pdfPages.map((p) => tidyText(p))
  const legal = pages.find((p) => /Creative Commons|licen[cs]ed under|CC0/i.test(p))
  if (!legal) throw new Error(`book_dash: 판권면(라이선스 문장) 없음 — 적재하지 않는다: ${id}`)
  const license = assertPictureBookLicense('book_dash', id, bookDashLicense(legal))
  const story = bookDashStoryPages(pdfPages, { imageOnlyPages: pageImages != null })
  if (!story.some((p) => p.text)) throw new Error(`book_dash: 본문 쪽 없음 — ${id}`)
  const paragraphs = story.map((p) => p.text || ' ')
  const illustrations: BookIllustration[] = []
  if (pageImages) {
    story.forEach((p, idx) => {
      const url = pageImages.get(p.page)
      if (!url) throw new Error(`book_dash: ${p.page}쪽 그림 없음 — 쪽과 그림을 맞출 수 없다: ${id}`)
      illustrations.push({ idx, url, ...(p.text ? { alt: p.text } : {}) })
    })
  }

  const title = tidyText(post.title.rendered.replace(/<[^>]+>/g, ' ').replace(/&#8217;/g, '’').replace(/&amp;/g, '&'))
  const credits = CREDIT_ROLES.map((r) => {
    const who = credit(legal, r)
    return who ? `${r} by ${who}` : null
  }).filter(Boolean)
  const author = credit(legal, 'Written') ?? undefined
  const attribution = [`“${title}”`, ...credits, `Book Dash (${post.link}) — ${license}`].join('. ')
  const cover = post._embedded?.['wp:featuredmedia']?.[0]?.source_url
  const description = post.excerpt?.rendered ? tidyText(post.excerpt.rendered.replace(/<[^>]+>/g, ' ')) : ''
  return {
    source: 'book_dash',
    source_id: id,
    source_url: post.link,
    title,
    ...(author ? { author } : {}),
    language: 'en',
    license,
    raw_content: paragraphs.join('\n\n'),
    fetched_at: fetchedAt,
    attribution,
    ...(illustrations.length > 0 ? { illustrations } : {}),
    ...(cover ? { cover_image_url: cover } : {}),
    ...(description ? { description } : {}),
  }
}

async function getText(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`book_dash HTTP ${res.status} — ${url}`)
  return res.text()
}

async function defaultGetPost(slug: string): Promise<BookDashPost | null> {
  const res = await fetch(`${SITE}/wp-json/wp/v2/books?slug=${encodeURIComponent(slug)}&_embed=wp:featuredmedia`, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`book_dash HTTP ${res.status} — books?slug=${slug}`)
  const arr = (await res.json()) as BookDashPost[]
  return arr[0] ?? null
}

/** 원본 파일 목록에서 영어 e-book PDF 다운로드 링크(상대 `?download=…`)를 찾는다. */
export function pickBookDashLink(html: string, kind: 'folder' | 'pdf'): string | null {
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!.replace(/&amp;/g, '&'))
  if (kind === 'folder') return hrefs.find((h) => /[?&]folder=\/e-?book\/en[_-][^/&]*$/i.test(h)) ?? null
  return hrefs.find((h) => /[?&]download=[^&]*_en\.pdf/i.test(h)) ?? hrefs.find((h) => /[?&]download=[^&]*\.pdf/i.test(h)) ?? null
}

/** 원본 파일 목록 → 302 → CloudFront(Referer 필요) → PDF 쪽별 텍스트. */
export async function fetchBookDashPdfPages(slug: string): Promise<string[]> {
  return pdfPageTexts(await fetchBookDashPdf(slug))
}

/** 원본 파일 목록 → 302 → CloudFront(Referer 필요) → e-book PDF 바이트. */
export async function fetchBookDashPdf(slug: string): Promise<Uint8Array> {
  const base = `${SITE}/book-source-files/`
  // 책마다 e-book 폴더 이름이 다르다(`/e-book` · `/ebook`) — 둘 다 본다.
  let folder: string | null = null
  for (const name of ['/e-book', '/ebook']) {
    const res = await fetch(`${base}?book=${encodeURIComponent(slug)}&folder=${name}`, { headers: { 'User-Agent': UA } })
    if (res.status === 404) continue
    if (!res.ok) throw new Error(`book_dash HTTP ${res.status} — ${slug}${name}`)
    folder = pickBookDashLink(await res.text(), 'folder')
    if (folder) break
  }
  if (!folder) throw new Error(`book_dash: 영어 e-book 폴더 없음 — ${slug}`)
  const listing = await getText(new URL(folder, base).toString())
  const dl = pickBookDashLink(listing, 'pdf')
  if (!dl) throw new Error(`book_dash: e-book PDF 링크 없음 — ${slug}`)
  const hop = await fetch(new URL(dl, base).toString(), { headers: { 'User-Agent': UA }, redirect: 'manual' })
  const location = hop.headers.get('location')
  if (!location) throw new Error(`book_dash: PDF 다운로드 리디렉트 없음(HTTP ${hop.status}) — ${slug}`)
  // CloudFront 는 Referer 없이 403. 따옴표는 그대로 두면 403 이라 인코딩한다.
  return fetchBytes(location.replace(/"/g, '%22'), { 'User-Agent': UA, Referer: `${base}?book=${slug}` })
}

/** PDF 바이트 → 쪽별 텍스트(pdfjs-dist legacy 빌드 — node 에서 워커 없이). */
export async function pdfPageTexts(data: Uint8Array): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  // pdfjs 는 넘긴 버퍼를 넘겨받아(transfer) 비울 수 있다 — 같은 바이트로 다시 렌더하므로 사본을 넘긴다.
  const task = pdfjs.getDocument({ data: data.slice(), verbosity: 0 })
  const doc = await task.promise
  const out: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    out.push(
      content.items
        .map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : ''))
        .join(''),
    )
  }
  await task.destroy()
  return out
}

/** 쪽 그림 기본 크기 — 긴 변 픽셀. 펼침면(2:1)은 1600×800, 한 면(1:1)은 1600×1600. */
export const BOOK_DASH_PAGE_MAX_EDGE = 1600

interface NodeCanvasLike {
  encode(format: 'webp' | 'jpeg' | 'png', quality?: number): Promise<Uint8Array>
}
interface CanvasEntryLike {
  canvas: NodeCanvasLike
  context: unknown
}
interface CanvasFactoryLike {
  create(width: number, height: number): CanvasEntryLike
  destroy(entry: CanvasEntryLike): void
}

/**
 * PDF 의 쪽(1부터)들 → WebP 바이트(같은 순서). node 의 pdfjs 는 @napi-rs/canvas(pdfjs-dist 선택 의존성)로 그린다 —
 * 그릴 수 없으면 throw(조용히 그림 없는 책을 만들지 않는다). 고해상 원화 복호화로 쪽당 수 초가 걸린다.
 */
export async function renderPdfPages(
  data: Uint8Array,
  pageNumbers: readonly number[],
  opts: { maxEdge?: number; quality?: number } = {},
): Promise<Uint8Array[]> {
  const maxEdge = opts.maxEdge ?? BOOK_DASH_PAGE_MAX_EDGE
  const quality = opts.quality ?? 80
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = pdfjs.getDocument({ data: data.slice(), verbosity: 0 })
  try {
    const doc = await task.promise
    const factory = (doc as unknown as { canvasFactory?: CanvasFactoryLike }).canvasFactory
    if (!factory) throw new Error('book_dash: pdfjs canvasFactory 없음 — 쪽 그림을 그릴 수 없다')
    const out: Uint8Array[] = []
    for (const n of pageNumbers) {
      if (!Number.isInteger(n) || n < 1 || n > doc.numPages) throw new Error(`book_dash: 없는 쪽 ${n}(전체 ${doc.numPages}쪽)`)
      const page = await doc.getPage(n)
      const base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: maxEdge / Math.max(base.width, base.height) })
      const entry = factory.create(Math.round(viewport.width), Math.round(viewport.height))
      try {
        await page.render({ canvas: entry.canvas, canvasContext: entry.context, viewport } as unknown as Parameters<typeof page.render>[0]).promise
        out.push(new Uint8Array(await entry.canvas.encode('webp', quality)))
      } finally {
        factory.destroy(entry)
        page.cleanup()
      }
    }
    return out
  } finally {
    await task.destroy()
  }
}

/** 이미지 바이트 → data: URL(보관 단계가 내려받아 저장소 주소로 바꾼다). */
export function imageDataUrl(bytes: Uint8Array, type = 'image/webp'): string {
  return `data:${type};base64,${Buffer.from(bytes).toString('base64')}`
}

/** Book Dash 그림책 1권. @param sourceId WP slug(예: 'lets-go-looking') */
export async function ingestFromBookDash(sourceId: string, deps: BookDashDeps = {}): Promise<RawBook> {
  const slug = sourceId.trim().replace(/^book_dash:/, '')
  if (!slug) throw new Error('book_dash: empty source_id')
  const post = await (deps.getPost ?? defaultGetPost)(slug)
  if (!post) throw new Error(`book_dash: 책 없음 — ${slug}`)
  const now = (deps.now ?? (() => new Date()))()
  // 텍스트만 주입한 경로(녹화 자료) — 쪽 그림 이전과 같은 출력
  if (deps.getPdfPages) return bookDashRawBook(post, await deps.getPdfPages(slug), now)
  const pdf = await (deps.getPdf ?? fetchBookDashPdf)(slug)
  const pages = await pdfPageTexts(pdf)
  if (deps.illustrations === false) return bookDashRawBook(post, pages, now)
  // 라이선스·본문 게이트를 렌더(쪽당 수 초) 전에 — NC·판권면 없음이면 그림을 그리지 않고 멈춘다
  bookDashRawBook(post, pages, now)
  const story = bookDashStoryPages(pages, { imageOnlyPages: true })
  const images = await (deps.renderPages ?? renderPdfPages)(pdf, story.map((p) => p.page))
  if (images.length !== story.length) throw new Error(`book_dash: 쪽 그림 ${images.length}장 ≠ 본문 쪽 ${story.length} — ${slug}`)
  const byPage = new Map(story.map((p, i) => [p.page, imageDataUrl(images[i]!)] as const))
  return bookDashRawBook(post, pages, now, byPage)
}
