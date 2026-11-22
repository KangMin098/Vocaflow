// apps/web/src/components/csat/goal/v2/PlanWeeksV2.tsx
//
// 주 단위 계획(M4) — 주차 띠(이번 주 강조 · 지난 주 흐리게) + 이번 주 칸별 교재 카드(권 이름 · 꼭지 수 · 까닭 한 줄).
// 「바꾸기」 는 onChange(cell) 만 부른다 — 실제 저장은 기존 계획(Plan)이 한다.
'use client'

import type { BankView } from '@/lib/csat/map/v5/bank-server'
import { lessonsOf } from '@/lib/csat/map/v5/bank'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import { plain, plainText } from '@/lib/csat/map/v5/plain-words'
import { parseCell, taskOf, type CellId } from '@/lib/csat/map/v5/definition'

const cellName = (cell: CellId) => { const p = parseCell(cell)!; return `${taskOf(p.task).name} · 난도 ${p.level}단계` }
const btn = 'inline-flex min-h-[44px] items-center rounded-md border border-[var(--bd)] px-3 text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-50'

/** 까닭 한 줄 — 그 칸 안내의 첫 사실, 없으면 누적 안내 */
export function reasonOf(view: GoalReachView, cell: CellId): string {
  const g = view.guidance.find((x) => x.cell === cell)
  if (!g) return `${plain('필요 칸')}라서 계획에 넣었어요.`
  return plainText(g.lacking || g.facts.length === 0 ? `아직 판단할 자료가 부족해요 — ${g.accumulate}` : g.facts[0])
}

export interface PlanWeeksV2Props { view: GoalReachView; bank: BankView | null; onChange?: (cell: CellId) => void }

export function PlanWeeksV2({ view, bank, onChange }: PlanWeeksV2Props) {
  if (!view.planFrozen || !view.alloc) {
    return <p className="mt-6 break-keep" data-testid="plan-v2-none">아직 세운 계획이 없어요. <a href="#plan-h" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="plan-v2-none-cta">아래 계획을 확인하고 시작</a></p>
  }
  const weeks = view.alloc.weeks.filter((w) => w.cells.length > 0)
  const now = view.progress?.week ?? weeks[0]?.week ?? null
  const thisWeek = view.alloc.weeks.find((w) => w.week === now) ?? null
  const lineOf = (cell: CellId) => view.lines.find((l) => l.cell === cell && !l.closed)
  return (
    <section className="mt-6 rounded-md border border-[var(--bd)] p-4" aria-labelledby="plan-v2-h" data-testid="plan-v2">
      <h2 id="plan-v2-h" className="text-lg font-semibold">주마다 할 것</h2>
      <ol className="mt-3 flex gap-1 overflow-x-auto [contain:paint]" aria-label="주차 띠" data-testid="plan-v2-strip">{weeks.map((w) => {
        const state = now === null ? 'next' : w.week < now ? 'past' : w.week === now ? 'now' : 'next'
        return (
          <li key={w.week} aria-current={state === 'now' ? 'step' : undefined} data-testid="plan-v2-week" data-week={w.week} data-state={state}
            className={`min-w-[5.5rem] shrink-0 rounded-md px-2 py-1 ${state === 'now' ? 'border-2 border-[var(--t1)] font-semibold' : 'border border-[var(--bd)]'} ${state === 'past' ? 'opacity-50' : ''}`}>
            {w.week}주차{state === 'now' ? ' · 이번 주' : ''}<span className="block text-[var(--t2)] tabular-nums">{w.cells.length}{plain('칸')} · {w.minutes}분</span>
          </li>)
      })}</ol>
      {thisWeek && thisWeek.cells.length > 0 ? (
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2" data-testid="plan-v2-cards">{thisWeek.cells.map((cell) => {
          const line = lineOf(cell)
          const pick = line?.product ?? null
          const offer = pick ? bank?.offers[cell]?.find((o) => o.id === pick.id) : undefined
          return (
            <li key={cell} className="rounded-md border border-[var(--bd)] p-3" data-testid="plan-v2-card" data-cell={cell}>
              <h3 className="font-semibold break-keep">{cellName(cell)}</h3>
              <p className="mt-1 break-keep" data-testid="plan-v2-book">{pick ? `교재 「${pick.title}」 · 이번 주 ${pick.lessonsPerWeek}꼭지${offer ? ` (전체 ${lessonsOf(offer)}꼭지)` : ''}` : `앱 밖에서 기출로 · 주 ${line?.itemsPerWeek ?? 0}문항`}</p>
              <p className="mt-1 break-keep text-[var(--t2)]" data-testid="plan-v2-reason">{reasonOf(view, cell)}</p>
              {onChange && <button type="button" className={`${btn} mt-2`} onClick={() => onChange(cell)} aria-label={`${cellName(cell)} 교재 바꾸기`} data-testid="plan-v2-change">바꾸기</button>}
            </li>)
        })}</ul>
      ) : <p className="mt-3 text-[var(--t2)]" data-testid="plan-v2-rest">이번 주에 나눠 둔 자리가 없어요 — 다음 주 띠를 봐요.</p>}
    </section>
  )
}
