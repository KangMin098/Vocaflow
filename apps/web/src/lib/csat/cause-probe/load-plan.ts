// apps/web/src/lib/csat/cause-probe/load-plan.ts
//
// **검수 결과 → 적재 판정(순수 함수)** — `scripts/csat-cause-probe/load.mts` 가 행마다 부른다(작업 F · A-1).
//   · 문항별 3 검수(낱말 · 문장 · 대조 · 지칭 · 힌트): 3명 모두 통과 → open. 미통과는 기본은 건너뛰고, `closeFailed` 면 state 'closed' 로 싣는다(지우지 않고 닫아 둔다)
//   · 발문(묶음 표본): 묶음 표본 통과율로 열고 닫는다. 표본에서 떨어진 문항은 기본은 건너뛰고, `closeFailed` 면 closed
//   · 검수 기록이 없는 것은 판정할 근거가 없으므로 어느 쪽이든 싣지 않는다
//   · 이미 DB 에 같은 probe_id 가 있으면 **덮어쓰지 않는다**(splitExisting)
import { REQUIRED_VOTES } from './availability'

export type LoadDecision = { action: 'open' | 'closed'; pass: boolean } | { action: 'skip'; reason: string }

export interface LoadDecisionInput {
  kind: string
  /** 세 검수자 중 세 항목 모두 참으로 본 수. 검수 기록이 없으면 null */
  votes: number | null
  /** 발문 묶음의 표본 통과율이 관문(95%)을 넘었는가 */
  stemOpen: boolean
  closeFailed: boolean
}

/** 발문 표본에서 문항 하나가 떨어졌다고 보는 선(2명 이상이 통과로 보지 않음) — 묶음 통과율 계산과 같은 선 */
export const STEM_SAMPLE_PASS_VOTES = 2

export function decideLoad({ kind, votes, stemOpen, closeFailed }: LoadDecisionInput): LoadDecision {
  if (kind === 'stem') {
    if (votes != null && votes < STEM_SAMPLE_PASS_VOTES) return closeFailed ? { action: 'closed', pass: false } : { action: 'skip', reason: 'stem — 표본 검수에서 미통과(그 문항은 싣지 않음)' }
    return stemOpen ? { action: 'open', pass: true } : { action: 'closed', pass: false }
  }
  if (votes == null) return { action: 'skip', reason: `${kind} — 검수 기록 없음` }
  if (votes >= REQUIRED_VOTES) return { action: 'open', pass: true }
  return closeFailed ? { action: 'closed', pass: false } : { action: 'skip', reason: `${kind} — 문항별 검수 미통과(3명 모두 통과가 아님)` }
}

/** 적재할 행을 새 것과 이미 있는 것으로 가른다 — 이미 있는 probe_id 는 싣지 않는다(기존 행 덮어쓰기 금지) */
export function splitExisting<T extends { probe_id: string }>(rows: readonly T[], existing: ReadonlySet<string>): { fresh: T[]; existing: T[] } {
  const fresh: T[] = []
  const already: T[] = []
  for (const r of rows) (existing.has(r.probe_id) ? already : fresh).push(r)
  return { fresh, existing: already }
}
