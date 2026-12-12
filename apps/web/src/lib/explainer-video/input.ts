// apps/web/src/lib/explainer-video/input.ts
// 설명 영상 입력 만들기 — 서버 로더(`lib/curriculum/load.ts`)가 이미 읽은 실측만 접는다. 순수 함수 · DB 를 다시 읽지 않는다.
// ③~⑦ 편이 슬롯을 더할 때는 이 파일의 `slots` 에 키를 더한다(값은 반드시 로더 실측 · 못 읽으면 null).

import { BANDS, RUNG_LEVELS } from '@/lib/curriculum/bands'
import type { RungExcerpt } from '@/lib/curriculum/excerpt'
import type { CurriculumData } from '@/lib/curriculum/load'
import { READABLE_THRESHOLD } from '@/lib/library/readable-level'
import { UNITS } from '@/lib/phonics/units'
import { PURPOSES } from '@/lib/track/purposes'

import type { ExplainerInput, ExplainerRung } from './types'

/**
 * ② 에 쓸 토막 — 아는 낱말 %가 읽히는 선(95)에 가장 가까운 것, 새 낱말이 하나 이상 있는 것을 고른다.
 * 같으면 낮은 칸(처음 보는 사람에게 쉬운 글). 고를 것이 없으면 null.
 */
export function pickReadableExcerpt(excerpts: readonly RungExcerpt[]): RungExcerpt | null {
  let best: RungExcerpt | null = null
  let bestScore = Infinity
  for (const ex of excerpts) {
    if (ex.knownPct === null) continue
    const nNew = ex.tokens.filter((t) => t.state === 'new').length
    if (nNew === 0) continue
    const score = Math.abs(ex.knownPct - READABLE_THRESHOLD) * 10 + ex.level
    if (score < bestScore) {
      best = ex
      bestScore = score
    }
  }
  return best
}

/**
 * ③~⑦ 구간 편의 정의값 슬롯 — 구간이 흔히 서는 칸(`BANDS.typical`) · 파닉스 단원 수 · 목적 트랙 수.
 * 통계가 아니라 코드의 정의에서 세므로 늘 채워진다(정의가 바뀌면 자막이 따라 바뀐다).
 * 열쇠: `<slug>From` · `<slug>To`(일반은 흔한 칸이 없어 넣지 않는다) · `phonicsUnits` · `purposes`.
 */
export function bandDefinitionSlots(): Record<string, number> {
  const out: Record<string, number> = { phonicsUnits: UNITS.length, purposes: PURPOSES.length }
  for (const b of BANDS) {
    if (!b.typical) continue
    out[`${b.slug}From`] = b.typical.min
    out[`${b.slug}To`] = b.typical.max
  }
  return out
}

export function buildExplainerInput(data: CurriculumData, excerpts: readonly RungExcerpt[]): ExplainerInput {
  const rungs: ExplainerRung[] = data.rungs.map((r) => ({
    level: r.level,
    capability: r.capability,
    published: r.supply ? r.supply.book.published + r.supply.article.published : null,
  }))
  const supplied = data.supplyAvailable && rungs.length > 0 && rungs.every((r) => r.published !== null)
  let books: number | null = null
  let articles: number | null = null
  let peakLevel: number | null = null
  if (supplied) {
    books = data.rungs.reduce((n, r) => n + r.supply!.book.published, 0)
    articles = data.rungs.reduce((n, r) => n + r.supply!.article.published, 0)
    let peak = -1
    for (const r of rungs) {
      if (r.published! > peak) {
        peak = r.published!
        peakLevel = r.level
      }
    }
    if (peak <= 0) peakLevel = null
  }
  const excerpt = pickReadableExcerpt(excerpts)
  const counted = excerpt ? excerpt.tokens.filter((t) => t.state !== 'plain').length : 0
  return {
    rungs,
    excerpt,
    slots: {
      rungs: RUNG_LEVELS.length,
      coverage: READABLE_THRESHOLD,
      books,
      articles,
      peakLevel,
      exLevel: excerpt ? excerpt.level : null,
      exKnownPct: excerpt ? excerpt.knownPct : null,
      exNewCount: excerpt ? excerpt.tokens.filter((t) => t.state === 'new').length : null,
      exCounted: excerpt ? counted : null,
      ...bandDefinitionSlots(),
    },
  }
}
