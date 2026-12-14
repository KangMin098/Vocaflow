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
//   텍스트 층에는 그림 속 글(효과음·손글씨·숫자)도 있다(2026-12-13 AI QA) — 본문 글꼴·크기만 남기고 펼침면은
//   왼쪽 면 → 오른쪽 면 순서로 읽는다(bookDashPageTexts). 영어 본문이 아닌 다국어 책은 멈춘다(isMostlyEnglish).
//   4. 쪽 그림(2026-12-13): 이미 받은 같은 PDF 의 본문 쪽만 렌더해(pdfjs + @napi-rs/canvas) WebP data: URL 로 낸다 —
//      요청이 늘지 않는다. 원천의 images/ 폴더(쪽 JPG)는 쓰지 않는다: robots.txt 가 /book-source-files/ 를 막고,
//      책마다 번호 규칙(cover+page1..N 이 PDF 1쪽에 맞는지 2쪽에 맞는지)이 다르며, 원본 해상도(4724px·4MB)가 크다.
//      data: URL 은 archiveBookImages 가 내용 주소로 저장소에 올려 바꾼다 — 보관 없이 DB 에 넣으면 안 된다
//      (apps/web picture-book-assets 의 ARCHIVED_IMAGE_SOURCES 에 book_dash 필수).

import type { BookIllustration, BookPublicationAttribution, RawBook } from '../types'
import { assertPictureBookLicense, attributionLicenseName, splitNames, fetchBytes, mentionsRestrictedTerms, tidyText } from './_picture-book'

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
    .filter((p) => !isNonStory(p.text))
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
  if (!isMostlyEnglish(story.map((p) => p.text))) {
    const share = englishWordShare(story.map((p) => p.text).join(' '))
    throw new Error(`book_dash: 영어 본문 아님(영어 기능어 ${(share * 100).toFixed(1)}%) — 다국어·번역본은 적재하지 않는다: ${id}`)
  }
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
  const publication_attribution: BookPublicationAttribution = {
    schema: 'vocaflow/book-attribution@1',
    credit: attribution,
    license: attributionLicenseName(license),
    changes: 'No changes to the text. Page images are rendered from the Book Dash e-book PDF by everyEN for display.',
    sources: [{ title, url: post.link }],
    authors: splitNames(author),
    ...(credit(legal, 'Translated') ? { translators: splitNames(credit(legal, 'Translated')) } : {}),
    illustrators: splitNames(credit(legal, 'Illustrated')),
    publisher: 'Book Dash',
    donors: [],
  }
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
    publication_attribution,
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

/** pdfjs 텍스트 항목 하나(쪽 좌표 · y 는 아래에서 위). */
export interface PdfTextItem {
  str: string
  font: string
  /** 글자 크기(변환 행렬 a·b 의 길이) */
  size: number
  x: number
  y: number
  width: number
  /** 기울기(도) — 0 이 아니면 곡선·회전 글(효과음·그림 속 글) */
  angle: number
  eol?: boolean
}
export interface PdfTextPage {
  width: number
  height: number
  items: PdfTextItem[]
}

/** PDF 바이트 → 쪽별 텍스트 항목(pdfjs-dist legacy 빌드 — node 에서 워커 없이). */
export async function pdfTextPages(data: Uint8Array): Promise<PdfTextPage[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  // pdfjs 는 넘긴 버퍼를 넘겨받아(transfer) 비울 수 있다 — 같은 바이트로 다시 렌더하므로 사본을 넘긴다.
  const task = pdfjs.getDocument({ data: data.slice(), verbosity: 0 })
  try {
    const doc = await task.promise
    const out: PdfTextPage[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const vp = page.getViewport({ scale: 1 })
      const content = await page.getTextContent()
      const items: PdfTextItem[] = []
      for (const it of content.items) {
        if (!('str' in it)) continue
        const [a, b, , , e, f] = it.transform as number[]
        items.push({
          str: it.str,
          font: it.fontName,
          size: Math.hypot(a!, b!),
          x: e!,
          y: f!,
          width: it.width,
          angle: (Math.atan2(b!, a!) * 180) / Math.PI,
          ...(it.hasEOL ? { eol: true } : {}),
        })
      }
      out.push({ width: vp.width, height: vp.height, items })
    }
    return out
  } finally {
    await task.destroy()
  }
}

