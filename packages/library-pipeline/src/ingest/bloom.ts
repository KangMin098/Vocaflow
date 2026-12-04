// packages/library-pipeline/src/ingest/bloom.ts
// LCP — Bloom Library ingester (책마다 라이선스가 다르다 · CC BY · CC0 만 적재).
//
// Bloom 대량 접근은 OPDS(Atom) 피드 + API 키다(키 없이 /v1/books → "Bulk catalog access is through our OPDS
// feed with an API key", 2026-12-04 확인). 키는 BLOOM_API_KEY(<email>:<key>, admin@bloomlibrary.org 에 요청).
// 키가 없으면 무엇이 필요한지 말하는 오류로 멈춘다 — 조용히 건너뛰지 않는다.
//   1. GET api.bloomlibrary.org/v1/opds?key=…&lang=en → <entry> 중 id 가 source_id 로 끝나는 것.
//   2. 그 entry 의 EPUB acquisition 링크 → EPUB. spine 쪽마다 한 문단.
//      판권·크레디트 쪽(Copyright · © · Creative Commons · licen[cs]e)은 본문에서 빼고 표기로 보관한다.
// ⚠️ 키가 없어 실제 피드로 검증하지 못했다(2026-12-04). 시험 자료는 OPDS 1.2 형식의 합성 자료다.

import type { RawBook } from '../types'
import { assertPictureBookLicense, decodeEntities, fetchBytes, mentionsRestrictedTerms, parseEpub, type EpubBook } from './_picture-book'

export const BLOOM_OPDS_URL = 'https://api.bloomlibrary.org/v1/opds'

export interface BloomEntry {
  id: string
  title: string
  author: string | null
  license: string | null
  epubUrl: string | null
  alternate: string | null
  cover: string | null
  summary: string | null
}

export interface BloomDeps {
  apiKey?: () => string | undefined
  getFeed?: (key: string) => Promise<string>
  fetchEpub?: (url: string) => Promise<EpubBook>
  now?: () => Date
}

function tag(xml: string, name: string): string | null {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
  return m?.[1] != null ? decodeEntities(m[1].trim()) : null
}

/** Bloom 라이선스 표기('cc-by' · 'cc-by-nc-sa' · 'cc0' · URL) → 'CC BY 4.0' 형식. */
export function bloomLicenseLabel(raw: string | null): string | null {
  if (!raw) return null
  const s = raw.trim().toLowerCase()
  if (/cc0|publicdomain\/zero/.test(s)) return 'CC0'
  const m = s.match(/(?:cc-|licenses\/)(by(?:-(?:nc|nd|sa))*)/)
  if (m?.[1]) return `CC ${m[1].toUpperCase()} 4.0`
  return raw.trim()
}

export function parseBloomEntries(xml: string): BloomEntry[] {
  const out: BloomEntry[] = []
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1]!
    const id = tag(e, 'id')
    const title = tag(e, 'title')
    if (!id || !title) continue
    const link = (rel: RegExp, type?: RegExp) =>
      [...e.matchAll(/<link\b[^>]*>/g)]
        .map((l) => l[0])
        .find((l) => rel.test(l.match(/\brel="([^"]+)"/)?.[1] ?? '') && (!type || type.test(l.match(/\btype="([^"]+)"/)?.[1] ?? '')))
        ?.match(/\bhref="([^"]+)"/)?.[1]
    const licenseRaw =
      tag(e, 'dcterms:license') ?? tag(e, 'rights') ?? e.match(/<link[^>]+rel="license"[^>]+href="([^"]+)"/)?.[1] ?? null
    out.push({
      id: id.replace(/^.*[/:]/, ''),
      title,
      author: e.match(/<author>\s*<name>([\s\S]*?)<\/name>/)?.[1]?.trim() ?? null,
      license: bloomLicenseLabel(licenseRaw),
      epubUrl: decodeEntities(link(/acquisition/, /epub/) ?? '') || null,
      alternate: decodeEntities(link(/^alternate$/) ?? '') || null,
      cover: decodeEntities(link(/opds-spec\.org\/image$/) ?? '') || null,
      summary: tag(e, 'summary'),
    })
  }
  return out
}

