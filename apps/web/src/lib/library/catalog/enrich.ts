// apps/web/src/lib/library/catalog/enrich.ts
//
// catalog enrich 순수 로직 — 인기 백분위(스크립트)와 드레인 출력 검증·병합.
// 키 계약: ./contract.ts (curation_meta.value). 스크립트: scripts/lcp/sourcing/catalog/enrich.mjs

import { percentiles } from '../sourcing/score'
import { sameJson, withMetaKey, type CatalogCurationMeta, type CatalogValue } from './contract'

/** 신호 정의 — 우선순위 순. rank=true 면 낮을수록 인기(뒤집어 백분위). */
export interface SignalDef {
  key: string
  signal: string
  rank: boolean
}

/** curation_meta.harvest.signals 의 키 → 계약 신호명. 앞의 것이 우선. */
export const HARVEST_SIGNALS: SignalDef[] = [
  { key: 'downloads', signal: 'pg_downloads', rank: false },
  { key: 'reads', signal: 'storyweaver_reads', rank: false },
  { key: 'likes', signal: 'storyweaver_likes', rank: false },
  { key: 'subject_rank', signal: 'se_subject_rank', rank: true },
  { key: 'rank', signal: 'se_rank', rank: true },
  { key: 'ratings_count', signal: 'ol_ratings', rank: false },
  { key: 'want_to_read', signal: 'ol_want_to_read', rank: false },
]

export interface PopularityInput {
  id: string
  source: string
  popularity_rank: number | null
  curation_meta: CatalogCurationMeta | null
}

export interface RawSignal {
  raw: number
  signal: string
  rank: boolean
}

const SOURCE_PREFIX: Record<string, string> = { gutenberg: 'pg', standard_ebooks: 'se', storyweaver: 'storyweaver' }

/** 행 하나의 원신호 — harvest.signals 우선, 없으면 popularity_rank 컬럼(순위형). */
export function pickSignal(row: PopularityInput): RawSignal | null {
  const harvest = (row.curation_meta?.['harvest'] ?? null) as { signals?: Record<string, unknown> } | null
  const signals = harvest?.signals ?? {}
  for (const def of HARVEST_SIGNALS) {
    const v = signals[def.key]
    if (typeof v === 'number' && Number.isFinite(v)) return { raw: v, signal: def.signal, rank: def.rank }
  }
  if (typeof row.popularity_rank === 'number' && Number.isFinite(row.popularity_rank)) {
    // gutendex 수집기는 이 컬럼에 download_count 를 넣는다(순위 아님)
    if (row.source === 'gutenberg') return { raw: row.popularity_rank, signal: 'pg_downloads', rank: false }
    return { raw: row.popularity_rank, signal: `${SOURCE_PREFIX[row.source] ?? row.source}_rank`, rank: true }
  }
  return null
}

/**
 * 소스 × 신호 묶음 안 백분위. 순위형은 부호를 뒤집어 계산(낮은 순위 = 높은 pct).
 * 반환: id → popularity (신호가 없는 행은 빠진다).
 */
export function computePopularity(rows: PopularityInput[], asOf: string): Map<string, NonNullable<CatalogValue['popularity']>> {
  const groups = new Map<string, Array<{ id: string; s: RawSignal; extra?: Record<string, number> }>>()
  for (const row of rows) {
    const s = pickSignal(row)
    if (!s) continue
    const g = `${row.source}|${s.signal}`
    const prevExtra = row.curation_meta?.value?.popularity?.extra
    const list = groups.get(g) ?? []
    list.push({ id: row.id, s, ...(prevExtra ? { extra: prevExtra } : {}) })
    groups.set(g, list)
  }
  const out = new Map<string, NonNullable<CatalogValue['popularity']>>()
  for (const list of groups.values()) {
    const pcts = percentiles(list.map((x) => (x.s.rank ? -x.s.raw : x.s.raw)))
    list.forEach((x, i) => {
      const pct = pcts[i]
      if (pct == null) return
      out.set(x.id, {
        pct: Math.round(pct * 1000) / 1000,
        raw: x.s.raw,
        signal: x.s.signal,
        as_of: asOf,
        ...(x.extra ? { extra: x.extra } : {}),
      })
    })
  }
  return out
}

/**
 * popularity 만 갈아 끼운 새 curation_meta — 같으면 null(변경 없음).
 * as_of 만 다른 것은 변경으로 보지 않는다(재실행 변경 0).
 */