/** 곡선·회전 글로 보는 기울기(도). 본문은 0° 이고, 그림 속 글은 0.3°(호의 끝 글자)·2°(손글씨)부터 있다. */
const ROTATED_DEG = 0.1

/**
 * 항목 → 읽는 순서의 글. 펼침면(가로 > 세로×1.3)은 왼쪽 면을 다 읽고 오른쪽 면을 읽는다(면마다 위→아래).
 * 같은 줄(높이 차 < 글자 크기×0.5)은 왼→오른으로 잇고, 앞 글 끝과의 간격이 글자 크기×0.15 보다 크면 공백을 둔다 —
 * 글자 단위로 쪼개 놓은 낱말(「M U SI C」)은 붙고 낱말 사이는 띈다. hasEOL 뒤는 늘 띈다.
 */
export function layoutPdfText(items: readonly PdfTextItem[], pageWidth: number, pageHeight: number): string {
  const spread = pageWidth > pageHeight * 1.3
  const col = (it: PdfTextItem) => (spread && it.x >= pageWidth / 2 ? 1 : 0)
  const sorted = items.filter((it) => it.str.length > 0).sort((p, q) => col(p) - col(q) || q.y - p.y || p.x - q.x)
  const lines: PdfTextItem[][] = []
  for (const it of sorted) {
    const line = lines[lines.length - 1]
    const head = line?.[0]
    if (line && head && col(head) === col(it) && Math.abs(head.y - it.y) < Math.min(head.size, it.size) * 0.5) line.push(it)
    else lines.push([it])
  }
  return lines
    .map((line) => {
      line.sort((p, q) => p.x - q.x)
      let s = ''
      line.forEach((it, i) => {
        const prev = line[i - 1]
        if (prev) {
          const gap = it.x - (prev.x + prev.width)
          if (prev.eol || gap > Math.min(prev.size, it.size) * 0.15) s += ' '
        }
        s += it.str
      })
      return s
    })
    .join('\n')
}

const ENGLISH_WORDS = new Set(
  ('a an the and or but if so of to in on at by for from with into up out over under is am are was were be been do does did ' +
    'have has had i you he she it we they me him her us them my your his its our their this that these those what where who ' +
    'when why how not no yes can will would could should there here all one two three some very too look see go come said says')
    .split(' '),
)

