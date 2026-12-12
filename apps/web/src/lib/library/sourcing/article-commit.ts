// apps/web/src/lib/library/sourcing/article-commit.ts
//
// LCP 소싱 기사형(kind=article) 적재 — 카탈로그 행 → library_articles(queued) 한 행.
//   설계 docs/proposals/lcp-sourcing-p3-articles.md · 마이그레이션 20261205150000(scp_wiki·open_textbook_library · attribution)
//   호출: scripts/lcp/sourcing/request.mjs commit(kind=article) — 이 파일은 순수 규칙 + 주입형 본문 수집만 갖는다.
// 원칙: 삽입만(source, source_id 가 이미 있으면 건너뜀 — 기존 ACP 행은 절대 고치지 않는다) ·
//   copyright_safe_in_kr 는 권리 판정 pass + 허용 라이선스일 때만 true · 보류(hold)는 적재하지 않는다.

import type { ArticleAttribution } from '@/lib/articles/attribution'
import { decodeEntities, type HttpGet } from '../seed-fetchers/http'
import { SCP_EXCLUDED_TAGS } from '../seed-fetchers/scp-wiki'
import type { SourcingRequest } from './request'
import { classifyLicense } from './rights'

/** 본문 수집기가 있는 기사 소스. 나머지(openstax·open_textbook_library·nasa·voa)는 적재 거부(사유 출력). */
export const ARTICLE_BODY_SOURCES = ['owid', 'simple_wikipedia', 'wikinews', 'scp_wiki', 'global_voices'] as const
export type ArticleBodySource = (typeof ARTICLE_BODY_SOURCES)[number]

/** 서버 요청 간격(ms) — 공개 페이지라도 소스마다 1.1초 이상 띄운다 */
export const ARTICLE_FETCH_SPACING_MS = 1100

/** 소스별 요청 간격 — Global Voices robots.txt 는 Crawl-delay: 10 */
export function articleFetchSpacingMs(source: string): number {
  return source === 'global_voices' ? 10_000 : ARTICLE_FETCH_SPACING_MS
}

/** SCP 는 공포 소재 — 대상이 teen·adult 인 주문에만 후보로 낸다(child·any 는 제외). */
export function scpAudienceAllowed(audience: SourcingRequest['audience']): boolean {
  return audience === 'teen' || audience === 'adult'
}

/** SCP 행의 청소년 부적합 태그(gore·adult·sexual·self_harm 계열) — 하나라도 있으면 그 사유 */
export function scpExcludedReason(subjects: readonly string[] | null | undefined): string | null {
  for (const t of subjects ?? []) {
    const r = SCP_EXCLUDED_TAGS[t.toLowerCase()]
    if (r) return r
  }
  return null
}

/** 주문 확인 단계 한 줄 경고 — SCP 가 하나라도 있으면 */
export function articleOrderWarnings(sources: readonly string[]): string[] {
  return sources.some((source) => source === 'scp_wiki' || source === 'scp_int')
    ? ['⚠ 공포 소재 — SCP 위키 글은 괴담·공포 설정을 다룬다(teen 이상 · gore/adult/sexual 태그 제외). 수업 전 내용을 확인할 것.']
    : []
}

export type ArticleLicenseClass = 'public_domain' | 'cc0' | 'cc_by' | 'cc_by_sa'

/** 라이선스 표기 → library_articles.license_class. NC·ND·불명은 null(적재 거부). */
export function articleLicenseClass(license: string | null | undefined): ArticleLicenseClass | null {
  switch (classifyLicense(license ?? null)) {
    case 'pd':
      return 'public_domain'
    case 'cc0':
      return 'cc0'
    case 'cc_by':
      return 'cc_by'
    case 'cc_by_sa':
      return 'cc_by_sa'
    default:
      return null
  }
}

/** 카탈로그 행에서 적재에 필요한 부분(library_seed_catalog SELECT 결과) */
export interface ArticleCatalogRow {
  source: string
  source_id: string
  title: string
  author: string | null
  subjects: string[] | null
  source_url: string | null
  curation_meta: {
    license?: string
    license_url?: string
    share_alike?: boolean
    scp_attributions?: Array<{ name: string; type?: string }>
    rights?: { verdict?: string; share_alike?: boolean; reasons?: string[] }
  } | null
}

