// apps/web/src/lib/library/catalog/rights-apply.ts
//
// catalog rights — library_seed_catalog 행마다 rightsVerdict 를 미리 돌려 curation_meta.rights 를 만든다.
// 순수 함수(DB·네트워크·시계 없음 — now 주입). 실행기: scripts/lcp/sourcing/catalog/rights.mjs
//
// 입력 근거:
//   - 라이선스: curation_meta.license(행 표기) → 없으면 소스 정책 SOURCE_LICENSE. 책마다 다른 소스(pressbooks 등)
//     인데 행 표기도 없으면 reject 가 아니라 hold(개별 확인 대기).
//   - 저자 사망연도: author_death_year 열(사망연도 드레인 scripts/lcp/death-year --table seed_catalog 가 채운다).
//   - 번역자: curation_meta.death_year_evidence.translators(드레인 근거) → 없으면 SE 경로 기여자 조각(사망연도 미상).
//   - 번역 여부: classifyTranslationRights(packages/library-pipeline) — 번역 신호가 있으면 번역자 규칙 적용.
// 카탈로그 사전 판정의 기준: KR·US 시장, 상업·변경 이용. ⑧(2026-12-05)부터 BY-SA 는 조건부 pass(share_alike),
// 한국 PD·미국 보호(미상)는 territory=kr_only 로 pass. 본국(curation_meta.origin_country)·PG 갱신 누락 문구
// (curation_meta.pg_copyright_note)·삽화가(curation_meta.illustrators)를 2축 판정에 넘긴다.

import { nonEnglishHoldReason } from './language'
import { readLinkedBodyRightsRow } from './linked-body-rights'
import { classifyTranslationRights } from '@vocaflow/library-pipeline/translation-rights'
import { SOURCE_LICENSE, seTranslators } from '../sourcing/plan'
import type { AnySeedSource } from '../seed-fetchers/types'
import type { SourcingRights } from '../sourcing/request'
import { krFreeByDeath, rightsVerdict } from '../sourcing/rights'
import { sameJson, withMetaKey, type CatalogCurationMeta, type CatalogRights } from './contract'

export const CATALOG_RIGHTS_BASIS: SourcingRights = {
  market: ['KR', 'US'],
  commercial: true,
  derivatives: true,
  allowShareAlike: true,
  allowKrOnly: true,
}

/** PG 머리말·책 페이지의 「미국 저작권 갱신 없음」 문구 */
export function isPgNotRenewedNote(note: unknown): boolean {
  return typeof note === 'string' && /(not|no evidence[^.]{0,80})\s*renewed|renewal[^.]{0,40}not|did not uncover any evidence/i.test(note)
}

interface IllustratorMeta {
  name?: string
  death_year?: number | null
}

export const DEATH_YEAR_EVIDENCE_KEY = 'death_year_evidence'

export interface CatalogRightsRow {
  title?: string
  source: string
  source_id: string | null
  author: string | null
  author_death_year: number | null
  published_year: number | null
  source_url: string | null
  curation_meta: CatalogCurationMeta | null
  /** 원문 언어 — 'en' 이 아니면 hold(영어 학습 서가 후보 제외) */
  language?: string | null
}

interface EvidencePerson {
  name?: string
  death_year?: number | null
  evidence?: string[]
}
interface DeathYearEvidence {
  author?: { evidence?: string[]; persons?: EvidencePerson[] }
  translators?: EvidencePerson[]
  translator_death_year?: number | null
}

function readEvidence(meta: CatalogCurationMeta | null): DeathYearEvidence | null {
  const ev = meta?.[DEATH_YEAR_EVIDENCE_KEY]
  return ev && typeof ev === 'object' ? (ev as DeathYearEvidence) : null
}

function rowLicense(row: CatalogRightsRow): string | null {
  const own = row.curation_meta?.['license']
  if (typeof own === 'string' && own.trim()) return own
  return (SOURCE_LICENSE as Record<string, string | null | undefined>)[row.source] ?? null
}

