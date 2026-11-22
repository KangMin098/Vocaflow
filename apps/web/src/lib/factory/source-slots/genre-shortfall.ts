// apps/web/src/lib/factory/source-slots/genre-shortfall.ts
//
// 자리표 갈래 차원(17:45 지시) — scripts/source-genre/_shortfall.mjs 의 셈을 TS 로 옮긴 것(같은 결과 · 시험이 두 쪽을 대 본다).
//   묶음(bundle) = 판정 값(mode · register)으로 가른 7갈래. 기출 쪽은 bundleOf 로, 원장 쪽은 지금 genre 를 보정 혼동표 비율로 나눈다.
//   필요(묶음) = 자리 필요량 × 기출 기준 그 유형의 묶음 비율(올림) · 모자람 = max(0, 필요 − 보유).
//   판정: 「충분」이라도 묶음 하나라도 보유 < 필요면 충분이 아니다(설계 글 유형은 써서 채움 · 그 밖은 읽어서 채움).

import type { SlotResult, SlotVerdict } from './definition'
import { WRITE_FIXED, WRITE_TYPES } from './definition'

export const BUNDLES = ['chart', 'practical', 'biography', 'narrative', 'news', 'essay', 'academic'] as const
export type Bundle = (typeof BUNDLES)[number]
export const BUNDLE_LABEL: Record<Bundle, string> = {
  chart: '도표', practical: '실용(안내·편지)', biography: '전기', narrative: '서사·이야기', news: '기사', essay: '에세이', academic: '학술',
}

/** 판정 값(mode, register) → 묶음. mode 가 없으면 null. register 가 없을 때 논증은 에세이 · 설명은 학술로 어림. */
export function bundleOf(mode: string | null | undefined, register: string | null | undefined): Bundle | null {
  if (mode == null) return null
  if (mode === 'chart') return 'chart'
  if (mode === 'practical' || register === 'notice') return 'practical'
  if (mode === 'biography') return 'biography'
  if (mode === 'narrative' || register === 'story') return 'narrative'
  if (register === 'news') return 'news'
  if (register === 'essay') return 'essay'
  if (register === 'academic') return 'academic'
  if (mode === 'argument') return 'essay'
  if (mode === 'exposition') return 'academic'
  return null
}

/** 보정 없을 때 원장 genre → 묶음(대응표 어림). other 는 null(= unknown). */
export const LEDGER_DEFAULT_BUNDLE: Readonly<Record<string, Bundle | null>> = {
  expository: 'academic', argumentative: 'essay', research_report: 'academic', news_report: 'news',
  narrative: 'narrative', biography: 'biography', letter_notice: 'practical', other: null,
}

/**
 * 보정 계수 — 원장 지금 genre → 표본 판정 묶음 수(혼동표).
 * 근거: scripts/source-genre/work/ledger-300-bundle-confusion.json(ledger-sample-compare --bundle-confusion · 원장 구간 표본 300 중 판정된 299 · 2026-11-22).
 * haveByBundle 이 이 비율로 원장 보유를 묶음에 나눈다(합 보존).
 */
export const BUNDLE_CONFUSION: Readonly<Record<string, Readonly<Partial<Record<Bundle, number>>>>> = {
  expository: { news: 53, essay: 26, academic: 51, narrative: 5, biography: 1 },
  argumentative: { academic: 9, news: 1, essay: 7 },
  biography: { biography: 8, academic: 1, news: 1, narrative: 2 },
  research_report: { news: 43, academic: 1 },
  news_report: { narrative: 13, news: 64 },
  other: { essay: 1 },
  narrative: { narrative: 11 },
  letter_notice: { practical: 1 },
}
export const BUNDLE_CONFUSION_SAMPLE = 299

export type BundleRatio = Record<Bundle, number>
/** 기출 갈래 행(묶음 행이면 n) → 유형(type_id)별 묶음 비율. 묶음이 없는(mode 없음) 문항은 분모에서 뺀다. */
export function baselineRatios(rows: ReadonlyArray<{ type_id: string | null; mode: string | null; register: string | null; n?: number | null }>): Record<string, { n: number; judged: number; ratio: BundleRatio }> {
  const by: Record<string, { n: number; judged: number; count: Partial<Record<Bundle, number>> }> = {}
  for (const r of rows) {
    if (!r.type_id) continue
    const w = Math.max(0, Number(r.n ?? 1) || 0)
    const t = (by[r.type_id] ??= { n: 0, judged: 0, count: {} })
    t.n += w
    const b = bundleOf(r.mode, r.register)
    if (!b) continue
    t.judged += w
    t.count[b] = (t.count[b] ?? 0) + w
  }
  return Object.fromEntries(Object.entries(by).map(([k, t]) => [k, {
    n: t.n, judged: t.judged,
    ratio: Object.fromEntries(BUNDLES.map((b) => [b, t.judged ? (t.count[b] ?? 0) / t.judged : 0])) as BundleRatio,
  }]))
}