/** 저자·기여자 — SCP 는 Crom 귀속(저자·번역 등), 나머지는 author 를 「;」로 나눈다 */
export function articleAuthors(row: ArticleCatalogRow): string[] {
  const attr = row.curation_meta?.scp_attributions
  if (Array.isArray(attr) && attr.length) return [...new Set(attr.map((a) => a.name).filter(Boolean))]
  return (row.author ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 출처 표시 jsonb. 본문은 원문에서 글자만 뽑아(이미지·표·서식 제거) 넣으므로 modified=true. */
export function buildArticleAttribution(row: ArticleCatalogRow): ArticleAttribution | null {
  const cm = row.curation_meta ?? {}
  if (!row.source_url || !cm.license) return null
  const sa = cm.share_alike === true || cm.rights?.share_alike === true
  return {
    source_url: row.source_url,
    authors: articleAuthors(row),
    license_name: cm.license,
    license_url: cm.license_url ?? null,
    modified: true,
    share_alike: sa,
    derived_license: sa ? cm.license : null,
  }
}

export type ArticlePlanItem =
  | { ok: true; source: ArticleBodySource; row: ArticleCatalogRow; licenseClass: ArticleLicenseClass; attribution: ArticleAttribution }
  | { ok: false; source: string; source_id: string; title: string; reason: string }

/** 적재 전 검사 — 이유가 있으면 거부(쓰기 없음). */
export function planArticleItem(row: ArticleCatalogRow, audience: SourcingRequest['audience']): ArticlePlanItem {
  const no = (reason: string): ArticlePlanItem => ({ ok: false, source: row.source, source_id: row.source_id, title: row.title, reason })
  if (!(ARTICLE_BODY_SOURCES as readonly string[]).includes(row.source)) return no('본문 수집기 없음(이 소스는 목록만)')
  const verdict = row.curation_meta?.rights?.verdict
  if (verdict !== 'pass') return no(`권리 판정 ${verdict ?? '없음'} — pass 만 적재`)
  if (row.source === 'scp_wiki') {
    if (!scpAudienceAllowed(audience)) return no(`SCP — 대상 ${audience} 주문에는 내지 않는다(teen·adult 만)`)
    const ex = scpExcludedReason(row.subjects)
    if (ex) return no(`SCP 제외 태그(${ex})`)
  }
  const licenseClass = articleLicenseClass(row.curation_meta?.license)
  if (!licenseClass) return no(`라이선스 ${row.curation_meta?.license ?? '없음'} — PD·CC0·CC BY·CC BY-SA 만`)
  const attribution = buildArticleAttribution(row)
  if (!attribution) return no('출처 표시 정보(원문 URL·라이선스) 없음')
  return { ok: true, source: row.source as ArticleBodySource, row, licenseClass, attribution }
}

/** library_articles INSERT 값 — status=queued(process-queue → ready → publish 정상 경로). */
export function buildArticleInsert(item: Extract<ArticlePlanItem, { ok: true }>, content: string) {
  const authors = item.attribution.authors
  return {
    source: item.source,
    source_id: item.row.source_id,
    source_url: item.row.source_url,
    title: item.row.title,
    author: authors.length ? authors.join(', ') : item.row.author,
    language: 'en',
    license: item.row.curation_meta?.license ?? '',
    license_class: item.licenseClass,
    // pass + 허용 라이선스만 여기까지 온다 — 그 외는 planArticleItem 이 거부
    copyright_safe_in_kr: true,
    content,
    status: 'queued' as const,
    register: item.source === 'scp_wiki' ? 'narrative' : null,
    attribution: item.attribution,
  }
}

// ── 본문 수집 ─────────────────────────────────────────────────────────

/** wikidot 페이지 HTML → 본문 글자. #page-content 만, 라이선스 상자·접힘 버튼·각주 링크·이미지 제거. */
export function extractScpBody(html: string): string {
  const start = html.indexOf('<div id="page-content">')
  if (start < 0) return ''
  let s = html.slice(start)
  const end = s.search(/<div class="page-tags"|<div id="page-info"|<div class="footer-wikiwalk-nav"/)
  if (end > 0) s = s.slice(0, end)
  s = s
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<div class="licensebox"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/gi, '')
    .replace(/<div class="collapsible-block-folded"[\s\S]*?<\/div>/gi, '')
    .replace(/<div class="collapsible-block-unfolded-link"[\s\S]*?<\/div>/gi, '')
    .replace(/<sup class="footnoteref">[\s\S]*?<\/sup>/gi, '')
    .replace(/<img[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
  return decodeEntities(s.replace(/&nbsp;/gi, ' '))
    .split(/\n{2,}/)
    .map((p) => p.replace(/[ \t\r\n]+/g, ' ').trim())
    // 평점 위젯(「rating: +11221+–x」)은 본문이 아니다
    .filter((p) => p !== '' && !/^rating:\s*[+-]?\d/i.test(p))
    .join('\n\n')
}

/** WordPress 본문 HTML → 문단 텍스트. 그림·캡션·삽입 위젯 제거. 순수 함수 — 테스트용 export. */
export function extractWpBody(html: string): string {
  const s = html
    .replace(/<(script|style|figure|iframe)[\s\S]*?<\/\1>/gi, '')
    .replace(/<div[^>]*class="[^"]*wp-caption[^"]*"[\s\S]*?<\/div>/gi, '')
    .replace(/<p[^>]*class="[^"]*wp-caption-text[^"]*"[\s\S]*?<\/p>/gi, '')
    .replace(/<img[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
  return decodeEntities(s.replace(/&nbsp;/gi, ' '))
    .split(/\n{2,}/)
    .map((p) => p.replace(/[ \t\r\n]+/g, ' ').trim())
    .filter((p) => p !== '')
    .join('\n\n')
}

/** robots.txt 의 `User-agent: *` 묶음이 path 를 막는가(Disallow 접두 일치만 — 단순 해석). */
export function robotsDisallows(robots: string, pathName: string): boolean {
  let star = false
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim()
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/)
    if (!m) continue
    const k = m[1]!.toLowerCase()
    const v = m[2]!.trim()
    if (k === 'user-agent') star = v === '*'
    else if (star && k === 'disallow' && v && pathName.startsWith(v)) return true
  }
  return false
}

export interface ArticleBodyDeps {
  get: HttpGet
  /** owid·simple_wikipedia·wikinews — library-pipeline 수집기(본문 content 를 돌려준다) */
  ingest: Record<Exclude<ArticleBodySource, 'scp_wiki' | 'global_voices'>, (input: string) => Promise<{ content: string }>>
}

/** 한 편의 본문. 짧거나 비면 throw(빈 본문을 넣지 않는다). */
export async function fetchArticleBody(item: Extract<ArticlePlanItem, { ok: true }>, deps: ArticleBodyDeps): Promise<string> {
  const url = item.row.source_url ?? ''
  let body: string
  if (item.source === 'scp_wiki') {
    const u = new URL(url)
    const robots = await deps.get(`${u.protocol}//${u.host}/robots.txt`, { accept: 'text/plain' })
    if (robots.status === 200 && robotsDisallows(robots.text, u.pathname)) throw new Error(`robots.txt 가 ${u.pathname} 을 막음`)
    const res = await deps.get(url, { accept: 'text/html' })
    if (res.status !== 200) throw new Error(`SCP HTTP ${res.status}`)
    body = extractScpBody(res.text)
  } else if (item.source === 'global_voices') {
    // WordPress REST(공개) — 글 번호 = source_id. 사진 캡션·「Originally published」 뒤붙이는 extractWpBody 가 뗀다
    const res = await deps.get(`https://globalvoices.org/wp-json/wp/v2/posts/${encodeURIComponent(item.row.source_id)}?_fields=id,content`, { accept: 'application/json' })
    if (res.status !== 200) throw new Error(`Global Voices HTTP ${res.status}`)
    const json = JSON.parse(res.text) as { content?: { rendered?: string } }
    body = extractWpBody(json.content?.rendered ?? '')
  } else {
    body = (await deps.ingest[item.source](url)).content
  }
  body = (body ?? '').trim()
  if (body.length < 200) throw new Error(`본문이 너무 짧음(${body.length}자)`)
  return body
}