/** 출판사·법인 이름(사람이 아님) — 「Chapman And Hall」「Ward Lock Co」「P. F. Collier And Son」「The Modern Library」 */
export function isCorporateName(name: string): boolean {
  return /\b(compan(y|ies)|co|sons?|ltd|inc|press|publishers?|library|society|paper|brentanos|chapman and hall|ward lock|vizetelly|routledge|unwin|lippincott|macmillan|scribners?|osgood|collier|dunne|neely|lauriat|rivington|parke)\b/i.test(
    name.replace(/&/g, ' and '),
  )
}

/**
 * 본문을 지금 받을 수 없는 소스 — 권리가 pass 여도 hold 로 내려 주문 후보에서 뺀다(적재 단계 실패 방지).
 * 인증 우회는 하지 않는다. 공개 경로가 생기거나 키가 들어오면 여기서 뺀다.
 */
export const SOURCE_ACCESS_HOLD: Readonly<Record<string, string>> = {
  storyweaver: '본문 접근 인증 필요(StoryWeaver /read 401) — 공개 경로 확보 전 후보 제외',
  bloom: 'Bloom API 키 필요(BLOOM_API_KEY) — 키 없이는 후보 제외',
}

function scheduledHoldReason(scheduled: unknown, now: Date): string | null {
  if (scheduled == null) return null
  const valid = typeof scheduled === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(scheduled)
    && Number.isFinite(Date.parse(scheduled + 'T00:00:00Z'))
    && new Date(scheduled + 'T00:00:00Z').toISOString().slice(0, 10) === scheduled
  if (!valid) return 'us_pd_from 날짜 근거 확인 전 보류'
  return now.toISOString().slice(0, 10) < scheduled ? 'us_pd_from=' + scheduled : null
}

/** 행 하나의 사전 권리 판정. decided_at 은 now. accessHold: 본문 접근이 막힌 소스 → 사유(기본 SOURCE_ACCESS_HOLD). */
export function computeCatalogRights(
  row: CatalogRightsRow,
  now: Date,
  accessHold: Readonly<Record<string, string>> = SOURCE_ACCESS_HOLD,
): CatalogRights {
  const linked = readLinkedBodyRightsRow(row)
  if (linked) {
    const computed = computeCatalogRights(linked, now, accessHold)
    const hold = scheduledHoldReason(row.curation_meta?.['us_pd_from'], now)
    const alternate: CatalogRights = computed.verdict !== 'reject' && hold
      ? { ...computed, verdict: 'hold', reasons: [...computed.reasons, hold] } : computed
    return { ...alternate, reasons: [...alternate.reasons, 'PG/FP의 정확히 일치하는 작품·저자 판본 본문으로 재판정'],
      evidence_urls: [...new Set([...alternate.evidence_urls, ...(row.source_url ? [row.source_url] : [])])] }
  }
  const base = dedicationRights(row, now) ?? computeLicenseRights(row, now)
  // Offline PG RDF distinguishes copyrighted deposits from U.S. public-domain editions.
  if (row.source === 'gutenberg' && row.curation_meta?.['pg_copyrighted'] === true) {
    return { ...base, verdict: 'reject', commercial: false, derivatives: false, territory: null,
      reasons: [...base.reasons, 'Project Gutenberg RDF: Copyrighted — 수집 대상 제외'] }
  }
  // A scheduled U.S. opening must never become a present-day pass through the KR death rule.
  // Keep this date gate separate from rights_hold_reason so an elapsed date can be reevaluated.
  const scheduledReason = scheduledHoldReason(row.curation_meta?.['us_pd_from'], now)
  if (base.verdict !== 'reject' && scheduledReason) {
    return { ...base, verdict: 'hold', reasons: [...base.reasons, scheduledReason] }
  }
  const licenseEvidence = row.curation_meta?.['license_evidence']
  const siteOnly = typeof licenseEvidence === 'string' && /사이트 수준만|site-level statement|checked on sample page/i.test(licenseEvidence)
  // 수확기가 개별 확인 전이라고 표시한 행(만화 권리 이견·표시 형식 미지원·본국 불명 등)
  const forced = row.curation_meta?.['rights_hold_reason'] ??
    (['open_newswire', 'backrooms_wiki', 'wanderers_library'].includes(row.source) && row.curation_meta?.['item_license_verified'] !== true
      ? (row.source === 'open_newswire' ? '발견용 색인 — 원 매체의 항목별 라이선스 확인 전 보류' : '위키 항목별 라이선스·별도 표기 확인 전 보류')
      : siteOnly ? '사이트·표본 수준 권리 근거만 있음 — 항목별 라이선스 확인 전 보류' : null)
  if (base.verdict !== 'reject' && typeof forced === 'string' && forced.trim()) {
    return { ...base, verdict: 'hold', reasons: [...base.reasons, forced] }
  }
  // 제휴 매체 전재 글(Global Voices partner_republish) — 사이트 라이선스가 그 글에 미치는지 불확실
  if (base.verdict === 'pass' && row.curation_meta?.['partner_republish'] === true) {
    return { ...base, verdict: 'hold', reasons: [...base.reasons, '제휴 매체 전재 글 — 원 매체 라이선스 확인 전 보류'] }
  }
  const notEnglish = nonEnglishHoldReason(row.language)
  if (notEnglish && base.verdict === 'pass') return { ...base, verdict: 'hold', reasons: [...base.reasons, notEnglish] }
  // StoryWeaver: 로그인 세션으로 그 책의 /read 뒷장 라이선스·출처를 직접 읽어 검증한 행만 접근 보류에서 뺀다
  // (scripts/lcp/sourcing/tools/verify-storyweaver-licenses.mjs 가 item_license_verified 를 쓴다).
  const swVerified = row.source === 'storyweaver' && row.curation_meta?.['item_license_verified'] === true
  const blocked = swVerified ? undefined : accessHold[row.source]
  if (blocked && base.verdict === 'pass') return { ...base, verdict: 'hold', reasons: [...base.reasons, blocked] }
  return base
}

