// packages/library-pipeline/src/ingest/storyweaver-pdf.ts
// LCP — StoryWeaver(Pratham Books) 책을 미러 PDF(FreeKidsBooks 등)에서 적재한다.
//   StoryWeaver API·리더가 막혔을 때(2026-12-17 /api 429) 쓰는 대체 경로 — PDF 는 StoryWeaver 가 내보낸 원본 판이다.
//   - 입력: 쪽별 글 + 쪽의 가장 큰 그림 바이트(추출은 scripts/lcp/lib/pdf-pages.mjs, pdfjs).
//   - 라이선스는 PDF 뒷장의 Story Attribution 문장에서 읽는다(storyweaverBookLicense) — CC BY·CC0 만, NC·ND·유보는 거부.
//   - 제목·글 작가가 DB 메타와 다르면 거부한다(다른 판·번역본 적재 방지).
//   - 그림은 공개 주소가 없으므로 image_bytes 로 넘겨 자체 저장소에 보관한다(storyweaver 는 ARCHIVED_IMAGE_SOURCES).

import type { BookIllustration, RawBook } from '../types'
import { licenseClassOf } from '../ingest-article/_curation-spec'
import { mentionsRestrictedTerms } from './_picture-book'
import { storyweaverAttribution, storyweaverBookLicense } from './storyweaver'

export interface PdfPage {
  /** 쪽 글(줄바꿈 무관 — 공백으로 합친다) */
  text: string
  /** 쪽의 가장 큰 그림(PNG 등). 없으면 생략 */
  image?: Uint8Array
}

export interface StoryweaverPdfInput {
  /** library_books.source_id (예: 56272-the-pig-with-the-runaway-tail) */
  sourceId: string
  /** 미러 PDF 주소 — 출처 기록용 */
  mirrorUrl: string
  pages: PdfPage[]
  /** DB 메타 — 이 둘과 PDF 가 어긋나면 거부 */
  expected: { title: string; author: string }
  now?: Date
}

const PAGE_MARK = /^\s*(\d{1,3})\s*\/\s*(\d{1,3})\b/
const BACK_MARK = /made possible by Pratham Books'? StoryWeaver|Story Attribution:/i

const norm = (s: string) =>
  s.normalize('NFKD').toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

const clean = (s: string) => s.replace(/[­​-‍﻿]/g, '').replace(/\s+/g, ' ').trim()

/** 이미지 표시 주소(가상) — archiveBookImages 가 image_bytes 에서 찾는 키. */
export function storyweaverPdfImageKey(sourceId: string, page: number): string {
  return `storyweaver-pdf://${sourceId}/page-${page}`
}

export function storyweaverPdfRawBook(input: StoryweaverPdfInput): RawBook {
  const { sourceId, pages } = input
  if (pages.length < 3) throw new Error(`storyweaver-pdf: 쪽이 너무 적다(${pages.length}) — ${sourceId}`)

  const backText = pages.filter((p) => BACK_MARK.test(p.text)).map((p) => clean(p.text)).join(' ')
  if (!backText) throw new Error(`storyweaver-pdf: StoryWeaver 표기 뒷장 없음 — ${sourceId}`)
  if (!/Pratham Books|StoryWeaver/i.test(backText)) {
    throw new Error(`storyweaver-pdf: Pratham/StoryWeaver 원작 표기 없음 — ${sourceId}`)
  }
  if (mentionsRestrictedTerms(backText)) {
    throw new Error(`storyweaver-pdf: NC·ND·유보 표기 — 적재하지 않는다: ${sourceId}`)
  }
  const backPages = [{ pageType: 'BackPage', html: backText }]
  const license = storyweaverBookLicense(backPages)
  if (!license) throw new Error(`storyweaver-pdf: 라이선스를 뒷장에서 읽지 못했다 — ${sourceId}`)
  const cls = licenseClassOf(license)
  if (cls !== 'cc_by' && cls !== 'cc0') {
    throw new Error(`storyweaver-pdf: 도서로 적재할 수 없는 라이선스(${license} · ${cls}) — ${sourceId}`)
  }

  // 제목 — Story Attribution 의 「This story: <제목> is written by」
  const storyTitle = backText.match(/This story:\s*(.+?)\s*\bis (?:written|retold|adapted|translated) by/)?.[1] ?? ''
  if (!storyTitle || norm(storyTitle) !== norm(input.expected.title)) {
    throw new Error(`storyweaver-pdf: 제목 불일치(PDF「${storyTitle}」≠ DB「${input.expected.title}」) — ${sourceId}`)
  }

  const slug = sourceId
  const source_url = `https://storyweaver.org.in/stories/${slug}`
  const publication_attribution = storyweaverAttribution(backPages, { title: input.expected.title, license, sourceUrl: source_url })
  if (!publication_attribution) throw new Error(`storyweaver-pdf: 글 작가·출판사를 읽지 못했다 — ${sourceId}`)
  const pdfAuthors = publication_attribution.authors.map(norm)
  const expectedAuthors = input.expected.author.split(/\s*,\s*/).map(norm).filter(Boolean)
  if (expectedAuthors.length === 0 || !expectedAuthors.every((a) => pdfAuthors.includes(a))) {
    throw new Error(`storyweaver-pdf: 작가 불일치(PDF ${pdfAuthors.join('/')} ≠ DB ${expectedAuthors.join('/')}) — ${sourceId}`)
  }

    const image_bytes = new Map<string, Uint8Array>()
  const paragraphs: string[] = []
  const illustrations: BookIllustration[] = []
  // 본문 = 표지(1쪽) 다음부터 첫 StoryWeaver 뒷장 앞까지. 판에 따라 「n/N」 쪽 표시가 있거나, 쪽 번호만 있거나, 없다.
  const firstBack = pages.findIndex((p) => BACK_MARK.test(p.text))
  pages.forEach((p, i) => {
    if (i === 0 || i >= firstBack) return
    const t = clean(p.text)
    const text = clean(t.replace(PAGE_MARK, '').replace(/^\d{1,3}$/, ''))
    if (!text && !p.image) return
    const idx = paragraphs.length
    paragraphs.push(text || ' ')
    if (p.image) {
      const url = storyweaverPdfImageKey(sourceId, i + 1)
      image_bytes.set(url, p.image)
      illustrations.push({ idx, url, ...(text ? { alt: text } : {}) })
    }
  })
  if (!paragraphs.some((p) => p.trim())) throw new Error(`storyweaver-pdf: 본문 글 없음 — ${sourceId}`)

  let cover_image_url: string | undefined
  if (pages[0]?.image) {
    cover_image_url = storyweaverPdfImageKey(sourceId, 1)
    image_bytes.set(cover_image_url, pages[0].image)
  }

  const synopsis = pages
    .map((p) => clean(p.text))
    .find((t) => /^This is a Level \d/i.test(t))
    ?.replace(/^This is a Level \d[^.]*\.\s*(\(English\))?\s*/i, '')
    .replace(new RegExp(`^${input.expected.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`, 'i'), '')
    .split(/\s+Pratham Books goes to school|\s+This book has been/)[0]
    ?.trim()

  return {
    source: 'storyweaver',
    source_id: sourceId,
    source_url,
    title: input.expected.title,
    author: input.expected.author,
    language: 'en',
    license,
    raw_content: paragraphs.join('\n\n'),
    fetched_at: input.now ?? new Date(),
    illustrations,
    ...(cover_image_url ? { cover_image_url } : {}),
    image_bytes,
    attribution: publication_attribution.credit,
    publication_attribution,
    ...(synopsis ? { description: synopsis } : {}),
  }
}
