// packages/library-pipeline/src/ingest/lets-read.ts
// LCP — Let's Read (letsreadasia.org · The Asia Foundation) 그림책 ingester. 쪽마다 삽화를 링크로 남긴다.
//
// 경로(2026-12-13 실측):
//   GET https://letsreadasia.org/api/v5/book/preview/language/<영어 lId>/book/<masterBookId> → JSON 한 권.
//   - license: 'CC-BY-4.0' · 'CC-BY-NC-4.0' · 'Copyright' … 책마다 다르다(목록 기준 영어 ~1,290권 중 CC BY 4.0 ~515).
//   - pages[]: { pageNum, extractedLongContentValue(html), imageUrl(storage.googleapis.com 원본), imageName, alttext }.
//     표지는 pages 에 없다(coverImageUrl). 앞쪽에 해독 교재 안내(「Book 19 Level 5 … Focus sounds」), 뒤쪽에
//     질문·낱말 풀이·「Let's explore the world!」·후원 안내·back.(jpg|png) 뒷표지가 붙는다.
//   본문 = 첫 본문 쪽부터 첫 뒷부분 쪽 앞까지, 쪽마다 한 문단(문단 idx == 쪽 순서 — StoryWeaver 와 같은 구조).
//   글 없는 그림 쪽은 ' ' 자리표시로 idx 를 맞춘다. 끝쪽의 설명(alttext) 없는 빈 그림 쪽은 판권·면지로 보고 뺀다.
// 라이선스: API license(+ masterBookMetaData.license 일치)가 CC BY·CC0 여야 하고, 뒷부분 글이 NC·ND·저작권 유보를 말하면 멈춘다.
// 표기: collaboratorsByRole(AUTHOR · ILLUSTRATOR · PUBLISHER) + 원작 주소(originalUrl) → 구조화 출처(vocaflow/book-attribution@1).
// 쪽 삽화 라이선스는 API 가 따로 주지 않는다 — 책 라이선스와 같다고 보되, 뒷부분 글이 다른 조건을 말하면 멈춘다.

import type { BookIllustration, BookPublicationAttribution, RawBook } from '../types'
import { assertPictureBookLicense, decodeEntities, mentionsRestrictedTerms, repairSplitNumbers, tidyText } from './_picture-book'

/** 영어 언어 id (letsreadasia.org api/language/by_type). */
export const LETS_READ_ENGLISH_LID = '4846240843956224'
export const LETS_READ_API = 'https://letsreadasia.org/api'
const UA = 'VocaflowLibrary/1.0 (picture-book ingest; CC BY attribution kept)'

export interface LetsReadPerson {
  name: string
}

export interface LetsReadPage {
  pageNum: number
  extractedLongContentValue?: string | null
  imageUrl?: string | null
  imageType?: string | null
  imageName?: string | null
  alttext?: string | null
  deleted?: boolean | null
}

/** /v5/book/preview 응답 중 이 적재기가 읽는 필드. */
export interface LetsReadDetail {
  id?: string
  masterBookId: string
  name: string
  description?: string | null
  coverImageUrl?: string | null
  languageId: string | number
  signLanguageId?: string | number | null
  signLanguage?: unknown
  license?: string | null
  masterBookMetaData?: { license?: string | null; originalUrl?: string | null } | null
  collaboratorsByRole?: Record<string, LetsReadPerson[] | null | undefined> | null
  originalUrl?: string | null
  notes?: string | null
  pages?: LetsReadPage[] | null
}

export interface LetsReadDeps {
  fetchPreview?: (masterBookId: string) => Promise<LetsReadDetail>
  now?: () => Date
}

/**
 * API 라이선스 용어 → 도서 표기('CC BY 4.0' · 'CC0 1.0'). 모르는 형식은 null — 허용으로 채우지 않는다.
 * 'Copyright' · 빈 값 · 'Public Domain' 처럼 CC 형식이 아닌 것도 null(호출자가 멈춘다).
 */
export function letsReadLicense(term: string | null | undefined): string | null {
  const t = term?.trim().toUpperCase()
  if (!t) return null
  if (/^CC0(?:-1\.0)?$/.test(t)) return 'CC0 1.0'
  const m = t.match(/^CC-BY((?:-(?:NC|SA|ND))*)-(\d\.\d)$/)
  if (!m) return null
  return `CC BY${m[1]!} ${m[2]!}`
}