/**
 * 저자의 공개 저작권 포기 선언(⑫ Zen Habits 등) — 라이선스 문서가 아니라 비공식 선언이라 법률 확인 표지를 단다.
 * curation_meta.author_pd_dedication = 선언 근거 URL.
 */
function dedicationRights(row: CatalogRightsRow, now: Date): CatalogRights | null {
  const url = row.curation_meta?.['author_pd_dedication']
  if (row.source !== 'zen_habits' || row.author !== 'Leo Babauta' || typeof url !== 'string' || !/^https:\/\/zenhabits\.net\/uncopyright\/?$/.test(url)) return null
  return {
    us: 'free',
    kr: 'free',
    commercial: true,
    derivatives: true,
    verdict: 'pass',
    reasons: ['저자 저작권 포기 선언(비공식) — 법률 확인 필요'],
    evidence_urls: [...new Set([row.source_url, url].filter((u): u is string => !!u))],
    author_death_year: row.author_death_year,
    decided_at: now.toISOString(),
    kr_status: 'pd',
    us_status: 'pd',
    basis: 'author_pd_dedication',
    territory: 'global',
    needs_legal_check: true,
    share_alike: false,
    takedown_on_request: true,
  }
}

const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Faded Page 상세 기여자 중 번역자(사망연도 드레인 전 — 미상) → 번역서 판정·번역자 규칙에 쓴다 */
function fadedPageTranslators(meta: CatalogCurationMeta | null): Array<{ name: string; death_year: number | null }> {
  const list = meta?.['faded_page_contributors']
  if (!Array.isArray(list)) return []
  return list
    .filter((c): c is { role: string; name: string } => !!c && typeof c === 'object' && /translat/i.test(String(c.role ?? '')) && typeof c.name === 'string')
    .map((c) => ({ name: c.name, death_year: null }))
}

