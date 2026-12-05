// apps/web/src/lib/curriculum/readiness.ts
// 칸의 준비 상태와 카드 자료 해석 — 순수 함수. DB·시계를 읽지 않는다.
//
// 준비 상태(지시함 ⑥-1 · ①-9): 읽히는 도서 ≥ readable_books_min(기본 10) · 발행 글 ≥ published_articles_min(30)
// · 단어장 ≥ word_sets_min(5) 이면 「열림」, 셋 중 하나라도 0 보다 크면 「부분 열림」, 아니면 「준비 중」.
// ⚠️ 공급 실측(`curriculum_supply()`)을 못 읽었으면 「준비 중」 이다 — 0 으로 접지 않는다.

export type Readiness = 'open' | 'partial' | 'pending'

export const READINESS_LABEL: Record<Readiness, string> = {
  open: '열림',
  partial: '부분 열림',
  pending: '준비 중',
}

/**
 * 공개 화면(대문 · /for/* · /curriculum) 문구 — 「준비 중」 막다른 말 대신 지금 되는 곳을 가리킨다(6막 3차 #16).
 * 관리자 화면은 위 READINESS_LABEL 을 그대로 쓴다.
 */
export const PUBLIC_READINESS_LABEL: Record<Readiness, string> = {
  open: '열림',
  partial: '부분 열림',
  pending: '아직 자료 없음 — 아래 칸부터 읽을 수 있어요',
}

/** 공급 수를 못 읽었을 때 공개 화면 문구 — 「집계 준비 중」 대신. */
export const PUBLIC_SUPPLY_UNKNOWN = '자료 수를 못 읽었어요 — 서재에서 바로 찾아볼 수 있어요'

export interface ReadinessThresholds {
  readable_books_min: number
  published_articles_min: number
  word_sets_min: number
}

export const DEFAULT_THRESHOLDS: ReadinessThresholds = {
  readable_books_min: 10,
  published_articles_min: 30,
  word_sets_min: 5,
}

export const SUPPLY_ASSETS = ['book', 'article', 'word_set', 'comic', 'bank_item'] as const
export type SupplyAsset = (typeof SUPPLY_ASSETS)[number]

export const ASSET_LABEL: Record<SupplyAsset, string> = {
  book: '도서',
  article: '짧은 글',
  word_set: '단어장',
  comic: '만화',
  bank_item: '교재 문항',
}

export interface AssetCount {
  published: number
  candidates: number
}
export type RungSupply = Record<SupplyAsset, AssetCount>

function nonNegInt(v: unknown): number | null {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null
}

/** `readiness_thresholds` jsonb → 문턱. 키가 없거나 값이 이상하면 기본값. */
export function parseThresholds(raw: unknown): ReadinessThresholds {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  return {
    readable_books_min: nonNegInt(o['readable_books_min']) ?? DEFAULT_THRESHOLDS.readable_books_min,
    published_articles_min: nonNegInt(o['published_articles_min']) ?? DEFAULT_THRESHOLDS.published_articles_min,
    word_sets_min: nonNegInt(o['word_sets_min']) ?? DEFAULT_THRESHOLDS.word_sets_min,
  }
}

export function emptySupply(): RungSupply {
  return {
    book: { published: 0, candidates: 0 },
    article: { published: 0, candidates: 0 },
    word_set: { published: 0, candidates: 0 },
    comic: { published: 0, candidates: 0 },
    bank_item: { published: 0, candidates: 0 },
  }
}

/** `curriculum_supply()` 행들 → 칸별 공급. 칸 범위·자산 목록 밖의 행은 버린다. */
export function supplyByLevel(rows: readonly unknown[]): Map<number, RungSupply> {
  const out = new Map<number, RungSupply>()
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const r = row as Record<string, unknown>
    const level = nonNegInt(r['level'])
    const asset = r['asset']
    if (level === null || level > 11) continue
    if (typeof asset !== 'string' || !(SUPPLY_ASSETS as readonly string[]).includes(asset)) continue
    const s = out.get(level) ?? emptySupply()
    s[asset as SupplyAsset] = { published: nonNegInt(r['published']) ?? 0, candidates: nonNegInt(r['candidates']) ?? 0 }
    out.set(level, s)
  }
  return out
}

export function readinessOf(supply: RungSupply | null, t: ReadinessThresholds): Readiness {
  if (!supply) return 'pending'
  const books = supply.book.published
  const articles = supply.article.published
  const sets = supply.word_set.published
  if (books >= t.readable_books_min && articles >= t.published_articles_min && sets >= t.word_sets_min) return 'open'
  if (books > 0 || articles > 0 || sets > 0) return 'partial'
  return 'pending'
}

/** 문턱 대비 모자람(0~3) — 세 자산의 (1 - 보유/문턱) 합. 공급을 모르면 null. */
export function shortfall(supply: RungSupply | null, t: ReadinessThresholds): number | null {
  if (!supply) return null
  const part = (have: number, need: number) => (need <= 0 ? 0 : Math.max(0, 1 - have / need))
  return (
    part(supply.book.published, t.readable_books_min) +
    part(supply.article.published, t.published_articles_min) +
    part(supply.word_set.published, t.word_sets_min)
  )
}

/** 가장 모자란 칸 n 개 — 모자람이 큰 순, 같으면 낮은 칸 먼저. 공급을 모르면 빈 목록. */
export function mostLacking<T extends { level: number; supply: RungSupply | null; thresholds: ReadinessThresholds }>(
  rungs: readonly T[],
  n = 3,
): T[] {
  return rungs
    .map((r) => ({ r, s: shortfall(r.supply, r.thresholds) }))
    .filter((x): x is { r: T; s: number } => x.s !== null && x.s > 0)
    .sort((a, b) => b.s - a.s || a.r.level - b.r.level)
    .slice(0, n)
    .map((x) => x.r)
}

// ── 단계 카드 자료 ──────────────────────────────────────────────────

export const CAN_DO_AREAS = ['listening', 'speaking', 'reading', 'writing', 'vocabulary'] as const
export type CanDoArea = (typeof CAN_DO_AREAS)[number]
export const AREA_LABEL: Record<CanDoArea, string> = {
  listening: '듣기',
  speaking: '말하기',
  reading: '읽기',
  writing: '쓰기',
  vocabulary: '어휘',
}

export type CanDo =
  | { kind: 'list'; items: string[] }
  | { kind: 'areas'; areas: { area: CanDoArea; label: string; items: string[] }[] }

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim()) : []
}

/** `can_do`(문자열 배열) 또는 영역별 객체 → 카드 자료. 비어 있으면 빈 목록. */
export function parseCanDo(raw: unknown): CanDo {
  if (Array.isArray(raw)) return { kind: 'list', items: strings(raw) }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>
    const areas = CAN_DO_AREAS.map((area) => ({ area, label: AREA_LABEL[area], items: strings(o[area]) })).filter(
      (a) => a.items.length > 0,
    )
    return { kind: 'areas', areas }
  }
  return { kind: 'list', items: [] }
}

export function canDoIsEmpty(c: CanDo): boolean {
  return c.kind === 'list' ? c.items.length === 0 : c.areas.length === 0
}

export interface Graduation {
  criteria: string[]
  wordTarget: number | null
}

export function parseGraduation(raw: unknown): Graduation {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const wt = nonNegInt(o['word_target'])
  return { criteria: strings(o['criteria']), wordTarget: wt !== null && wt > 0 ? wt : null }
}
