// packages/library-pipeline/src/ingest/african-storybook.ts
// LCP — African Storybook (africanstorybook.org) ingester — 그림책 한 권을 쪽 = 그림 + 글로.
//
// 경로(2026-12-13 실측):
//   POST https://www.africanstorybook.org/read/readbook.php  body `id=<id>&d=0&a=1` → 읽기 화면 HTML 조각.
//   (같은 주소 GET 은 빈 껍데기 — 쪽이 없다. 목록 수확기 harvest-picturebooks-lr-asb.mjs 와 같은 호출.)
//   div#storyReader 안 `<div class="swiper-slide">` 가 한 쪽씩:
//     1. 앞표지 — .cover-wrapper (background-image:url(illustrations/pages/<n>.png) · cover_title · cover_author · cover_artist)
//     2. 본문 쪽 — .page-image(background-image) + div#t-<n>.page-text-story(글, <br /> 줄바꿈). 그림만 있는 쪽도 있다.
//     3. 뒷표지 — .backcover_wrapper: 「You are free to … use the illustrations as long as you attribute」 안내,
//        backcover_title, 「Author - / Adaptation - / Translation - / Illustration - / Language - / Level -」 줄,
//        backcover_copyright(「© <권리자> <연도>」 · 「Creative Commons: Attribution 4.0」 · Source · Original source).
//   그림 주소는 사이트 루트 기준 상대 경로 → https://www.africanstorybook.org/ 로 절대화.
// 본문 = 본문 쪽 글 '\n\n' join(문단 idx == 쪽 순서, 그림만 있는 쪽은 ' ' 자리표시) — StoryWeaver 와 같은 계약.
// 라이선스: 뒷표지에서만 읽는다. 「Creative Commons: Attribution <버전>」 하나여야 하고, 그 안내가 그림까지 덮어야 한다.
//   NC·ND·SA·저작권 유보·다른 표기·표기 없음은 모두 throw(허용으로 채우지 않는다).
//   ⚠️ 「Attribution-Non Commercial 3.0」 처럼 띄어 쓴 NC 가 실제로 있다(id 2707) — 목록 수확기는 이를 CC BY 3.0 으로 읽었다.
// 글자: 제목·이름이 UTF-8 을 cp1252 로 잘못 읽은 뒤 엔티티로 굳힌 꼴(&acirc;&euro;&trade; = ’)이라 되돌린다.

import type { BookIllustration, BookPublicationAttribution, RawBook } from '../types'
import { assertPictureBookLicense, mentionsRestrictedTerms, tidyText } from './_picture-book'

export const ASB_ORIGIN = 'https://www.africanstorybook.org/'
export const ASB_READBOOK_URL = `${ASB_ORIGIN}read/readbook.php`
const UA = 'VocaflowLibrary/1.0 (picture-book ingest)'

export interface AfricanStorybookDeps {
  /** 읽기 화면 HTML 을 돌려준다(기본: readbook.php POST). */
  fetchHtml?: (id: string) => Promise<string>
  now?: () => Date
}

// ── 글자 ────────────────────────────────────────────────────────────────

// HTML 4 Latin-1 이름(U+00A0–U+00FF 순서)
const LATIN1_NAMES =
  'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'.split(
    ' ',
  )
const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  euro: '€',
  sbquo: '‚',
  fnof: 'ƒ',
  bdquo: '„',
  hellip: '…',
  dagger: '†',
  Dagger: '‡',
  circ: 'ˆ',
  permil: '‰',
  Scaron: 'Š',
  lsaquo: '‹',
  OElig: 'Œ',
  Zcaron: 'Ž',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  bull: '•',
  ndash: '–',
  mdash: '—',
  tilde: '˜',
  trade: '™',
  scaron: 'š',
  rsaquo: '›',
  oelig: 'œ',
  zcaron: 'ž',
  Yuml: 'Ÿ',
}
LATIN1_NAMES.forEach((n, i) => {
  NAMED[n] = String.fromCharCode(0xa0 + i)
})

/** HTML 엔티티 → 글자. 모르는 이름은 그대로 둔다(지우면 글이 조용히 빈다). */
export function asbDecodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[A-Za-z][A-Za-z0-9]*);/g, (m, body: string) => {
    if (body[0] === '#') {
      const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : Number(body.slice(1))
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m
    }
    return NAMED[body] ?? m
  })
}

// cp1252 0x80–0x9F 자리의 글자 → 바이트(미정의 81·8D·8F·90·9D 는 같은 값 제어문자로 통과)
const CP1252_HIGH = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ'
const CP1252_BYTE = new Map<string, number>([...CP1252_HIGH].map((c, i) => [c, 0x80 + i]))