const LEGAL = /Copyright|©|Creative Commons|licen[cs]e|All rights reserved|bloomlibrary\.org/i

/** OPDS entry + 해석한 EPUB → RawBook. 순수 함수(고정 자료로 시험). */
export function bloomRawBook(entry: BloomEntry, epub: EpubBook, fetchedAt: Date): RawBook {
  const id = entry.id
  const license = assertPictureBookLicense('bloom', id, entry.license)
  const pageTexts = epub.pages.map((p) => p.join(' ').trim())
  const legal = pageTexts.filter((t) => LEGAL.test(t)).join(' ')
  if (mentionsRestrictedTerms(legal)) {
    throw new Error(`bloom: 책 안 표기가 NC·ND·저작권 유보를 말한다(피드 ${license}) — 검수 필요: ${id}`)
  }
  const title = epub.title ?? entry.title
  const paragraphs = pageTexts.filter((t) => t && !LEGAL.test(t) && t !== title)
  if (paragraphs.length === 0) throw new Error(`bloom: 본문 쪽 없음 — ${id}`)
  const sourceUrl = entry.alternate ?? `https://bloomlibrary.org/book/${id}`
  const author =
    entry.author ??
    (epub.contributors
      .filter((c) => /author|aut/i.test(c.role ?? ''))
      .map((c) => c.name)
      .join(', ') ||
      null)
  const attribution = [`“${title}”`, author ? `by ${author}` : null, legal || null, `Bloom Library (${sourceUrl}) — ${license}`]
    .filter(Boolean)
    .join('. ')
  const description = entry.summary ?? epub.description
  return {
    source: 'bloom',
    source_id: id,
    source_url: sourceUrl,
    title,
    ...(author ? { author } : {}),
    language: 'en',
    license,
    raw_content: paragraphs.join('\n\n'),
    fetched_at: fetchedAt,
    attribution,
    ...(entry.cover ? { cover_image_url: entry.cover } : {}),
    ...(description ? { description } : {}),
  }
}

async function defaultGetFeed(key: string): Promise<string> {
  const res = await fetch(`${BLOOM_OPDS_URL}?key=${encodeURIComponent(key)}&lang=en`, {
    headers: { Accept: 'application/atom+xml' },
  })
  if (!res.ok) throw new Error(`bloom OPDS HTTP ${res.status}`)
  return res.text()
}

/** Bloom 그림책 1권. @param sourceId OPDS entry id 의 끝 조각(시드 fetcher 의 source_id) */
export async function ingestFromBloom(sourceId: string, deps: BloomDeps = {}): Promise<RawBook> {
  const id = sourceId.trim().replace(/^bloom:/, '')
  if (!id) throw new Error('bloom: empty source_id')
  const key = (deps.apiKey ?? (() => process.env['BLOOM_API_KEY']))()
  if (!key) {
    throw new Error('bloom: BLOOM_API_KEY 미설정 — Bloom 책 본문은 OPDS API 키가 있어야 받는다(admin@bloomlibrary.org 에 요청, 형식 <email>:<key>)')
  }
  const entry = parseBloomEntries(await (deps.getFeed ?? defaultGetFeed)(key)).find((e) => e.id === id)
  if (!entry) throw new Error(`bloom: OPDS 피드에 없는 책 — ${id}`)
  assertPictureBookLicense('bloom', id, entry.license)
  if (!entry.epubUrl) throw new Error(`bloom: EPUB 링크 없음 — ${id}`)
  const epub = await (deps.fetchEpub ?? ((u: string) => fetchBytes(u).then(parseEpub)))(entry.epubUrl)
  return bloomRawBook(entry, epub, (deps.now ?? (() => new Date()))())
}
