// apps/web/src/lib/library/readable-level.ts
// 「읽히는 칸」 정의의 단일 출처 — 그 칸에 서면 낱말의 95%(편한 칸 98%)를 안다.
// lexical_coverage = { "1": 누적%, …, "10": 누적% } (DB readable_from_cov 와 같은 정의)

export const READABLE_THRESHOLD = 95
export const COMFORTABLE_THRESHOLD = 98

export type LexicalCoverage = Record<string, number> | null | undefined

export function firstLevelReaching(cov: LexicalCoverage, threshold: number): number | null {
  if (!cov) return null
  for (let g = 1; g <= 10; g++) {
    const v = cov[String(g)]
    if (typeof v === 'number' && v >= threshold) return g
  }
  return null
}

export function readableFromV(cov: LexicalCoverage): number | null {
  return firstLevelReaching(cov, READABLE_THRESHOLD)
}

export function comfortableFromV(cov: LexicalCoverage): number | null {
  return firstLevelReaching(cov, COMFORTABLE_THRESHOLD)
}

/** 학습자 칸에서의 누적 커버리지(%). V0 은 0, V11 이상은 V10 값. */
export function coverageAt(cov: LexicalCoverage, learnerV: number): number | null {
  if (!cov) return null
  if (learnerV <= 0) return 0
  const v = cov[String(Math.min(learnerV, 10))]
  return typeof v === 'number' ? v : null
}

export type ReadableFit = 'comfortable' | 'readable' | 'stretch' | 'hard' | 'unknown'

/** stretch = 95% 미만이지만 90% 이상(한 칸 위 도전) */
export const STRETCH_THRESHOLD = 90

export function judgeReadable(
  cov: LexicalCoverage,
  learnerV: number | null,
): { fit: ReadableFit; coverage: number | null; readableFromV: number | null; comfortableFromV: number | null } {
  const r = readableFromV(cov)
  const c = comfortableFromV(cov)
  const coverage = learnerV == null ? null : coverageAt(cov, learnerV)
  let fit: ReadableFit = 'unknown'
  if (coverage != null) {
    if (coverage >= COMFORTABLE_THRESHOLD) fit = 'comfortable'
    else if (coverage >= READABLE_THRESHOLD) fit = 'readable'
    else if (coverage >= STRETCH_THRESHOLD) fit = 'stretch'
    else fit = 'hard'
  }
  return { fit, coverage, readableFromV: r, comfortableFromV: c }
}

/** 저장된 readable_from_v 만 있을 때(커버리지 jsonb 를 안 읽는 목록) 칸 차이로 판정 */
export function judgeByReadableLevel(readableV: number | null, learnerV: number | null): ReadableFit {
  if (readableV == null || learnerV == null) return 'unknown'
  if (learnerV >= readableV + 1) return 'comfortable'
  if (learnerV >= readableV) return 'readable'
  if (learnerV === readableV - 1) return 'stretch'
  return 'hard'
}

// ── 그림책의 자(2026-12-05 검수 판정 A) ─────────────────────────────
// 짧은 그림책은 낱말 하나가 1~5%p 라 95% 자가 성립하지 않는다. 그림책 읽히는 칸 =
//   ① 명사·의성어를 뺀 낱말의 커버리지 ≥ 95% 이고
//   ② 그 칸에서 모르는 낱말 종류 수 ≤ 5 이고 전부 명사·의성어(그림이 받쳐 줌)인 가장 낮은 칸.
// 품사를 모르면 「명사 아님」으로 센다(보수적). SQL 짝: compute_book_readable_picture.

export type ReadableMethod = 'coverage95' | 'picture_book'

export const PICTURE_BOOK_MAX_WORDS = 600
export const PICTURE_BOOK_MAX_NEW_WORDS = 5
export const PICTURE_BOOK_SOURCES = ['storyweaver', 'book_dash', 'gdl'] as const
/** 칸 범위 — V0(아무것도 모름)부터 V11 까지 */
export const MIN_RUNG = 0
export const MAX_RUNG = 11

export interface PictureBookCriteriaInput {
  source?: string | null
  isPictureBook?: boolean | null
  wordCount?: number | null
}

/** 그림책 자 대상인가 — 출처나 형식이 그림책이고 본문 600낱말 미만 */
export function isPictureBook(input: PictureBookCriteriaInput): boolean {
  const byForm =
    input.isPictureBook === true ||
    (input.source != null && (PICTURE_BOOK_SOURCES as readonly string[]).includes(input.source))
  return byForm && typeof input.wordCount === 'number' && input.wordCount > 0 && input.wordCount < PICTURE_BOOK_MAX_WORDS
}

export interface PictureBookToken {
  lemma: string
  /** 책 안 출현 수 */
  freq: number
  v_level: number | null
  /** 명사·의성어. null/undefined = 품사 모름 → 명사 아님으로 셈 */
  isNounOrOnomatopoeia?: boolean | null
}

export interface PictureBookReadable {
  v: number | null
  newWordTypes: number | null
}

/** 그림책 읽히는 칸. 조건을 채우는 칸이 없으면 { v: null, newWordTypes: null } */
export function pictureBookReadableFromV(tokens: readonly PictureBookToken[]): PictureBookReadable {
  // 같은 표제어는 합친다(품사는 하나라도 명사 아님이면 명사 아님)
  const byLemma = new Map<string, { freq: number; v: number; noun: boolean }>()
  for (const t of tokens) {
    if (t.v_level == null || !(t.freq > 0)) continue
    const noun = t.isNounOrOnomatopoeia === true
    const prev = byLemma.get(t.lemma)
    if (prev) {
      prev.freq += t.freq
      prev.v = Math.min(prev.v, t.v_level)
      prev.noun = prev.noun && noun
    } else byLemma.set(t.lemma, { freq: t.freq, v: t.v_level, noun })
  }
  if (byLemma.size === 0) return { v: null, newWordTypes: null }
  const words = [...byLemma.values()]
  const nonNounTotal = words.filter((w) => !w.noun).reduce((s, w) => s + w.freq, 0)
  for (let g = MIN_RUNG; g <= MAX_RUNG; g++) {
    const unknown = words.filter((w) => w.v > g)
    if (unknown.length > PICTURE_BOOK_MAX_NEW_WORDS || unknown.some((w) => !w.noun)) continue
    const known = words.filter((w) => !w.noun && w.v <= g).reduce((s, w) => s + w.freq, 0)
    const cov = nonNounTotal === 0 ? 100 : (100 * known) / nonNounTotal
    if (cov >= READABLE_THRESHOLD) return { v: g, newWordTypes: unknown.length }
  }
  return { v: null, newWordTypes: null }
}

/** 그림책 표기 — 「V2부터 읽혀요 · 그림과 함께 새 낱말 4개」 */
export function readableLabelWithMethod(
  v: number | null | undefined,
  method: ReadableMethod | null | undefined,
  newWords: number | null | undefined,
): string {
  const base = readableLabel(v)
  if (v == null || method !== 'picture_book' || !newWords) return base
  return `${base} · 그림과 함께 새 낱말 ${newWords}개`
}

export function readableLabel(v: number | null | undefined): string {
  return v == null ? '읽히는 칸 미측정' : `V${v}부터 읽혀요`
}