/**
 * UTF-8 을 cp1252 로 읽어 생긴 깨진 글자(「Maá¹±odziâ€™s」)를 되돌린다.
 * 모든 글자가 cp1252 한 바이트로 돌아가고 그 바이트열이 **엄격한** UTF-8 일 때만 바꾼다 —
 * 정상 라틴 글자(「Bénin」)는 UTF-8 로 읽히지 않으므로 그대로 남는다.
 */
export function repairMojibake(s: string): string {
  if (!/[\u0080-ÿ]/.test(s)) return s.normalize('NFC')
  const bytes: number[] = []
  for (const ch of s) {
    const cp = ch.codePointAt(0)!
    if (cp < 0x80) bytes.push(cp)
    else if (CP1252_BYTE.has(ch)) bytes.push(CP1252_BYTE.get(ch)!)
    else if (cp >= 0xa0 && cp <= 0xff) bytes.push(cp)
    else return s.normalize('NFC')
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)).normalize('NFC')
  } catch {
    return s.normalize('NFC')
  }
}

/** HTML 조각 → 깨끗한 한 줄 글(태그 제거 · 엔티티 · 깨진 글자 복구 · 공백 정리). */
export function asbText(html: string): string {
  const t = html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')
  return tidyText(repairMojibake(asbDecodeEntities(t)))
}

// ── 쪽 해석 ─────────────────────────────────────────────────────────────

interface AsbSlide {
  kind: 'cover' | 'page' | 'back'
  html: string
}

function slidesOf(html: string): AsbSlide[] {
  const start = html.indexOf('id="storyReader"')
  if (start < 0) return []
  const endMark = html.indexOf('id="go-back"', start)
  const region = html.slice(start, endMark < 0 ? undefined : endMark)
  return region
    .split(/<div class="swiper-slide">/)
    .slice(1)
    .map((h) => ({
      kind: /class="cover-wrapper/.test(h) ? 'cover' : /class="backcover_wrapper/.test(h) ? 'back' : 'page',
      html: h,
    }))
}

function imageOf(html: string): string | null {
  const rel = html.match(/background-image:\s*url\(\s*['"]?([^'")]+?)['"]?\s*\)/i)?.[1]?.trim()
  if (!rel) return null
  try {
    const u = new URL(asbDecodeEntities(rel), ASB_ORIGIN)
    return /^https?:$/.test(u.protocol) ? u.href : null
  } catch {
    return null
  }
}

function classText(html: string, cls: string): string | null {
  const m = html.match(new RegExp(`<div[^>]*class="[^"]*\\b${cls}\\b[^"]*"[^>]*>([\\s\\S]*?)</div>`, 'i'))
  return m?.[1] != null ? asbText(m[1]) || null : null
}

const names = (v: string | undefined) =>
  (v ?? '')
    .split(/\s*,\s*|\s+and\s+|\s*&\s*/)
    .map((x) => x.trim())
    .filter(Boolean)

/** 뒷표지 「Role - value」 줄 → { Author: '…', Illustration: '…' } */
function backCredits(back: string): Record<string, string> {
  const block = back.match(/class="bookcover_author"[^>]*>([\s\S]*?)<\/div>/i)?.[1] ?? ''
  const out: Record<string, string> = {}
  for (const line of block.split(/<br\s*\/?>/i)) {
    const m = line.match(/<span[^>]*backcover_bold[^>]*>\s*([^<]+?)\s*-\s*<\/span>([\s\S]*)/i)
    if (!m) continue
    const value = asbText(m[2]!)
    if (value) out[asbText(m[1]!)] = value
  }
  return out
}

/** 뒷표지 권리 줄 → { copyright, licenseLine, source, originalSource } */
function backRights(back: string) {
  const block = back.match(/class="backcover_copyright"[^>]*>([\s\S]*?)<\/div>/i)?.[1] ?? ''
  const lines = block.split(/<br\s*\/?>/i).map(asbText).filter(Boolean)
  return {
    lines,
    copyright: lines.find((l) => l.startsWith('©')) ?? null,
    licenseLines: lines.filter((l) => /creative commons|licen[cs]e|public domain|rights reserved/i.test(l)),
    originalSource: lines.find((l) => /^Original source\b/i.test(l))?.replace(/^Original source\s*/i, '') || null,
  }
}