/** 영어 기능어 비율(0~1) — 낱말 중 흔한 영어 낱말의 몫. 영어 그림책은 0.25 안팎, 다른 언어는 0.05 아래. */
export function englishWordShare(text: string): number {
  const words = text.toLowerCase().match(/\p{L}+(?:['’]\p{L}+)?/gu) ?? []
  if (words.length === 0) return 0
  return words.filter((w) => ENGLISH_WORDS.has(w.replace(/['’].*$/, ''))).length / words.length
}
/** 영어 기능어 비율 기준 — 책 전체가 이 아래이고 이 비율 이상인 글 쪽이 절반 미만이면 영어 책이 아니다. */
export const BOOK_DASH_MIN_ENGLISH_SHARE = 0.2

/**
 * 영어 본문 책인지. 다국어 책(「Hello, baby!」 — 인사말을 여러 언어로, 영어는 한 쪽)은 아니다.
 * 짧은 영어 문장 책(「Shhhhh! Baby is sleeping!」 0.21)·효과음 쪽이 많은 책(「Tikky! Boom! Tish!」 쪽의 절반이 「Boom!」)도
 * 영어로 남도록 책 전체 비율 또는 쪽 다수결 중 하나만 넘으면 된다.
 */
export function isMostlyEnglish(pageTexts: readonly string[]): boolean {
  const texts = pageTexts.filter((t) => t.trim())
  if (texts.length === 0) return false
  if (englishWordShare(texts.join(' ')) >= BOOK_DASH_MIN_ENGLISH_SHARE) return true
  return texts.filter((t) => englishWordShare(t) >= BOOK_DASH_MIN_ENGLISH_SHARE).length * 2 >= texts.length
}

const compact = (s: string) => s.replace(/\s+/g, '')
/** 앞장·판권·뒷장 쪽인지(글자 단위로 흩어진 「T h i s b o o k …」 도 본다). */
function isNonStory(text: string): boolean {
  return NON_STORY.test(text) || /Thisbookbelongsto/i.test(compact(text))
}

/**
 * 쪽 항목 → 쪽별 텍스트. 앞장·판권·뒷장 쪽은 모든 글을 그대로(판권면 판독용), 본문 쪽은 본문 글꼴만 남긴다.
 * 본문 크기 S = 본문 후보 쪽(1쪽 표지·앞뒷장 제외)에서 기울지 않은 글자가 가장 많은 크기.
 * 본문 글꼴 = 크기 [0.6S, 1.5S] 의 기울지 않은 글자 중 3% 이상을 차지하는 글꼴(굵게·강조 글꼴 포함).
 * 그 밖 — 큰 효과음(「DOOF!」 91pt), 곡선·회전 글(「1 2 3 4 5」·「best dad」), 그림 속 다른 글꼴 — 은 버린다.
 */
export function bookDashPageTexts(pages: readonly PdfTextPage[]): string[] {
  const raw = pages.map((p) => layoutPdfText(p.items, p.width, p.height))
  const storyIdx = pages.map((_, i) => i).filter((i) => i > 0 && !isNonStory(raw[i]!))
  const flat = (it: PdfTextItem) => Math.abs(it.angle) <= ROTATED_DEG
  const chars = (s: string) => s.replace(/\s/g, '').length
  const bySize = new Map<number, number>()
  for (const i of storyIdx) for (const it of pages[i]!.items) if (flat(it)) bySize.set(Math.round(it.size), (bySize.get(Math.round(it.size)) ?? 0) + chars(it.str))
  const size = [...bySize].sort((p, q) => q[1] - p[1])[0]?.[0]
  if (size == null) return raw
  const inBand = (it: PdfTextItem) => flat(it) && it.size >= size * 0.6 && it.size <= size * 1.5
  const byFont = new Map<string, number>()
  let total = 0
  for (const i of storyIdx) {
    for (const it of pages[i]!.items) {
      if (!inBand(it)) continue
      byFont.set(it.font, (byFont.get(it.font) ?? 0) + chars(it.str))
      total += chars(it.str)
    }
  }
  const fonts = new Set([...byFont].filter(([, n]) => n >= total * 0.03).map(([f]) => f))
  return pages.map((p, i) => {
    if (!storyIdx.includes(i)) return raw[i]!
    const kept = new Set(p.items.filter((it) => inBand(it) && fonts.has(it.font) && it.str.trim()))
    const spread = p.width > p.height * 1.3
    const side = (it: PdfTextItem) => (spread && it.x >= p.width / 2 ? 1 : 0)
    // 본문에 붙은 글을 되살린다(고정점까지):
    //  · 같은 줄에 바로 이어진 기울지 않은 글 — 강조로 키운 낱말(「rainbow」 32pt · 「M U SI C!」)
    //  · 같은 크기로 바로 아래·위 줄에 이어진 글 — 한 말풍선 안에서 글꼴만 바뀐 줄(「tests to find out.」)
    for (let grew = true; grew; ) {
      grew = false
      for (const it of p.items) {
        if (kept.has(it) || !flat(it) || !it.str.trim() || it.size > size * 2.5) continue
        const joins = [...kept].some((k) => {
          if (side(k) !== side(it)) return false
          const sameLine = Math.abs(k.y - it.y) < Math.min(k.size, it.size) * 0.5
          const gap = Math.max(it.x - (k.x + k.width), k.x - (it.x + it.width))
          if (sameLine) return gap < size * 2
          const nextLine = Math.abs(k.size - it.size) < 0.5 && Math.abs(k.y - it.y) < k.size * 1.6
          return nextLine && inBand(it) && gap < 0
        })
        if (joins) {
          kept.add(it)
          grew = true
        }
      }
    }
    return layoutPdfText(p.items.filter((it) => kept.has(it)), p.width, p.height)
  })
}

/** PDF 바이트 → 쪽별 텍스트(본문 글꼴만 · 읽는 순서 — bookDashPageTexts). */
export async function pdfPageTexts(data: Uint8Array): Promise<string[]> {
  return bookDashPageTexts(await pdfTextPages(data))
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