/** 쪽 html → 글. <br>·블록 경계는 공백, 태그 제거, 개체 해석, 공백 정리. */
export function letsReadPageText(html: string | null | undefined): string {
  if (!html) return ''
  const t = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6])>/gi, ' ')
    .replace(/<[^>]+>/g, '')
  return repairSplitNumbers(tidyText(decodeEntities(t)))
}

/**
 * 끝쪽 구간에서만 보는 뒷장 표제(본문 오탐을 피해 쪽 글 머리에서만, 마지막 구간에서만). 실측(2026-12-13):
 * 「A Note on the Book」 「Life & Times of Anna: A Timeline」 「Wonderful Weather Words」 「Use your imagination and colour this picture」 「FIND OUT MORE」.
 */
const TAIL_BACK_MATTER =
  /^(?:A Note (?:on|about) (?:the|this) (?:Book|Story)\b|Use your imagination\b|Colou?r (?:in )?(?:this|the) (?:picture|page)\b|Find out more\b|Fun facts?\b|Word ?list\b|Words to know\b|Wonderful(?: [\w’']+){1,2} Words\b|More (?:about|facts)\b|[^.!?\n]{0,60}\bTime ?line\b|Dedicat(?:ion|ed to)\b|Think about it!|Answers?\s*:)/i

/**
 * 끝쪽 구간에서 쪽 글 어디에 있어도 뒷장으로 보는 표현(2026-12-19 실측 — 선정표 500권 낭독 글 검사에서 본문으로 샜다):
 * 출판사 소개「Bilum Books publishes quality educational resources …」「Pum Anh Lao is a nonprofit, social enterprise that publishes children’s books …」,
 * 요리법 부록「Ingredients (for a biryani that serves 4) : … 2 tbsp …」.
 */
const TAIL_BACK_MATTER_ANY =
  /\bpublishes (?:quality )?(?:educational resources|children['’]s books|books for children)\b|\bis a (?:non-?profit|not-for-profit)\b|\bIngredients\b[^.]{0,40}\bserves\b|\b\d+(?:\s*\/\s*\d+)?\s*(?:tbsp|tsp)\b/i

/** 끝쪽 구간 = 마지막 5쪽 또는 뒤 1/4 중 넓은 쪽. */
const inTail = (i: number, n: number) => i >= n - Math.max(5, Math.ceil(n / 4))

/**
 * 뒷부분(또는 앞쪽 교재 안내) 쪽 — 본문이 아니다. 실측 표제: 「Questions」 「Wonderful Words」 「Let’s explore the world!」
 * 「Book 19 Level 5 - Growing Reader … Focus sounds」 「This book was developed as part of …」.
 * 2026-12-19 실측 추가: 「Comprehension Questions 1. …」, ACR GCD 후원 안내「This product is made possible through the support of
 * the All Children Reading: …」「This work was created with the support of …」(이 쪽 글의 [USAID] 가 낭독 글 검사에 걸렸다).
 */
const BACK_MATTER =
  /^(?:(?:Comprehension )?Questions?\b|Discussion\b|Activit(?:y|ies)\b|Wonderful Words|Glossary|Let['’]s explore|About the (?:author|illustrator|story|book)|Book \d+\b.*\bLevel\b|Focus sounds|Notes? (?:to|for) )|This book was (?:developed|made|produced|created|published|written)|This (?:work|product|publication) (?:is|was) (?:made possible|created with the support|developed with the support)\b|All Children Reading: A Grand Challenge|Creative Commons|licen[cs]ed under|released under|letsreadasia\.org/i

/** 글 없는 그림책으로 받는 최소 그림 쪽 수. */
export const MIN_WORDLESS_PAGES = 2

/** 뒷부분 쪽 글인가 — i 는 쪽 순서(0부터), n 은 쪽 수. 적재와 기존 책 쪽 글 정리(scripts/play/today-prep/20261219/textfix.mts)가 같은 판정을 쓴다. */
export function isLetsReadBackMatterText(text: string, i: number, n: number): boolean {
  return BACK_MATTER.test(text) || (inTail(i, n) && (TAIL_BACK_MATTER.test(text) || TAIL_BACK_MATTER_ANY.test(text)))
}

const isBackCoverImage = (p: LetsReadPage) => /(?:^|\/)back\.(?:jpe?g|png|gif|webp)$/i.test(p.imageUrl ?? '') || /^back\./i.test(p.imageName ?? '')

const httpUrl = (u: string | null | undefined) => (typeof u === 'string' && /^https?:\/\//.test(u.trim()) ? u.trim() : null)
/**
 * 원 출판 주소 — 책 한 권을 가리키는 주소만 받는다. 경로가 없거나 「/」뿐이고 질의도 해시 경로도 없는 주소
 * (사이트 첫 화면 자리표시 「https://africanstorybook.org/#」)는 원천이 준 값이라도 원 출판 주소가 아니다
 * (I Like, 2026-12-25 실측) → null(표기의 「originally published at」 구절과 sources 의 (original) 항목이 빠진다).
 */
export const bookUrl = (u: string | null | undefined): string | null => {
  const s = httpUrl(u)
  if (!s) return null
  let url: URL
  try {
    url = new URL(s)
  } catch {
    return null
  }
  const siteRoot = (url.pathname === '' || url.pathname === '/') && !url.search && url.hash.replace(/^#\/?/, '') === ''
  return siteRoot ? null : s
}

const names = (d: LetsReadDetail, role: string) =>
  [...new Set((d.collaboratorsByRole?.[role] ?? []).map((p) => tidyText(p?.name ?? '')).filter(Boolean))]

export function letsReadSourceUrl(masterBookId: string): string {
  return `https://www.letsreadasia.org/book/${masterBookId}?bookLang=${LETS_READ_ENGLISH_LID}`
}

/** Let's Read 상세 응답 → RawBook. 순수 함수(고정 자료로 시험). */
export function letsReadRawBook(detail: LetsReadDetail, fetchedAt: Date): RawBook {
  const id = detail.masterBookId
  if (String(detail.languageId) !== LETS_READ_ENGLISH_LID || detail.signLanguage || detail.signLanguageId) {
    throw new Error(`lets_read: 영어 판본이 아니다(languageId ${String(detail.languageId)}) — ${id}`)
  }
  const termA = detail.license?.trim() || null
  const termB = detail.masterBookMetaData?.license?.trim() || null
  if (termA && termB && termA !== termB) {
    throw new Error(`lets_read: 라이선스 표기가 서로 다르다(${termA} · ${termB}) — 검수 필요: ${id}`)
  }
  const term = termA ?? termB
  const normalized = letsReadLicense(term)
  if (term && !normalized) {
    throw new Error(`lets_read: 해석할 수 없는 라이선스(${term}) — 적재하지 않는다: ${id}`)
  }
  const license = assertPictureBookLicense('lets_read', id, normalized)

  const pages = [...(detail.pages ?? [])].filter((p) => !p.deleted).sort((a, b) => a.pageNum - b.pageNum)
  const rows = pages.map((p, i) => {
    const text = letsReadPageText(p.extractedLongContentValue)
    const back =
      isBackCoverImage(p) || isLetsReadBackMatterText(text, i, pages.length)
    return { page: p, text, img: httpUrl(p.imageUrl), back }
  })
  let start = rows.findIndex((r) => r.text && !r.back)
  // 글 없는 그림책(stage 0): 본문 글이 한 쪽도 없을 때만 — 뒷부분이 아닌 그림 쪽이 2쪽 이상이면 그림 쪽만으로 적재한다.
  const wordless = start < 0 && rows.filter((r) => r.img && !r.back && !r.text).length >= MIN_WORDLESS_PAGES
  if (wordless) start = rows.findIndex((r) => r.img && !r.back)
  if (start < 0) throw new Error(`lets_read: 본문 쪽 없음 — ${id}`)
  const firstBack = rows.findIndex((r, i) => i > start && r.back)
  let end = firstBack < 0 ? rows.length : firstBack
  // 끝쪽의 설명 없는 빈 그림 쪽(판권·면지)은 뺀다 — 설명(alttext)이 있는 그림 쪽은 이야기 장면으로 남긴다.
  if (!wordless) while (end > start && !rows[end - 1]!.text && !rows[end - 1]!.page.alttext?.trim()) end--

  const outside = [...rows.slice(0, start), ...rows.slice(end)].map((r) => r.text)
  const backText = [...outside, letsReadPageText(detail.notes)].join(' ')
  if (mentionsRestrictedTerms(backText)) {
    throw new Error(`lets_read: 책 안 표기가 NC·ND·저작권 유보를 말한다(API ${license}) — 검수 필요: ${id}`)
  }

  const paragraphs: string[] = []
  const illustrations: BookIllustration[] = []
  for (const r of rows.slice(start, end)) {
    if (!r.text && !r.img) continue
    const idx = paragraphs.length
    paragraphs.push(r.text || ' ')
    if (r.img) illustrations.push({ idx, url: r.img, ...(r.text ? { alt: r.text } : {}) })
  }

  const title = tidyText(detail.name ?? '')
  if (!title) throw new Error(`lets_read: 제목 없음 — ${id}`)
  const authors = names(detail, 'AUTHOR')
  const illustrators = names(detail, 'ILLUSTRATOR')
  const translators = names(detail, 'TRANSLATOR')
  const publisher = names(detail, 'PUBLISHER').join(', ') || null
  // 표기 의무를 채울 수 없으면 멈춘다(빈 값으로 채우지 않는다).
  if (authors.length === 0 || !publisher) {
    throw new Error(`lets_read: 글 작가·출판사를 읽지 못해 출처를 만들 수 없다 — 검수 필요: ${id}`)
  }

  const source_url = letsReadSourceUrl(id)
  const original = bookUrl(detail.originalUrl ?? detail.masterBookMetaData?.originalUrl)
  const originalElsewhere = original && !/letsreadasia\.org/i.test(original) ? original : null
  const credit = [
    `${title} (English)`,
    `written by ${authors.join(', ')}`,
    ...(illustrators.length ? [`illustrated by ${illustrators.join(', ')}`] : []),
    ...(translators.length ? [`translated by ${translators.join(', ')}`] : []),
    `published by ${publisher}`,
    `under a ${license} license`,
    `via Let's Read (The Asia Foundation), ${source_url}`,
    ...(originalElsewhere ? [`originally published at ${originalElsewhere}.`] : []),
  ].join(', ')
  const publication_attribution: BookPublicationAttribution = {
    schema: 'vocaflow/book-attribution@1',
    credit,
    license,
    changes: 'No changes to the text. Illustrations are stored by everyEN for display.',
    sources: [
      { title, url: source_url },
      ...(originalElsewhere ? [{ title: `${title} (original)`, url: originalElsewhere }] : []),
    ],
    authors,
    ...(translators.length ? { translators } : {}),
    illustrators,
    publisher,
    donors: [],
  }

  const cover_image_url = httpUrl(detail.coverImageUrl)
  const description = detail.description ? tidyText(decodeEntities(detail.description)) : ''
  return {
    source: 'lets_read',
    source_id: id,
    source_url,
    title,
    author: authors.join(', '),
    language: 'en',
    license,
    raw_content: paragraphs.join('\n\n'),
    fetched_at: fetchedAt,
    illustrations,
    ...(cover_image_url ? { cover_image_url } : {}),
    attribution: credit,
    publication_attribution,
    ...(description ? { description } : {}),
    ...(wordless ? { wordless: true } : {}),
  }
}

async function defaultFetchPreview(masterBookId: string): Promise<LetsReadDetail> {
  const url = `${LETS_READ_API}/v5/book/preview/language/${LETS_READ_ENGLISH_LID}/book/${encodeURIComponent(masterBookId)}`
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
  if (!res.ok) throw new Error(`lets_read: HTTP ${res.status} — ${url}`)
  return (await res.json()) as LetsReadDetail
}

/**
 * Let's Read 그림책 1권(영어판). 요청 1회.
 * @param sourceId masterBookId(UUID) — library_seed_catalog.source_id = curation_meta.lets_read_master_book_id
 */
export async function ingestFromLetsRead(sourceId: string, deps: LetsReadDeps = {}): Promise<RawBook> {
  const id = sourceId.trim().replace(/^lets_read:/, '')
  if (!id) throw new Error('lets_read: empty source_id')
  const detail = await (deps.fetchPreview ?? defaultFetchPreview)(id)
  if (!detail || detail.masterBookId !== id) {
    throw new Error(`lets_read: 응답의 masterBookId(${String(detail?.masterBookId)})가 요청과 다르다 — ${id}`)
  }
  return letsReadRawBook(detail, (deps.now ?? (() => new Date()))())
}