/**
 * 뒷표지 라이선스 → 'CC BY 4.0' 꼴. 「Creative Commons: Attribution <버전>」 정확히 하나일 때만.
 * 다른 조건이 붙거나(NC·ND·SA, 띄어쓰기 변형 포함) 여러 줄이 어긋나면 null.
 */
export function asbLicenseFromBack(backHtml: string): string | null {
  const { licenseLines } = backRights(backHtml)
  if (licenseLines.length !== 1) return null
  const m = licenseLines[0]!.match(/^Creative Commons:\s*Attribution\s+(\d(?:\.\d)?)\s*$/i)
  return m ? `CC BY ${m[1]}` : null
}

const RESTRICTED_EXTRA = /non[\s-]*commercial|no[\s-]*deriv|share[\s-]*alike|\bBY-(?:NC|ND|SA)\b/i

/**
 * 끝쪽 문답 부록(2026-12-19 실측 — Bohlale's adventure 마지막 쪽 「Questions 1. How many siblings does Bohlale have? 2. …」 ·
 * Let's Read·GDL 의 「Comprehension Questions」 「Answers:」 와 같은 꼴). 끝 3쪽 또는 뒤 1/4 안에서, 쪽 글 머리가 번호 목록일 때만.
 */
const ASB_TAIL_BACK = /^(?:(?:Comprehension |Discussion )?Questions?|Answers?|Think about it!?)\s*:?\s*1\s*[.)]/i
export function isAsbTailBackMatter(text: string, i: number, n: number): boolean {
  return i >= n - Math.max(3, Math.ceil(n / 4)) && ASB_TAIL_BACK.test(text.trim())
}

