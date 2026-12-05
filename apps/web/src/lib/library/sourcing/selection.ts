// apps/web/src/lib/library/sourcing/selection.ts
// S5 선정 파일(selection.json) 검증 — 에이전트가 고른 책이 후보에 있고, 권리 근거가 채워졌고,
// 점수 순위를 뒤집었으면 그렇다고 적었는지 확인한다. 적재(S6) 전에 반드시 통과해야 한다.
// 설계 §5.5 · §9-2

import type { PlanResult, WorkCandidate } from './plan'
import { classifyLicense, krFreeByDeath } from './rights'

export interface SelectionPick {
  key: string
  why: string
  rights_basis: {
    author: string
    author_death_year: number | null
    /** 사망연도 근거 URL(Gutendex·Wikidata·Open Library 등) */
    death_year_source_url: string
    license: string
    source_url: string
    translator?: { name: string; death_year: number; source_url: string } | null
  }
  cautions: string[]
}

export interface SelectionFile {
  picks: SelectionPick[]
  /** 탈락시킨 차점작과 사유 */
  runners_up: Array<{ key: string; title: string; reason: string }>
  /** 점수 순위와 다르게 골랐으면 true + 사유 */
  overrode_rank: boolean
  override_reason?: string | null
}

export type ValidSelection = { ok: true; picks: Array<{ selection: SelectionPick; work: WorkCandidate }> }

export function validateSelection(
  sel: SelectionFile,
  plan: PlanResult,
  now: Date,
): ValidSelection | { ok: false; errors: string[] } {
  const errors: string[] = []
  const pool = new Map([...plan.ranked, ...plan.held].map((w) => [w.key, w]))
  const picks: ValidSelection['picks'] = []

  if (!Array.isArray(sel.picks) || sel.picks.length !== plan.request.count) {
    errors.push(`picks: 요청 수 ${plan.request.count} 와 다름(${sel.picks?.length ?? 0})`)
  }
  const seen = new Set<string>()
  for (const p of sel.picks ?? []) {
    const w = pool.get(p.key)
    if (!w) {
      errors.push(`${p.key}: 후보(통과·보류)에 없음`)
      continue
    }
    if (seen.has(p.key)) errors.push(`${p.key}: 중복`)
    seen.add(p.key)
    if (!p.why?.trim()) errors.push(`${p.key}: why(왜 이 대상이 좋아할지) 비었음`)
    const rb = p.rights_basis
    if (!rb?.source_url || !rb?.license) errors.push(`${p.key}: rights_basis.source_url/license 필요`)
    const cls = classifyLicense(rb?.license ?? w.license)
    if (cls === 'pd') {
      if (!rb?.death_year_source_url) errors.push(`${p.key}: 사망연도 근거 URL 필요`)
      const krNeeded = plan.request.rights.market.includes('KR')
      // 본국(미국) 만료 근거(저작권법 제3조 제4항)로 카탈로그가 통과시킨 후보는 사망연도 규칙 대신 그 판정을 따른다(⑧)
      const originExpired = w.rights.verdict === 'pass' && w.rights.basis === 'origin_expired_us'
      if (krNeeded && !originExpired && krFreeByDeath(rb?.author_death_year ?? null, now) !== 'free') {
        errors.push(`${p.key}: 저자 사망 ${rb?.author_death_year ?? '모름'} — 한국 자유 이용 아님`)
      }
      if (w.translators.length > 0) {
        if (!rb?.translator) errors.push(`${p.key}: 번역서 — rights_basis.translator 필요`)
        else if (krNeeded && krFreeByDeath(rb.translator.death_year, now) !== 'free') {
          errors.push(`${p.key}: 번역자 사망 ${rb.translator.death_year} — 한국 자유 이용 아님`)
        }
      }
    } else if (cls !== 'cc0' && cls !== 'cc_by' && !(cls === 'cc_by_sa' && plan.request.kind === 'article')) {
      // 기사형(library_articles)은 CC BY-SA 도 받는다 — 출처 블록이 「개작본도 같은 라이선스」를 표시한다
      errors.push(`${p.key}: 라이선스 ${rb?.license} — PD·CC0·CC BY 만 자동 적재(기사형은 CC BY-SA 포함)`)
    }
    if (w.rights.verdict === 'hold' && cls === 'pd' && rb?.author_death_year == null) {
      errors.push(`${p.key}: 보류 후보는 사망연도 확인 후에만 선정`)
    }
    picks.push({ selection: p, work: w })
  }

  // 점수 순위를 뒤집었는지 — 통과 후보 상위 count 와 선정 집합 비교
  const topKeys = plan.ranked.slice(0, plan.request.count).map((w) => w.key)
  const differs = topKeys.some((k) => !seen.has(k))
  if (differs && !sel.overrode_rank) errors.push('점수 상위와 다르게 골랐는데 overrode_rank=false')
  if (sel.overrode_rank && !sel.override_reason?.trim()) errors.push('overrode_rank=true 면 override_reason 필요')
  if (!Array.isArray(sel.runners_up) || sel.runners_up.length === 0) errors.push('runners_up: 탈락시킨 차점작과 사유 필요')

  return errors.length ? { ok: false, errors } : { ok: true, picks }
}