export type BundleHave = Record<Bundle | 'unknown', number>
/** 지금 genre 별 보유 → 묶음별 보유. 혼동표 줄이 있으면 그 비율로(합 보존), 없으면 기본 대응. 둘 다 없으면 unknown. */
export function haveByBundle(haveByGenre: Readonly<Record<string, number>>, confusion: typeof BUNDLE_CONFUSION | null = BUNDLE_CONFUSION): BundleHave {
  const out = Object.fromEntries([...BUNDLES, 'unknown'].map((b) => [b, 0])) as BundleHave
  for (const [genre, n] of Object.entries(haveByGenre)) {
    const row = confusion?.[genre]
    const tot = row ? Object.values(row).reduce((s, v) => s + (v ?? 0), 0) : 0
    if (row && tot) { for (const [to, c] of Object.entries(row)) if (to in out) out[to as Bundle] += (n * (c ?? 0)) / tot; continue }
    out[LEDGER_DEFAULT_BUNDLE[genre] ?? 'unknown'] += n
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(v * 10) / 10])) as BundleHave
}

export interface BundleRow { bundle: Bundle; need: number | null; have: number; short: number | null }
/** 한 자리의 갈래별 표. needed 가 null(계획 미정)이거나 비율이 없으면 need · short 도 null. */
export function slotShortfall(p: { needed: number | null; ratio: BundleRatio | null; have: Partial<BundleHave> }): BundleRow[] {
  return BUNDLES.map((b) => {
    const need = p.needed == null || !p.ratio ? null : Math.ceil(p.needed * (p.ratio[b] ?? 0))
    const hv = p.have[b] ?? 0
    return { bundle: b, need, have: hv, short: need == null ? null : Math.max(0, Math.ceil(need - hv)) }
  })
}

export interface GenreCell {
  rows: BundleRow[]
  /** 기출 갈래에 맞는 보유 = Σ min(보유, 필요) — 필요가 없는 묶음의 보유는 세지 않는다 */
  matchedHave: number
  short: number
  /** 갈래 기준 판정 — 충분이어도 묶음 모자람이 있으면 충분이 아니다 */
  verdict: SlotVerdict
  /** 「학술 n · 에세이 n」(모자란 묶음만 · 큰 차례) · 없으면 null */
  gapText: string | null
}

/** 자리 판정 결과 + 그 자리 genre 보유 + 기출 비율 → 갈래 칸. 비율이 없으면(기출 대응 유형 없음) 판정은 그대로. */
export function genreCell(r: Pick<SlotResult, 'type' | 'needed' | 'verdict'>, haveByGenre: Readonly<Record<string, number>>, ratio: BundleRatio | null): GenreCell {
  const rows = slotShortfall({ needed: r.needed, ratio, have: haveByBundle(haveByGenre) })
  const matchedHave = Math.round(rows.reduce((s, x) => s + (x.need == null ? 0 : Math.min(x.have, x.need)), 0))
  const short = rows.reduce((s, x) => s + (x.short ?? 0), 0)
  const gaps = rows.filter((x) => (x.short ?? 0) > 0).sort((a, b) => (b.short ?? 0) - (a.short ?? 0))
  let verdict = r.verdict
  if (verdict === 'enough' && gaps.length) verdict = WRITE_FIXED.has(r.type) || WRITE_TYPES.has(r.type) ? 'write' : 'read'
  return { rows, matchedHave, short, verdict, gapText: gaps.length ? gaps.map((x) => `${BUNDLE_LABEL[x.bundle]} ${x.short!.toLocaleString()}`).join(' · ') : null }
}

/** RPC admin_source_slot_genre_counts 행(band · type('*' = 띠 전체) · genre · n) → 자리 열쇠 「band:type」 별 { genre: n }. */
export function genreCountsBySlot(rows: ReadonlyArray<{ band: string; type: string; genre: string | null; n: number }>): Map<string, Record<string, number>> {
  const m = new Map<string, Record<string, number>>()
  for (const r of rows) {
    const k = `${r.band}:${r.type}`
    const row = m.get(k) ?? {}
    const g = r.genre ?? 'other'
    row[g] = (row[g] ?? 0) + (Number(r.n) || 0)
    m.set(k, row)
  }
  return m
}
