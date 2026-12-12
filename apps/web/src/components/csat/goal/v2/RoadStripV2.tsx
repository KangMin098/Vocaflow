// apps/web/src/components/csat/goal/v2/RoadStripV2.tsx
'use client'
// 길 탭 밖의 세 탭 — 보드를 되풀이하지 않고 길을 한 줄 띠로(남은 자리 수 · 「먼저」 이름). 누르면 길 탭으로.
// 점검 탭에는 옛 보드 바닥에 있던 가중 점검 결과와 그 한계 문장을 둔다(06 묶음 3 · 10 §5).
import { useContext } from 'react'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { GoalView } from '@/lib/csat/map/v5/load'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { goalEvidenceOf, type EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'
import { plainText } from '@/lib/csat/map/v5/plain-words'
import { GoalWorkspaceContext } from './GoalWorkspaceV2'

export function roadStripSays(view: GoalReachView, goal: GoalView | null, bank: BankView | null, sheets: EvidenceSheet[] = []): string {
  const m = goalEvidenceOf(view, goal, bank, sheets)
  const first = m.road.firstCell ? m.missing.find((c) => c.id === m.road.firstCell)?.name ?? null : null
  return `남은 자리 ${m.missing.length}${first ? ` · 먼저 ${first}` : ''}`
}

export function RoadStripV2({ view, goal, bank, sheets }: { view: GoalReachView; goal: GoalView | null; bank: BankView | null; sheets?: EvidenceSheet[] }) {
  const { select } = useContext(GoalWorkspaceContext)
  return (
    <button type="button" onClick={() => select('today')} data-testid="road-strip"
      className="mb-4 flex min-h-[44px] w-full items-center justify-between rounded-lg border border-[var(--bd)] bg-white px-4 text-left text-sm font-semibold break-keep focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">
      <span>{roadStripSays(view, goal, bank, sheets ?? [])}</span>
      <span className="text-[var(--t2)]">길 보기 →</span>
    </button>
  )
}

/** 점검 탭 — 옛 보드 바닥(「가중 응답지 점검 …」)과 목적지 한계 문장의 새 자리 */
export function CheckNoteV2({ view, goal, bank, sheets }: { view: GoalReachView; goal: GoalView | null; bank: BankView | null; sheets?: EvidenceSheet[] }) {
  const m = goalEvidenceOf(view, goal, bank, sheets ?? [])
  return (
    <p className="mt-3 text-sm text-[var(--t2)] break-keep" data-testid="check-note">
      <strong className="text-[var(--t1)]">{plainText(m.nextLabel)}</strong>{' '}
      {plainText(m.check ? `가중 응답지 점검 · ${m.fresh.n ? `이번 주기 새 문항 ${m.fresh.correct}/${m.fresh.n}` : '새 응답지 없음'} · ${m.check.result.message}` : '다음 응답지가 들어오면 같은 자리를 다시 계산해요.')}{' '}
      가중 점검 통과를 전체 시험 도달로 바꾸지 않아요.
    </p>
  )
}
