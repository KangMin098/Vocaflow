// packages/library-pipeline/src/ingest/gdl.ts
// LCP — Global Digital Library ingester (아동 그림책 · 책마다 라이선스가 다르다).
//
// 경로(2026-12-04 실측):
//   1. 목록 GET content.digitallibrary.io/wp-json/content-api/v1/books/en → books[] (post_name = source_id).
//      책 단건 API 는 없다(books/en/<slug> 404) — 목록에서 찾는다.
//   2. 그 책의 epubUrl(wp-json/epub-generator/v1/book/<h5pId>) → EPUB. spine 의 xhtml 한 장 = 그림책 한 쪽.
//      1쪽 = 표지(제목 · Author/Illustrator/Translator), 끝 쪽들 = 「Story Attribution」·CC 안내·출판사 소개.
//   본문 = 표지 다음부터 첫 표기 쪽 앞까지, 쪽마다 한 문단(문단 idx == 쪽 순서 — StoryWeaver 와 같은 구조).
// 라이선스: 목록 license 용어(CC-BY-4.0 …)가 CC BY·CC0 여야 하고, 책 안 표기가 NC·ND·저작권 유보를 말하면 멈춘다.
// 표기: 표지 크레디트 + Story Attribution 구간 → raw.attribution(curation_metadata.attribution 로 보관).

import type { BookIllustration, RawBook } from '../types'
import { assertPictureBookLicense, fetchBytes, mentionsRestrictedTerms, parseEpub, type EpubBook } from './_picture-book'

export const GDL_BOOKS_URL = 'https://content.digitallibrary.io/wp-json/content-api/v1/books/en'

interface GdlTerm {
  name: string
  slug: string
}

export interface GdlListBook {
  post_name: string
  title: string
  description?: string | null
  postLink: string
  epubUrl?: string | null
  publisher?: string | null
  language?: GdlTerm[] | null
  license?: GdlTerm[] | null
  h5pFiles?: string[] | null
}

export interface GdlDeps {
  listBooks?: () => Promise<GdlListBook[]>
  fetchEpub?: (url: string) => Promise<EpubBook>
  now?: () => Date
}

const BACK_MATTER = /Attribution:|This book was made possible|Some rights reserved|licen[cs]ed|Creative Commons/i
/** 쪽 그림이 아닌 출판사·후원 로고(GDL 생성 EPUB 의 alt: 「Room to Read logo. Screenshot」 · 「The asia foundation logo」). */
const DECORATIVE_IMAGE = /\blogo\b|screenshot/i

async function defaultListBooks(): Promise<GdlListBook[]> {
  const res = await fetch(GDL_BOOKS_URL, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`GDL 목록 HTTP ${res.status}`)
  const body = (await res.json()) as { books?: GdlListBook[] }
  return body.books ?? []
}

async function defaultFetchEpub(url: string): Promise<EpubBook> {
  return parseEpub(await fetchBytes(url, { Accept: 'application/epub+zip' }))
}

