// packages/library-pipeline/src/ingest/_picture-book.ts
// LCP — 그림책 소스(GDL · Book Dash · Bloom) 공용 도구.
//   - 라이선스 게이트: 도서 적재는 CC BY · CC0 만(NC·ND·SA·모르는 조건은 오류로 멈춘다).
//   - EPUB(zip) 읽기: 의존성 없이 node:zlib 로 — 중앙 디렉터리만 해석한다.
//   - 표기(attribution) 보관: library_books.curation_metadata.attribution 에 키 하나만 더한다(덮지 않는다).

import type { RawBook } from '../types'
import { licenseClassOf, type LicenseClass } from '../ingest-article/_curation-spec'

/** 그림책 소스가 도서로 적재해도 되는 분류 — CC BY · CC0 만. */
const PICTURE_BOOK_LOADABLE: ReadonlySet<LicenseClass> = new Set(['cc0', 'cc_by'])

/**
 * 라이선스 표기를 확인한다. 없거나 CC BY·CC0 가 아니면 throw — 허용으로 채우지 않는다.
 * @returns 원 표기 그대로(덮지 않는다)
 */
/** 출처 표기(book-attribution@1)용 라이선스 이름 — 'CC-BY-4.0' 같은 목록 용어를 'CC BY 4.0' 으로 맞춘다. */
export function attributionLicenseName(license: string): string {
  const m = license.trim().match(/^CC[\s-]*(BY(?:[\s-]*SA)?)[\s-]*(\d\.\d)$/i)
  return m ? `CC ${m[1].toUpperCase().replace(/[\s-]+/, '-')} ${m[2]}` : license.trim()
}

/** 이름 목록 — 쉼표·and·& 로 나눈다. */
export function splitNames(value: string | null | undefined): string[] {
  return (value ?? '').split(/\s*(?:,|\band\b|&)\s*/i).map((s) => s.trim()).filter(Boolean)
}

export function assertPictureBookLicense(source: string, sourceId: string, license: string | null | undefined): string {
  const l = license?.trim()
  if (!l) throw new Error(`${source}: 라이선스 표기 없음 — 적재하지 않는다: ${sourceId}`)
  const cls = licenseClassOf(l)
  if (!PICTURE_BOOK_LOADABLE.has(cls)) {
    throw new Error(`${source}: 도서로 적재할 수 없는 라이선스(${l} · ${cls}) — CC BY·CC0 만: ${sourceId}`)
  }
  return l
}

/** 책 안의 문장이 NC·ND·저작권 유보를 말하면 true — 목록 라이선스와 본문 표기가 어긋나는 책을 거른다. */
export function mentionsRestrictedTerms(text: string): boolean {
  return /all rights reserved|non-?commercial|\bBY-NC\b|no ?deriv|\bBY-ND\b/i.test(text)
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&#39;': "'",
  '&#039;': "'",
  '&apos;': "'",
  '&quot;': '"',
  '&lt;': '<',
  '&gt;': '>',
  '&nbsp;': ' ',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&ldquo;': '“',
  '&rdquo;': '”',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
}

