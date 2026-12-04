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

import type { RawBook } from '../types'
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
  /** e-book PDF 의 쪽별 텍스트 */
  getPdfPages?: (slug: string) => Promise<string[]>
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

/** WP 글 + PDF 쪽 텍스트 → RawBook. 순수 함수(고정 자료로 시험). */
export function bookDashRawBook(post: BookDashPost, pdfPages: readonly string[], fetchedAt: Date): RawBook {
  const id = post.slug
  const pages = pdfPages.map((p) => tidyText(p))
  const legal = pages.find((p) => /Creative Commons|licen[cs]ed under|CC0/i.test(p))
  if (!legal) throw new Error(`book_dash: 판권면(라이선스 문장) 없음 — 적재하지 않는다: ${id}`)
  const license = assertPictureBookLicense('book_dash', id, bookDashLicense(legal))
  // 1쪽 = 표지(크레디트 이름만) — 본문 아님
  const paragraphs = pages.slice(1).filter((p) => p && !NON_STORY.test(p))
  if (paragraphs.length === 0) throw new Error(`book_dash: 본문 쪽 없음 — ${id}`)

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
  const pdf = await fetchBytes(location.replace(/"/g, '%22'), { 'User-Agent': UA, Referer: `${base}?book=${slug}` })
  return pdfPageTexts(pdf)
}

/** PDF 바이트 → 쪽별 텍스트(pdfjs-dist legacy 빌드 — node 에서 워커 없이). */
export async function pdfPageTexts(data: Uint8Array): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = pdfjs.getDocument({ data, verbosity: 0 })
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

/** Book Dash 그림책 1권. @param sourceId WP slug(예: 'lets-go-looking') */
export async function ingestFromBookDash(sourceId: string, deps: BookDashDeps = {}): Promise<RawBook> {
  const slug = sourceId.trim().replace(/^book_dash:/, '')
  if (!slug) throw new Error('book_dash: empty source_id')
  const post = await (deps.getPost ?? defaultGetPost)(slug)
  if (!post) throw new Error(`book_dash: 책 없음 — ${slug}`)
  const pages = await (deps.getPdfPages ?? fetchBookDashPdfPages)(slug)
  return bookDashRawBook(post, pages, (deps.now ?? (() => new Date()))())
}