/** GDL 목록 항목 + 해석한 EPUB → RawBook. 순수 함수(고정 자료로 시험). */
export function gdlRawBook(item: GdlListBook, epub: EpubBook, fetchedAt: Date): RawBook {
  const id = item.post_name
  const license = assertPictureBookLicense('gdl', id, item.license?.[0]?.name)
  const pages = epub.pages
  const firstBack = pages.findIndex((p, i) => i > 0 && BACK_MATTER.test(p.join(' ')))
  const end = firstBack < 0 ? pages.length : firstBack
  const backText = pages.slice(end).map((p) => p.join(' ')).join(' ')
  if (mentionsRestrictedTerms(backText)) {
    throw new Error(`gdl: 책 안 표기가 NC·ND·저작권 유보를 말한다(목록 ${license}) — 검수 필요: ${id}`)
  }
  // 쪽 = 그림 + 글. 그림 바이트는 EPUB zip 안에만 있다(공개 주소 없음 — h5p content.json 은 옛 EPUB 에서 404, 2026-12-13 실측)
  // → 원천 표시 주소(epubUrl#zip경로)를 url 로 두고 바이트는 image_bytes 로 넘긴다. archiveBookImages 가 자체 저장소에 올린다.
  const origin = item.epubUrl ?? item.postLink
  const images = epub.images
  const imageBytes = new Map<string, Uint8Array>()
  const pageArt = (i: number): { url: string; alt: string | null } | null => {
    if (!images) return null
    const ref = (epub.pageImages?.[i] ?? []).find((r) => !DECORATIVE_IMAGE.test(r.alt ?? '') && images.has(r.path))
    if (!ref) return null
    const url = `${origin}#${ref.path}`
    imageBytes.set(url, images.get(ref.path)!)
    return { url, alt: ref.alt }
  }
  const paragraphs: string[] = []
  const illustrations: BookIllustration[] = []
  for (let i = 1; i < end; i++) {
    const text = (pages[i] ?? []).join(' ').trim()
    const art = pageArt(i)
    // 글도 그림도 없는 쪽 · 로고만 있는 쪽은 뺀다. 그림만 있는 쪽은 ' ' 자리표시(StoryWeaver 와 같은 계약 — 문단 idx == 쪽).
    if (!text && !art) continue
    if (art) illustrations.push({ idx: paragraphs.length, url: art.url, ...(text || art.alt ? { alt: text || art.alt! } : {}) })
    paragraphs.push(text || ' ')
  }
  if (!paragraphs.some((p) => p.trim())) throw new Error(`gdl: 본문 쪽 없음 — ${id}`)

  const coverCredits = (pages[0] ?? []).join(' ')
  const credit = (role: string) => coverCredits.match(new RegExp(`${role}:\\s*(.+?)(?=\\s+(?:Author|Illustrator|Translator|Editor):|$)`, 'i'))?.[1]?.trim()
  const author =
    credit('Author') ??
    (epub.contributors
      .filter((c) => /author/i.test(c.role ?? ''))
      .map((c) => c.name)
      .join(', ') ||
      undefined)
  const storyAttribution = backText.match(/Story Attribution:\s*([\s\S]*?)(?=\s+(?:Other Credits|Images? Attributions?|Illustration Attribution)\b|$)/i)?.[1]?.trim()
  const credits = ['Author', 'Illustrator', 'Translator']
    .map((r) => (credit(r) ? `${r}: ${credit(r)}` : null))
    .filter(Boolean)
    .join(' · ')
  const publisher = epub.publisher ?? item.publisher ?? null
  const attribution = [
    `“${epub.title ?? item.title}”`,
    credits || null,
    publisher ? `Publisher: ${publisher}` : null,
    storyAttribution || null,
    `Via Global Digital Library (${item.postLink}) — ${license}`,
  ]
    .filter(Boolean)
    .join('. ')

  // 표지: h5p 공개 주소가 있으면 그것(내려받아 보관), 없으면 OPF cover-image 의 zip 바이트.
  let cover = (item.h5pFiles ?? []).find((f) => /coverImage\./i.test(f))
  if (!cover && images && epub.coverImagePath && images.has(epub.coverImagePath)) {
    cover = `${origin}#${epub.coverImagePath}`
    imageBytes.set(cover, images.get(epub.coverImagePath)!)
  }
  const description = epub.description ?? item.description?.trim() ?? undefined
  return {
    source: 'gdl',
    source_id: id,
    source_url: item.postLink,
    title: epub.title ?? item.title,
    ...(author ? { author } : {}),
    language: 'en',
    license,
    raw_content: paragraphs.join('\n\n'),
    fetched_at: fetchedAt,
    attribution,
    ...(illustrations.length > 0 ? { illustrations } : {}),
    ...(cover ? { cover_image_url: cover } : {}),
    ...(imageBytes.size > 0 ? { image_bytes: imageBytes } : {}),
    ...(description ? { description } : {}),
  }
}

/** GDL 그림책 1권. @param sourceId 목록의 post_name(예: 'i-love-my-mom-3') */
export async function ingestFromGdl(sourceId: string, deps: GdlDeps = {}): Promise<RawBook> {
  const id = sourceId.trim().replace(/^gdl:/, '')
  if (!id) throw new Error('gdl: empty source_id')
  const item = (await (deps.listBooks ?? defaultListBooks)()).find((b) => b.post_name === id)
  if (!item) throw new Error(`gdl: 목록에 없는 책 — ${id}`)
  if (item.language && !item.language.some((l) => l.slug === 'en')) throw new Error(`gdl: 영어 판본이 아니다 — ${id}`)
  // 목록 라이선스부터 본다 — NC 책은 EPUB 를 받기 전에 멈춘다.
  assertPictureBookLicense('gdl', id, item.license?.[0]?.name)
  if (!item.epubUrl) throw new Error(`gdl: epubUrl 없음 — ${id}`)
  const epub = await (deps.fetchEpub ?? defaultFetchEpub)(item.epubUrl)
  return gdlRawBook(item, epub, (deps.now ?? (() => new Date()))())
}