export function decodeEntities(s: string): string {
  return s.replace(/&#?\w+;/g, (m) => {
    const named = ENTITIES[m]
    if (named) return named
    const dec = m.match(/^&#(\d+);$/)
    if (dec?.[1]) return String.fromCodePoint(Number(dec[1]))
    const hex = m.match(/^&#x([0-9a-fA-F]+);$/)
    if (hex?.[1]) return String.fromCodePoint(parseInt(hex[1], 16))
    return ' '
  })
}

/** 소프트 하이픈·제로폭 문자 제거 + 공백 정리. 자간을 벌린 낱말(「s l o w l y」)은 붙인다. */
export function tidyText(s: string): string {
  const t = s
    .replace(/[\u00AD\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  // 한 글자(+문장부호) 토큰이 4개 이상 이어지면 자간을 벌린 강조 표기로 보고 붙인다
  // (「s l o w l y.」 → 「slowly.」). 원 낱말 경계는 모르므로 글자만 붙인다. 3개 이하는 「I a A」 같은 정상 문장일 수 있다.
  const tokens = t.split(' ')
  const single = (w: string) => /^\p{P}*\p{L}\p{P}*$|^\p{P}+$/u.test(w) && (w.match(/\p{L}/gu)?.length ?? 0) <= 1
  const out: string[] = []
  for (let i = 0; i < tokens.length; ) {
    let j = i
    while (j < tokens.length && single(tokens[j]!)) j++
    const letters = tokens.slice(i, j).filter((w) => /\p{L}/u.test(w)).length
    if (letters >= 4) {
      out.push(tokens.slice(i, j).join(''))
      i = j
    } else {
      out.push(tokens[i]!)
      i++
    }
  }
  return out.join(' ')
}

/**
 * 원천 글에 이미 들어 있는 숫자 쪼개짐을 잇는다 — Let's Read API 쪽 글 자체가 「20 17」 「10 4s atellites」
 * 「35 0y ears」 로 온다(2026-12-13 API 원 응답 실측 — 조각 이어붙이기가 아니라 원문 손상).
 *   1) 연도: 「19 18」 「20 06」 → 1918 · 2006(앞 두 자리 10~20 · 뒤 두 자리, 앞뒤가 숫자·콜론이 아닐 때만).
 *   2) 경계 밀림: 「10 4s atellites」 → 「104 satellites」(두 자리 이상 수 + 한 자리 숫자에 붙은 소문자 한 글자 + 소문자 낱말).
 * 서수(4th)·단위(10 4kg)처럼 글자가 둘 이상 붙은 경우는 건드리지 않는다.
 */
export function repairSplitNumbers(s: string): string {
  return s
    // 수 세기(「17 18 19 20」)는 앞뒤에 다른 수가 붙어 있으므로 건드리지 않는다
    .replace(/(?<!\d[ ,:.]*|[:.])\b(1\d|20) (\d{2})\b(?![ ,]*\d|:)/g, '$1$2')
    .replace(/(?<![\d:.,])\b(\d{2,}) (\d)([a-z]) ([a-z]{2,})\b/g, '$1$2 $3$4')
}

/** xhtml 조각 → 문단 배열(블록 태그 경계에서 나눈다). */
export function htmlToParagraphs(html: string): string[] {
  const t = html
    // DOCTYPE 내부 부분집합(<!DOCTYPE html[<!ENTITY nbsp …>]>)이 「]>」 로 남지 않게 통째로
    .replace(/<!DOCTYPE[^[>]*(?:\[[\s\S]*?\])?\s*>/gi, ' ')
    .replace(/<\?[\s\S]*?\?>/g, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(?:p|div|h[1-6]|li|section)>|<br\s*\/?>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
  return decodeEntities(t)
    .split(/\n\s*\n/)
    .map(tidyText)
    .filter(Boolean)
}

// ── ZIP / EPUB ─────────────────────────────────────────────────────────

/**
 * zip 의 파일들을 이름 → 바이트로. 저장(0)·deflate(8)만 지원(EPUB 은 이 둘뿐).
 * 중앙 디렉터리를 먼저 읽고, 끝 레코드가 잘렸으면 로컬 헤더를 앞에서부터 걷는다 —
 * GDL epub-generator 는 Content-Length 를 5바이트 짧게 보내 undici fetch 가 끝 레코드를 잘라 받는다(2026-12-04 실측).
 */
export async function readZip(buf: Uint8Array): Promise<Map<string, Uint8Array>> {
  const { inflateRawSync } = await import('node:zlib')
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  const dec = new TextDecoder()
  const out = new Map<string, Uint8Array>()
  const put = (name: string, method: number, data: Uint8Array) => {
    if (name.endsWith('/')) return
    if (method === 0) out.set(name, data)
    else if (method === 8) out.set(name, new Uint8Array(inflateRawSync(data)))
    else throw new Error(`zip: 지원하지 않는 압축(${method}) — ${name}`)
  }
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd >= 0) {
    const count = dv.getUint16(eocd + 10, true)
    let p = dv.getUint32(eocd + 16, true)
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip: 중앙 디렉터리 손상')
      const method = dv.getUint16(p + 10, true)
      const size = dv.getUint32(p + 20, true)
      const nameLen = dv.getUint16(p + 28, true)
      const extraLen = dv.getUint16(p + 30, true)
      const commentLen = dv.getUint16(p + 32, true)
      const local = dv.getUint32(p + 42, true)
      const name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen))
      p += 46 + nameLen + extraLen + commentLen
      const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true)
      put(name, method, buf.subarray(start, start + size))
    }
    return out
  }
  // 폴백 — 로컬 헤더 순회(데이터 기술자(flag bit 3)를 쓰는 zip 은 크기를 몰라 멈춘다)
  let p = 0
  while (p + 30 <= buf.length && dv.getUint32(p, true) === 0x04034b50) {
    const flags = dv.getUint16(p + 6, true)
    const method = dv.getUint16(p + 8, true)
    const size = dv.getUint32(p + 18, true)
    const nameLen = dv.getUint16(p + 26, true)
    const extraLen = dv.getUint16(p + 28, true)
    if (flags & 0x08) throw new Error('zip: 끝 레코드 없음 + 데이터 기술자 사용 — 읽을 수 없다')
    const name = dec.decode(buf.subarray(p + 30, p + 30 + nameLen))
    const start = p + 30 + nameLen + extraLen
    if (start + size > buf.length) throw new Error(`zip: 잘린 파일 — ${name}`)
    put(name, method, buf.subarray(start, start + size))
    p = start + size
  }
  if (out.size === 0) throw new Error('zip: 끝 레코드·로컬 헤더 없음 — zip 이 아니다')
  return out
}