function computeLicenseRights(row: CatalogRightsRow, now: Date): CatalogRights {
  const meta = row.curation_meta
  const ev = readEvidence(row.curation_meta)
  const evidenceUrls = new Set<string>()
  if (row.source_url) evidenceUrls.add(row.source_url)
  for (const p of ev?.author?.persons ?? []) for (const u of p.evidence ?? []) evidenceUrls.add(u)
  for (const t of ev?.translators ?? []) for (const u of t.evidence ?? []) evidenceUrls.add(u)

  const license = rowLicense(row)
  if (license == null) {
    return {
      us: 'unknown',
      kr: 'unknown',
      commercial: null,
      derivatives: null,
      verdict: 'hold',
      reasons: [`소스(${row.source}) 항목별 라이선스 없음 — 개별 확인 전 판정 보류`],
      evidence_urls: [...evidenceUrls],
      author_death_year: row.author_death_year,
      decided_at: now.toISOString(),
      kr_status: 'unknown',
      us_status: 'unknown',
      basis: 'none',
      territory: null,
      needs_legal_check: false,
      share_alike: false,
      takedown_on_request: false,
    }
  }

  const rawTranslators = ev?.translators?.length
    ? ev.translators.map((t) => ({ name: t.name ?? 'unknown', death_year: t.death_year ?? null }))
    : row.source === 'faded_page'
      ? fadedPageTranslators(meta)
      : seTranslators({ source: row.source as AnySeedSource, source_id: row.source_id ?? '' })
  // SE 기여자 조각에 출판사(법인)가 번역자로 잡히는 경우 — 법인 저작물은 「공표 후 70년」이라 사망연도 자리에
  // 공표연도를 쓴다. SE 는 미국에서 1930년 이전 공표된 판만 싣으므로 공표연도가 없으면 1930(상한)을 쓴다.
  const pubBound = row.published_year ?? (row.source === 'standard_ebooks' ? 1930 : null)
  const translators = rawTranslators.map((t) =>
    t.death_year == null && isCorporateName(t.name) && pubBound != null ? { ...t, death_year: pubBound } : t,
  )
  const translated =
    classifyTranslationRights(
      {
        source: row.source,
        source_id: row.source_id,
        author: row.author,
        translators: translators.map((t) => t.name),
        curation_metadata: row.curation_meta,
      },
      now.getUTCFullYear(),
    ).status !== 'original'

  const v = rightsVerdict(
    {
      license,
      author: row.author ? { name: row.author, deathYear: row.author_death_year } : null,
      translated,
      translators: translators.map((t) => ({ name: t.name, deathYear: t.death_year })),
      publishedYear: row.published_year ?? numOrNull(meta?.['first_published_year']) ?? (row.source === 'standard_ebooks' ? 1930 : null),
      originCountry: typeof meta?.['origin_country'] === 'string' ? (meta['origin_country'] as string) : null,
      usNotRenewed: isPgNotRenewedNote(meta?.['pg_copyright_note']) || meta?.['us_not_renewed'] === true,
    },
    CATALOG_RIGHTS_BASIS,
    now,
  )
  const illustrators = Array.isArray(meta?.['illustrators']) ? (meta['illustrators'] as IllustratorMeta[]) : []
  const illustrationsExcluded = illustrators.some((p) => krFreeByDeath(p?.death_year ?? null, now) !== 'free')
  const known = translators.filter((t) => t.death_year != null)
  const out: CatalogRights = {
    us: v.us,
    kr: v.kr,
    commercial: v.commercial,
    derivatives: v.derivatives,
    verdict: v.verdict,
    reasons: v.reasons,
    evidence_urls: [...evidenceUrls],
    author_death_year: row.author_death_year,
    decided_at: now.toISOString(),
    kr_status: v.kr_status,
    us_status: v.us_status,
    basis: v.basis,
    territory: v.territory,
    needs_legal_check: v.needs_legal_check,
    share_alike: v.share_alike,
    takedown_on_request: v.takedown_on_request,
  }
  if (illustrationsExcluded) out.illustrations_excluded = true
  if (translated) {
    out.translator_death_year =
      translators.length > 0 && known.length === translators.length ? Math.max(...known.map((t) => t.death_year as number)) : null
  }
  return out
}

/**
 * 재실행 판정 — 바뀐 게 없으면 null(쓰지 않는다). decided_at 만 다르면 같은 것으로 보고 옛 값을 유지한다.
 * 바뀌었으면 rights 키 하나만 바꾼 새 curation_meta.
 */
export function applyCatalogRights(meta: CatalogCurationMeta | null, next: CatalogRights): CatalogCurationMeta | null {
  const prev = meta?.rights
  if (prev && sameJson({ ...prev, decided_at: '' }, { ...next, decided_at: '' })) return null
  return withMetaKey(meta, 'rights', next)
}
