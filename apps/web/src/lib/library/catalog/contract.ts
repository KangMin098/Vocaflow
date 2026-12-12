// apps/web/src/lib/library/catalog/contract.ts
//
// LCP 카탈로그 2단 공정(목록 확보 → 주문 처리)의 `library_seed_catalog.curation_meta` 키 계약.
// 설계: docs/proposals/lcp-sourcing-request.next2.md. 마이그레이션 없이 jsonb 키로 간다.
// 각 단계는 자기 키 하나만 read-modify-write 한다 — 기존 키(themes·age_band·genre_norm·synopsis_ko·
// est_cefr·est_basis·learning_value)와 다른 단계의 키를 덮지 않는다.

import type { RightsAxis, TerritoryStatus } from '../sourcing/rights'

/** catalog enrich — 인기 수치(스크립트) + 매력·대상·주의(에이전트 드레인) */
export interface CatalogValue {
  popularity?: {
    /** 소스 안 백분위 0–1 (높을수록 인기). 순위형 신호는 뒤집어 계산한다. */
    pct: number
    /** 원값 — 다운로드 수·순위·reads 등 */
    raw: number
    signal: 'pg_downloads' | 'se_subject_rank' | 'se_rank' | 'storyweaver_reads' | 'storyweaver_likes' | 'ol_ratings' | 'ol_want_to_read' | string
    as_of: string // YYYY-MM-DD
    /** 보조 신호(Open Library 등, 메타데이터만) */
    extra?: Record<string, number>
  }
  appeal?: string
  audience_fit?: { child: number; teen: number; adult: number }
  known_for?: Array<{ text: string; url: string }>
  cautions?: string[]
  /** 드레인이 채운 시각·주체 */
  drained_at?: string
  /** 작품이 아닌 행(공지·명단·빈 설명) — 내보내기·주문 후보에서 뺀다. 행은 지우지 않는다(⑨) */
  not_a_work?: { why: string; at: string }
}

/** catalog rights — rightsVerdict 사전 판정 */
export interface CatalogRights {
  us: RightsAxis
  kr: RightsAxis
  commercial: boolean | null
  derivatives: boolean | null
  verdict: 'pass' | 'hold' | 'reject'
  reasons: string[]
  evidence_urls: string[]
  author_death_year: number | null
  translator_death_year?: number | null
  decided_at: string
  // ── ⑧ 2축(2026-12-05) — 없으면 옛 판정(재실행 전) ──
  kr_status?: TerritoryStatus
  us_status?: TerritoryStatus
  /** kr_death_rule · origin_expired_us · license_cc · us_government_work · none */
  basis?: string
  /** global · kr_only(한국 PD·미국 보호/미상) — reject 면 null */
  territory?: 'global' | 'kr_only' | null
  /** 본국 만료 규칙(제3조 제4항)만으로 통과 — 공개 전 전문가 확인 */
  needs_legal_check?: boolean
  /** CC BY-SA — 개작본도 같은 라이선스 표시 */
  share_alike?: boolean
  /** PG 갱신 누락 근거 — 권리자 요청 시 내림 */
  takedown_on_request?: boolean
  /** 삽화가 사망 ≥1963·미상 → 본문만 */
  illustrations_excluded?: boolean
}

/** catalog dedupe — 작품 키 묶음 */
export interface CatalogWork {
  key: string
  /** 이 행이 대표 판본인가 */
  primary: boolean
  alternates: Array<{ source: string; source_id: string }>
  /** 이미 보유한 library_books.id (imported_book_id 또는 작품 키 일치) */
  owned_book_id: string | null
}

export interface CatalogCurationMeta {
  value?: CatalogValue
  rights?: CatalogRights
  work?: CatalogWork
  [legacy: string]: unknown
}

export const CATALOG_META_KEYS = ['value', 'rights', 'work'] as const
export type CatalogMetaKey = (typeof CATALOG_META_KEYS)[number]

/** 키 하나만 바꾼 새 curation_meta — 다른 키는 그대로 둔다. */
export function withMetaKey<K extends CatalogMetaKey>(
  meta: CatalogCurationMeta | null | undefined,
  key: K,
  value: CatalogCurationMeta[K],
): CatalogCurationMeta {
  return { ...(meta ?? {}), [key]: value }
}

/** 재실행 변경 0 판정 — jsonb 는 키 순서가 바뀌므로 정렬 비교한다. */
export function sameJson(a: unknown, b: unknown): boolean {
  return stable(a) === stable(b)
}
function stable(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null)
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']'
  const o = v as Record<string, unknown>
  return '{' + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + stable(o[k])).join(',') + '}'
}