export interface EpubContributor {
  name: string
  role: string | null
}

/** 쪽 xhtml 의 <img> — path 는 zip 안 경로(쪽 파일 기준으로 풀었다). */
export interface EpubImageRef {
  path: string
  alt: string | null
}

export interface EpubBook {
  title: string | null
  description: string | null
  publisher: string | null
  contributors: EpubContributor[]
  /** spine 순서의 페이지별 문단 */
  pages: string[][]
  /** spine 순서의 페이지별 <img>(pages 와 같은 길이). 없으면 삽화를 모른다. */
  pageImages?: EpubImageRef[][]
  /** OPF 가 표지(properties="cover-image")로 지정한 그림의 zip 경로 */
  coverImagePath?: string | null
  /** zip 안 그림 바이트(경로 → 바이트) — parseEpub 만 채운다(텍스트 고정 자료에는 없다). */
  images?: ReadonlyMap<string, Uint8Array>
}

function pageImageRefs(html: string, pagePath: string): EpubImageRef[] {
  const out: EpubImageRef[] = []
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const src = m[0].match(/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i)
    const href = src?.[1] ?? src?.[2]
    // 바깥 주소·data: 는 zip 항목이 아니다
    if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue
    const alt = m[0].match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
    const altText = tidyText(decodeEntities(alt?.[1] ?? alt?.[2] ?? ''))
    out.push({ path: resolvePath(pagePath, href), alt: altText || null })
  }
  return out
}

function xmlTag(xml: string, name: string): string | null {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
  return m?.[1] != null ? tidyText(decodeEntities(m[1].replace(/<[^>]+>/g, ' '))) || null : null
}

function resolvePath(base: string, href: string): string {
  const parts = base.split('/').slice(0, -1)
  for (const seg of decodeURIComponent(href.split('#')[0]!).split('/')) {
    if (seg === '..') parts.pop()
    else if (seg && seg !== '.') parts.push(seg)
  }
  return parts.join('/')
}

