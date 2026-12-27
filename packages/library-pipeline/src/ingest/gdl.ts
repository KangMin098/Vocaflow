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

import type { BookIllustration, BookPublicationAttribution, RawBook } from '../types'
import { assertPictureBookLicense, attributionLicenseName, splitNames, fetchBytes, mentionsRestrictedTerms, parseEpub, type EpubBook } from './_picture-book'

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

const BACK_MATTER =
  /Attribution:|This book was made possible|Some rights reserved|licen[cs]ed|Creative Commons|Brought to you by|letsreadasia\.org|Room to Read|©|The Asia Foundation/i
/**
 * 본문 끝 부록(학습 활동 · 과학 설명 · 퀴즈) — 이야기가 아니다(2026-12-13 AI QA: 「CAN YOU FIND OUT?」 · 자석 설명 · 위생 안내 · 반죽 실험).
 * 책 뒤쪽 절반에서 이 머리로 시작하는 쪽(또는 「•」 목록 쪽)을 처음 만나면 거기서부터 본문을 끝낸다.
 */
const APPENDIX_HEAD =
  /^(?:CAN YOU FIND OUT|DID YOU KNOW|Did you know\b|The Secret of\b|Experiment\b|Activit(?:y|ies)\b|Glossary\b|Fun facts?\b|Things to (?:do|think about)\b|Find out more\b|Try this\b|(?:\S+ ){0,3}facts from\b|Comprehension Questions\b|Questions?(?:\s*$|\s+1\.)|Think [Aa]bout [Ii]t!|Answers?\s*:)/
