// apps/web/src/lib/articles/rung-supply.ts
// 짧은 글 「읽히는 칸」별 ready·published 수와 칸당 발행 목표 대비 부족분 — 순수 함수만(지시함 ③-8).
// 집계의 출처는 RPC curriculum_supply() 의 article 행이다: published = 발행, candidates = ready(발행 전 검수 통과).

/** 칸당 발행 목표(편) — **초안**. 정해지면 이 상수 한 곳만 고친다. */
export const ARTICLE_RUNG_PUBLISH_TARGET_DRAFT = 100

export interface ArticleRungRow {
  level: number
  ready: number
  published: number
  /** 목표 − 발행(0 미만은 0). */
  shortfall: number
}

export interface ArticleRungSupply {
  rows: ArticleRungRow[]
  target: number
  totalReady: number
  totalPublished: number
  totalShortfall: number
}

function toCount(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  return null
}

/** curriculum_supply() 행에서 article 만 칸 0~11 로 모은다. 모양이 이상한 행은 건너뛴다(0 으로 채우지 않는다). */
export function articleRungSupply(rows: unknown, target = ARTICLE_RUNG_PUBLISH_TARGET_DRAFT): ArticleRungSupply {
  const byLevel = new Map<number, { ready: number; published: number }>()
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    const level = toCount(o.level)
    const published = toCount(o.published)
    const ready = toCount(o.candidates)
    if (o.asset !== 'article' || level == null || !Number.isInteger(level) || level < 0 || level > 11) continue
    if (published == null || ready == null) continue
    const cur = byLevel.get(level) ?? { ready: 0, published: 0 }
    cur.ready += ready
    cur.published += published
    byLevel.set(level, cur)
  }
  const out: ArticleRungRow[] = [...byLevel.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([level, v]) => ({ level, ready: v.ready, published: v.published, shortfall: Math.max(0, target - v.published) }))
  return {
    rows: out,
    target,
    totalReady: out.reduce((s, r) => s + r.ready, 0),
    totalPublished: out.reduce((s, r) => s + r.published, 0),
    totalShortfall: out.reduce((s, r) => s + r.shortfall, 0),
  }
}