/** 텍스트 파일 묶음(이름 → 내용)에서 EPUB 를 해석한다 — 고정 자료로 시험하기 위해 zip 과 분리. */
export function parseEpubFiles(files: ReadonlyMap<string, string>): EpubBook {
  const container = files.get('META-INF/container.xml')
  const opfPath = container?.match(/full-path="([^"]+)"/)?.[1]
  if (!opfPath) throw new Error('epub: container.xml 에 rootfile 없음')
  const opf = files.get(opfPath)
  if (!opf) throw new Error(`epub: ${opfPath} 없음`)
  const manifest = new Map<string, string>()
  for (const m of opf.matchAll(/<item\b[^>]*>/g)) {
    const id = m[0].match(/\bid="([^"]+)"/)?.[1]
    const href = m[0].match(/\bhref="([^"]+)"/)?.[1]
    if (id && href) manifest.set(id, resolvePath(opfPath, href))
  }
  const roles = new Map<string, string>()
  for (const m of opf.matchAll(/<meta[^>]*refines="#([^"]+)"[^>]*property="role"[^>]*>([^<]*)<\/meta>/g)) {
    roles.set(m[1]!, m[2]!.trim())
  }
  const contributors: EpubContributor[] = []
  for (const m of opf.matchAll(/<dc:(?:creator|contributor)(?:\s+id="([^"]+)")?[^>]*>([\s\S]*?)<\/dc:(?:creator|contributor)>/g)) {
    const name = tidyText(decodeEntities(m[2]!))
    if (name) contributors.push({ name, role: (m[1] && roles.get(m[1])) || null })
  }
  const pages: string[][] = []
  const pageImages: EpubImageRef[][] = []
  const navIds = new Set(
    [...opf.matchAll(/<item\b[^>]*>/g)]
      .map((m) => m[0])
      .filter((t) => /\bproperties="[^"]*\bnav\b/.test(t))
      .map((t) => t.match(/\bid="([^"]+)"/)?.[1]),
  )
  for (const m of opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"[^>]*>/g)) {
    // 목차(nav · linear="no")는 책 쪽이 아니다 — 옛 GDL 정적 EPUB 은 spine 첫 항목이 목차라 표지가 본문으로 밀렸다(2026-12-13 실측)
    if (navIds.has(m[1]!) || /\blinear="no"/.test(m[0])) continue
    const path = manifest.get(m[1]!)
    const html = path ? files.get(path) : undefined
    if (html != null && path) {
      pages.push(htmlToParagraphs(html))
      pageImages.push(pageImageRefs(html, path))
    }
  }
  const coverItem = [...opf.matchAll(/<item\b[^>]*>/g)].map((m) => m[0]).find((t) => /\bproperties="[^"]*\bcover-image\b/.test(t))
  const coverHref = coverItem?.match(/\bhref="([^"]+)"/)?.[1]
  return {
    title: xmlTag(opf, 'dc:title'),
    description: xmlTag(opf, 'dc:description'),
    publisher: xmlTag(opf, 'dc:publisher'),
    contributors,
    pages,
    pageImages,
    coverImagePath: coverHref ? resolvePath(opfPath, coverHref) : null,
  }
}

/** EPUB 바이트 → EpubBook. 텍스트(xml·xhtml·opf)는 해석하고, 그림(jpg·png·webp·gif)은 바이트로 둔다. */
export async function parseEpub(buf: Uint8Array): Promise<EpubBook> {
  const zip = await readZip(buf)
  const dec = new TextDecoder()
  const files = new Map<string, string>()
  const images = new Map<string, Uint8Array>()
  for (const [name, data] of zip) {
    if (/\.(?:xml|opf|x?html?|ncx)$/i.test(name)) files.set(name, dec.decode(data))
    else if (/\.(?:jpe?g|png|webp|gif)$/i.test(name)) images.set(name, data)
  }
  return { ...parseEpubFiles(files), images }
}

// ── 표기 보관 ──────────────────────────────────────────────────────────

/**
 * curation_metadata 에 attribution · publication_attribution 키만 더한 새 객체. 둘 다 없으면 null(쓰지 않는다).
 * 기존 키는 그대로 둔다(통째로 덮으면 다른 단계가 쓴 값이 날아간다).
 */
export function mergeAttributionMetadata(existing: unknown, raw: RawBook): Record<string, unknown> | null {
  if (!raw.attribution && !raw.publication_attribution) return null
  const base = existing && typeof existing === 'object' && !Array.isArray(existing) ? (existing as Record<string, unknown>) : {}
  return {
    ...base,
    ...(raw.attribution
      ? {
          attribution: {
            text: raw.attribution,
            license: raw.license,
            source: raw.source,
            source_url: raw.source_url,
            fetched_at: raw.fetched_at.toISOString(),
          },
        }
      : {}),
    ...(raw.publication_attribution ? { publication_attribution: raw.publication_attribution } : {}),
  }
}

/** 이진 GET — 상태 오류는 throw. */
export async function fetchBytes(url: string, headers: Record<string, string> = {}): Promise<Uint8Array> {
  const res = await fetch(url, { headers })
  if (!res.ok) throw new Error(`HTTP ${res.status} — ${url}`)
  return new Uint8Array(await res.arrayBuffer())
}