/** readbook.php HTML → RawBook. 순수 함수(고정 자료로 시험). */
export function asbRawBook(html: string, id: string, fetchedAt: Date): RawBook {
  const slides = slidesOf(html)
  const cover = slides.find((s) => s.kind === 'cover') ?? null
  const back = slides.find((s) => s.kind === 'back') ?? null
  if (slides.length === 0) throw new Error(`african_storybook: 읽기 화면에 쪽이 없다(비공개·삭제·승인 전) — ${id}`)
  if (!back) throw new Error(`african_storybook: 뒷표지 없음 — 라이선스를 읽을 수 없어 적재하지 않는다: ${id}`)

  // ── 권리: 뒷표지에서만, 허용으로 채우지 않는다 ──
  const backText = asbText(back.html)
  if (mentionsRestrictedTerms(backText) || RESTRICTED_EXTRA.test(backText)) {
    throw new Error(`african_storybook: 뒷표지가 NC·ND·SA·저작권 유보를 말한다 — 적재하지 않는다: ${id} (${backRights(back.html).licenseLines.join(' | ')})`)
  }
  const licenseLabel = asbLicenseFromBack(back.html)
  if (!licenseLabel) {
    throw new Error(`african_storybook: 뒷표지 라이선스를 읽지 못했다(없음·여럿·모르는 조건) — 검수 필요: ${id}`)
  }
  const license = assertPictureBookLicense('african_storybook', id, licenseLabel)
  // 그림까지 같은 조건인지 — 뒷표지 안내가 그림 사용을 명시해야 한다(없으면 그림 권리를 모른다).
  if (!/use the illustrations as long as you attribute/i.test(backText)) {
    throw new Error(`african_storybook: 뒷표지가 그림 사용 조건을 말하지 않는다 — 그림 권리 미확인: ${id}`)
  }

  const credits = backCredits(back.html)
  const language = credits['Language']
  if (!language || !/^English$/i.test(language)) {
    throw new Error(`african_storybook: 영어 판본이 아니다(${language ?? '언어 표기 없음'}) — ${id}`)
  }

  // ── 제목·이름 ──
  const title = classText(back.html, 'backcover_title') ?? (cover ? classText(cover.html, 'cover_title') : null)
  if (!title) throw new Error(`african_storybook: 제목 없음 — ${id}`)
  const authors = names(credits['Author'] ?? (cover ? classText(cover.html, 'cover_author') ?? undefined : undefined))
  if (authors.length === 0) throw new Error(`african_storybook: 글 작가 없음 — 출처를 만들 수 없다: ${id}`)
  const adapters = names(credits['Adaptation'])
  const translators = names(credits['Translation'])
  const illustrators = names(credits['Illustration'] ?? (cover ? classText(cover.html, 'cover_artist') ?? undefined : undefined))
  const rights = backRights(back.html)
  const holder = rights.copyright?.replace(/^©\s*/, '').replace(/[,.]?\s*\d{4}\s*$/, '').trim() || null

  // ── 본문 + 삽화: 표지·뒷표지 제외, 쪽 순서 그대로 · 끝쪽 문답 부록부터는 뺀다 ──
  const pages = slides.filter((s) => s.kind === 'page').map((s) => ({
    text: asbText(s.html.match(/<div[^>]*class="[^"]*\bpage-text-story\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1] ?? ''),
    img: imageOf(s.html),
  }))
  const firstText = pages.findIndex((p) => p.text)
  const tailBack = pages.findIndex((p, i) => i > firstText && isAsbTailBackMatter(p.text, i, pages.length))
  const paragraphs: string[] = []
  const illustrations: BookIllustration[] = []
  for (const { text, img } of tailBack < 0 ? pages : pages.slice(0, tailBack)) {
    if (!text && !img) continue
    const idx = paragraphs.length
    paragraphs.push(text || ' ') // 그림만 있는 쪽 — idx 정합 유지
    if (img) illustrations.push({ idx, url: img, ...(text ? { alt: text } : {}) })
  }
  // 글 없는 그림책(stage 0): 글은 한 쪽도 없지만 그림 쪽이 2쪽 이상이면 그림 쪽만으로 적재한다. 그 밖엔 멈춘다.
  const wordless = paragraphs.every((p) => !p.trim()) && illustrations.length >= 2
  if (!wordless && paragraphs.every((p) => !p.trim())) throw new Error(`african_storybook: 본문 글이 있는 쪽이 없다 — ${id}`)

  const cover_image_url = cover ? imageOf(cover.html) ?? undefined : undefined
  const source_url = `${ASB_READBOOK_URL}?id=${encodeURIComponent(id)}`

  // 줄거리 — 공유 버튼 sendFacebook(id, '<표지>', '<줄거리>')
  const summary = html.match(/sendFacebook\(\s*\d+\s*,\s*'[^']*'\s*,\s*'((?:[^'\\]|\\.)*)'\s*\)/)?.[1]
  const description = summary ? asbText(summary.replace(/\\(.)/g, '$1')) || undefined : undefined

  const credit = [
    title,
    `written by ${authors.join(', ')}`,
    ...(adapters.length ? [`adapted by ${adapters.join(', ')}`] : []),
    ...(translators.length ? [`translated by ${translators.join(', ')}`] : []),
    ...(illustrators.length ? [`illustrated by ${illustrators.join(', ')}`] : []),
    `language: ${language}`,
    ...(rights.copyright ? [rights.copyright] : []),
    `licensed under ${license}`,
    `African Storybook (${source_url})`,
  ].join(', ')

  const publication_attribution: BookPublicationAttribution = {
    schema: 'vocaflow/book-attribution@1',
    credit,
    license,
    illustrationLicense: license,
    changes: 'No changes to the text. Illustrations are stored by everyEN for display.',
    sources: [{ title, url: source_url }],
    authors,
    ...(translators.length ? { translators } : {}),
    illustrators,
    publisher: holder,
    donors: [],
  }

  return {
    source: 'african_storybook',
    source_id: id,
    source_url,
    title,
    author: authors.join(', '),
    language: 'en',
    license,
    ...(translators.length ? { translators } : {}),
    raw_content: paragraphs.join('\n\n'),
    fetched_at: fetchedAt,
    illustrations,
    ...(cover_image_url ? { cover_image_url } : {}),
    ...(description ? { description } : {}),
    attribution: credit,
    publication_attribution,
    ...(wordless ? { wordless: true } : {}),
  }
}

async function defaultFetchHtml(id: string): Promise<string> {
  const res = await fetch(ASB_READBOOK_URL, {
    method: 'POST',
    headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'text/html' },
    body: `id=${encodeURIComponent(id)}&d=0&a=1`,
  })
  if (!res.ok) throw new Error(`african_storybook: HTTP ${res.status} — readbook.php id=${id}`)
  return res.text()
}

/** African Storybook 그림책 1권. @param sourceId ASB 책 id(예: '20299') */
export async function ingestFromAfricanStorybook(sourceId: string, deps: AfricanStorybookDeps = {}): Promise<RawBook> {
  const id = sourceId.trim().replace(/^african_storybook:/, '')
  if (!/^\d+$/.test(id)) throw new Error(`african_storybook: 숫자 id 가 아니다 — ${sourceId}`)
  const html = await (deps.fetchHtml ?? defaultFetchHtml)(id)
  return asbRawBook(html, id, (deps.now ?? (() => new Date()))())
}