export function mergePopularity(
  meta: CatalogCurationMeta | null,
  pop: NonNullable<CatalogValue['popularity']>,
): CatalogCurationMeta | null {
  const prev = meta?.value?.popularity
  if (prev && sameJson({ ...prev, as_of: '' }, { ...pop, as_of: '' })) return null
  return withMetaKey(meta, 'value', { ...(meta?.value ?? {}), popularity: pop })
}

/** 드레인이 아직 안 채운 행인가 */
export function needsDrain(meta: CatalogCurationMeta | null): boolean {
  const v = meta?.value
  return !v?.appeal || !v.audience_fit || !Array.isArray(v.cautions)
}

export interface DrainOut {
  id: string
  appeal?: unknown
  audience_fit?: unknown
  known_for?: unknown
  cautions?: unknown
}

export type DrainSkip = 'no_id' | 'appeal_missing' | 'appeal_short' | 'appeal_not_korean' | 'appeal_long' | 'audience_fit_invalid' | 'cautions_invalid'

export const APPEAL_MIN = 15
export const APPEAL_MAX = 240
const HANGUL = /[가-힣]/g

export interface ValidDrain {
  appeal: string
  audience_fit: { child: number; teen: number; adult: number }
  cautions: string[]
  known_for?: Array<{ text: string; url: string }>
  /** 버려진 known_for 수(URL 없음·형식 오류) */
  known_for_dropped: number
}

/** 드레인 출력 한 항목 검증. 실패하면 사유. */
export function validateDrain(o: DrainOut): { ok: true; value: ValidDrain } | { ok: false; reason: DrainSkip } {
  if (!o || typeof o.id !== 'string' || !o.id) return { ok: false, reason: 'no_id' }
  if (typeof o.appeal !== 'string' || !o.appeal.trim()) return { ok: false, reason: 'appeal_missing' }
  const appeal = o.appeal.trim().replace(/\s+/g, ' ')
  if (appeal.length < APPEAL_MIN) return { ok: false, reason: 'appeal_short' }
  if (appeal.length > APPEAL_MAX) return { ok: false, reason: 'appeal_long' }
  if ((appeal.match(HANGUL)?.length ?? 0) < appeal.length * 0.3) return { ok: false, reason: 'appeal_not_korean' }
  const af = o.audience_fit as Record<string, unknown> | null
  const nums = ['child', 'teen', 'adult'].map((k) => (af && typeof af === 'object' ? af[k] : undefined))
  if (!nums.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1)) {
    return { ok: false, reason: 'audience_fit_invalid' }
  }
  if (!Array.isArray(o.cautions) || !o.cautions.every((c) => typeof c === 'string')) return { ok: false, reason: 'cautions_invalid' }
  const cautions = (o.cautions as string[]).map((c) => c.trim()).filter(Boolean)
  let dropped = 0
  const known: Array<{ text: string; url: string }> = []
  if (Array.isArray(o.known_for)) {
    for (const k of o.known_for as Array<Record<string, unknown>>) {
      const text = typeof k?.text === 'string' ? k.text.trim() : ''
      const url = typeof k?.url === 'string' ? k.url.trim() : ''
      if (text && /^https?:\/\/[^\s]+\.[^\s]+/.test(url)) known.push({ text, url })
      else dropped++
    }
  }
  const [child, teen, adult] = nums as number[]
  return {
    ok: true,
    value: {
      appeal,
      audience_fit: { child: child!, teen: teen!, adult: adult! },
      cautions,
      ...(known.length ? { known_for: known } : {}),
      known_for_dropped: dropped,
    },
  }
}

/**
 * 드레인 값을 value 키에 병합(popularity 등 기존 값 보존). 같으면 null.
 * drained_at 은 내용이 바뀔 때만 새로 찍는다.
 */
export function mergeDrain(meta: CatalogCurationMeta | null, d: ValidDrain, drainedAt: string): CatalogCurationMeta | null {
  const prev = meta?.value ?? {}
  const next: CatalogValue = { ...prev, appeal: d.appeal, audience_fit: d.audience_fit, cautions: d.cautions }
  if (d.known_for) next.known_for = d.known_for
  if (!d.known_for) delete next.known_for
  const strip = (v: CatalogValue) => ({ ...v, drained_at: undefined })
  if (sameJson(strip(prev), strip(next))) return null
  return withMetaKey(meta, 'value', { ...next, drained_at: drainedAt })
}