/** 부록 머리인가(쪽 첫 줄) — 기존 책 쪽 글 정리(scripts/play/today-prep/20261219/textfix.mts)가 같은 판정을 쓴다. */
export const isGdlAppendixHead = (firstLine: string): boolean => APPENDIX_HEAD.test(firstLine)
/** 표지 뒤 「이 책의 주인」 쪽 — 원천이 공백 없이 「Thisbookbelongsto」 로 담기도 한다. */
const OWNER_PAGE = /^this\s*book\s*belongs\s*to\b/i
/** 쪽 끝 각주 줄(「*Cicada : A large insect」). */
const FOOTNOTE = /^\*\s*[\p{L}' -]{1,40}\s*:\s/u
/** 쪽 그림이 아닌 출판사·후원 로고(GDL 생성 EPUB 의 alt: 「Room to Read logo. Screenshot」 · 「The asia foundation logo」). */
const DECORATIVE_IMAGE = /\blogo\b|screenshot/i
/** 크레디트(Author/Illustrator)를 찾는 앞쪽 수 — 표지 앞에 로고·단계 쪽이 붙은 책(dogs-day 는 3.xhtml) */
const CREDIT_PAGES = 4
const CREDIT_LINE = /\b(?:Author|Illustrator)\s*:/i

async function defaultListBooks(): Promise<GdlListBook[]> {
  const res = await fetch(GDL_BOOKS_URL, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`GDL 목록 HTTP ${res.status}`)
  const body = (await res.json()) as { books?: GdlListBook[] }
  return body.books ?? []
}

async function defaultFetchEpub(url: string): Promise<EpubBook> {
  return parseEpub(await fetchBytes(url, { Accept: 'application/epub+zip' }))
}

/** 책 본문에 쓰인 낱말(쓰인 꼴 그대로) → 횟수. */
function bookVocabulary(pages: string[][]): Map<string, number> {
  const vocab = new Map<string, number>()
  for (const w of pages.flat().join(' ').match(/[\p{L}’']+/gu) ?? []) vocab.set(w, (vocab.get(w) ?? 0) + 1)
  return vocab
}

/** 붙어 버린 낱말의 앞 조각이 될 수 있는 기능어(대문자로 문장 첫머리에 온다). */
const GLUE_HEADS = ['But', 'Then', 'When', 'The', 'He', 'She', 'They', 'There', 'Did', 'And', 'His', 'Her', 'It', 'Was', 'We']
const GLUE_TAILS = new Set(['you', 'was', 'when', 'there', 'the', 'is', 'are', 'had', 'has', 'said', 'asked', 'saw', 'went', 'did', 'were', 'will', 'can'])
/** 기능어와 붙으면 실제 낱말이 되는 뒷조각 — 쪼개지 않는다(Whenever · Itself · Herself · Thereafter …). */
const GLUE_KEEP = new Set(['ever', 'self', 'selves', 'after', 'fore', 'by', 'in', 'on', 'of', 'upon', 'with', 'art', 'arts', 'lid', 'ton', 'ter'])

/**
 * GDL 옛 정적 EPUB 은 글 조각 경계의 공백을 잃은 채 담겨 있다(2026-12-13 실측 — 원천 xhtml 자체가
 * 「Butwhen autumn came」 「Hewas very upset」 「ThenSquirrel」 「it sticks.Does」). 책 안 어휘로 확인되는 것만 가른다:
 *   1) 문장부호 뒤 대문자(「sticks.Does」) → 공백.
 *   2) 소문자 뒤 대문자(「ThenSquirrel」 「fromSquirrel」) — 두 조각이 모두 책 안에 따로 쓰였을 때.
 *   3) 문장 첫머리 기능어 + 소문자 낱말(「Butwhen」 「Thebees」) — 붙은 꼴은 책 안에 따로 없고 뒷조각은 따로 쓰였을 때.
 */
export function repairGluedWords(s: string, vocab: ReadonlyMap<string, number>): string {
  const lower = (w: string) => vocab.get(w.toLowerCase()) ?? 0
  const known = (w: string) => lower(w) + (vocab.get(w[0]!.toUpperCase() + w.slice(1).toLowerCase()) ?? 0) > 0
  return s
    .replace(/(\p{Ll}{2,}[.!?])(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/[\p{L}’']+/gu, (tok) => {
      const camel = tok.match(/^(\p{L}[\p{Ll}’']+)(\p{Lu}\p{Ll}+)([’']s)?$/u)
      if (camel && (known(camel[1]!) || GLUE_HEADS.includes(camel[1]!)) && known(camel[2]!)) return `${camel[1]} ${camel[2]}${camel[3] ?? ''}`
      // 소문자 꼴로 문장 가운데 쓰인 적이 있으면 실제 낱말이다(「Heart」 ↔ 「heart」)
      if (lower(tok) > 0) return tok
      // 등장인물 이름 + 소문자 낱말(「Squirrelspent」) — 이름이 따로 세 번 이상 쓰였고 뒷조각도 책 안에 따로 쓰였을 때
      const name = tok.match(/^(\p{Lu}\p{Ll}{2,}?)(\p{Ll}[\p{Ll}’']{2,})$/u)
      for (let cut = 3; name && cut <= tok.length - 3; cut++) {
        const head = tok.slice(0, cut)
        const tail = tok.slice(cut)
        if ((vocab.get(head) ?? 0) >= 3 && lower(tail) > 0 && !GLUE_KEEP.has(tail)) return `${head} ${tail}`
      }
      for (const head of GLUE_HEADS) {
        if (!tok.startsWith(head)) continue
        const tail = tok.slice(head.length)
        if (!/^\p{Ll}[\p{Ll}’']{2,}$/u.test(tail) || GLUE_KEEP.has(tail)) continue
        if (known(tail) || GLUE_TAILS.has(tail)) return `${head} ${tail}`
      }
      return tok
    })
}

/** GDL 목록 항목 + 해석한 EPUB → RawBook. 순수 함수(고정 자료로 시험). */
export function gdlRawBook(item: GdlListBook, epub: EpubBook, fetchedAt: Date): RawBook {
  const id = item.post_name
  const license = assertPictureBookLicense('gdl', id, item.license?.[0]?.name)
  const pages = epub.pages
  const firstBack = pages.findIndex((p, i) => i > 0 && BACK_MATTER.test(p.join(' ')))
  const backStart = firstBack < 0 ? pages.length : firstBack
  const appendix = pages.findIndex(
    (p, i) => i > 1 && i >= backStart / 2 && i < backStart && (APPENDIX_HEAD.test(p[0] ?? '') || p.some((l) => /^•/.test(l))),
  )
  const end = appendix < 0 ? backStart : appendix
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
  // 크레디트 쪽 — 보통 표지(0쪽)지만, 앞 쪽들이 로고·단계 표시인 책은 그 뒤에 있다(dogs-day, 2026-12-25 실측).
  // 앞 CREDIT_PAGES 쪽(뒷장 앞까지) 중 「Author:」·「Illustrator:」가 처음 나오는 쪽. 없으면 표지.
  const creditPage = Math.max(
    0,
    pages.slice(0, Math.min(CREDIT_PAGES, Math.max(1, end))).findIndex((p) => CREDIT_LINE.test(p.join(' '))),
  )
  const vocab = bookVocabulary(pages.slice(1, end).filter((_, k) => k + 1 !== creditPage))
  for (let i = 1; i < end; i++) {
    // 표지 뒤에 있는 크레디트 쪽은 표지처럼 본문이 아니다
    if (i === creditPage) continue
    const lines = pages[i] ?? []
    // 「이 책의 주인」 쪽은 그 쪽 그림째 뺀다(문단 · 그림 idx 가 함께 밀리지 않게 쪽 단위로)
    if (OWNER_PAGE.test(lines.join(' '))) continue
    const footnoted = lines.some((l) => FOOTNOTE.test(l))
    const kept = footnoted ? lines.filter((l) => !FOOTNOTE.test(l)).map((l) => l.replace(/(\p{L})\*/gu, '$1')) : lines
    const text = repairGluedWords(kept.join(' ').trim(), vocab)
    const art = pageArt(i)
    // 글도 그림도 없는 쪽 · 로고만 있는 쪽은 뺀다. 그림만 있는 쪽은 ' ' 자리표시(StoryWeaver 와 같은 계약 — 문단 idx == 쪽).
    if (!text && !art) continue
    if (art) illustrations.push({ idx: paragraphs.length, url: art.url, ...(text || art.alt ? { alt: text || art.alt! } : {}) })
    paragraphs.push(text || ' ')
  }
  if (!paragraphs.some((p) => p.trim())) throw new Error(`gdl: 본문 쪽 없음 — ${id}`)

  const coverCredits = (pages[creditPage] ?? []).join(' ')
  const credit = (role: string) => coverCredits.match(new RegExp(`${role}:\\s*(.+?)(?=\\s+(?:Author|Illustrator|Translator|Editor):|$)`, 'i'))?.[1]?.trim()
  const author =
    credit('Author') ??
    (epub.contributors
      .filter((c) => /author/i.test(c.role ?? ''))
      .map((c) => c.name)
      .join(', ') ||
      undefined)
  // 빈 칸(「Story Attribution: Other Credits: Images Attributions:」)은 빈 값 — 콜론 뒤 공백을 캡처 밖에서 먹으면
  // 뒤 칸 머리말 앞 공백이 사라져 lookahead 가 어긋나고 「Other Credits:」 글자가 값이 됐다(dogs-day 실측). 공백은 trim 으로.
  const storyAttribution = backText.match(/Story Attribution:([\s\S]*?)(?=\s+(?:Other Credits|Images? Attributions?|Illustration Attribution)\b|$)/i)?.[1]?.trim()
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

  // 출처 표기 — Play 「원작 그림책」·도서관이 책 끝에 보여 준다(없으면 Play 가 책을 내보내지 않는다).
  const publication_attribution: BookPublicationAttribution = {
    schema: 'vocaflow/book-attribution@1',
    credit: attribution,
    license: attributionLicenseName(license),
    changes: 'No changes to the text. Illustrations are stored by everyEN for display.',
    sources: [{ title: epub.title ?? item.title, url: item.postLink }],
    authors: splitNames(author),
    ...(credit('Translator') ? { translators: splitNames(credit('Translator')) } : {}),
    illustrators: splitNames(credit('Illustrator')),
    publisher,
    donors: [],
  }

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
    publication_attribution,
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
