// apps/web/src/components/csat/goal/v2/GoalFocusV2.tsx
'use client'
import { ArrowRight, BookOpen, Check, ClipboardCheck, Route } from 'lucide-react'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { CellId } from '@/lib/csat/map/v5/definition'
import { parseCell, taskOf } from '@/lib/csat/map/v5/definition'
import { roadOf } from '@/lib/csat/map/v5/goal-evidence'
import s from './goal-journey.module.css'

export const goalCellName = (cell: CellId) => {
  const p = parseCell(cell)!
  return `${taskOf(p.task).name} · 난도 ${p.level}`
}
export function focusReason(view: GoalReachView, cell: CellId): string {
  const gap = view.gap?.order.find((g) => g.cell === cell)
  const st = view.map.cells[cell]
  if (!gap) return '지도에서 고른 자리예요. 시험 결과와 교재를 함께 살펴봐요.'
  if (!st?.n || gap.kind === 'confirm')
    return `${gap.step}등급에 필요한 자리예요. 아직 문항을 더 모아 확인해야 해요.`
  return `${gap.step}등급에 필요한데 아직 안정 전이에요. 오답이 모인 자리를 먼저 연습해요.`
}
export function GoalJourneyV2({ view }: { view: GoalReachView }) {
  const current = view.stage !== 'ready' ? 0 : view.checkpoints.length || view.reached.cellsMet ? 3 : view.planFrozen ? 2 : 1
  return (
    <ol className={s.journey} aria-label="학습지도 흐름" data-testid="goal-journey">
      {['목표·시험 결과', '내 오답과 남은 자리', '교재·꼭지 풀이', '지도 복귀·재점검'].map((label, i) => (
        <li key={label} aria-current={i === current ? 'step' : undefined}>
          <span>{i < current ? <Check size={12} aria-hidden="true" /> : i + 1}</span>
          {label}
          {i === current && <small>지금</small>}
        </li>
      ))}
    </ol>
  )
}
export function GoalFocusV2({ view, onOpen }: { view: GoalReachView; onOpen: (cell: CellId) => void }) {
  // 길과 같은 목록 · 같은 순서(roadOf). 「먼저」가 맨 앞 — 오답이 드러난 자리가 없으면 「먼저」를 붙이지 않는다(A5)
  const road = roadOf(view, null)
  const ordered = road.firstCell ? [road.missing.find((c) => c.id === road.firstCell)!, ...road.missing.filter((c) => c.id !== road.firstCell)] : road.missing
  const rows = ordered.slice(0, 3).flatMap((c) => view.gap?.order.find((g) => g.cell === c.id) ?? [])
  return (
    <section className={s.focus} aria-labelledby="goal-focus-h" data-testid="goal-focus">
      {rows.length > 0 && !road.firstCell && <p className="px-6 pt-4" data-testid="goal-focus-undecided">먼저 할 자리는 다음 시험을 넣으면 정해져요.</p>}
      <div className={s.heading}>
        <span className={s.tile}>
          <Route size={20} aria-hidden="true" />
        </span>
        <div>
          <h2 id="goal-focus-h">내 오답에서 오늘 할 일로</h2>
          <p>목표까지 남은 자리 {road.missing.length}개 중 앞의 {rows.length}개예요.</p>
        </div>
      </div>
      {rows.length ? (
        <ol className={s.rows}>
          {rows.map((g, i) => {
            const st = view.map.cells[g.cell]
            return (
              <li key={g.cell} className={s.row}>
                <span className={s.rank}>{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{goalCellName(g.cell)}</strong>
                  <small>
                    {st?.n
                      ? `시험 결과 ${st.n}문항 중 ${st.correct}개 맞힘`
                      : '아직 판단할 시험 문항이 부족해요'}{' '}
                    · {focusReason(view, g.cell)}
                  </small>
                </div>
                <button
                  type="button"
                  className={s.button}
                  onClick={() => onOpen(g.cell)}
                  data-testid={`goal-focus-open-${g.cell}`}
                >
                  <BookOpen size={15} aria-hidden="true" />
                  이유·교재 보기
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="p-6">지금 채울 자리는 없어요. 다음 시험 결과에서 다시 확인해요.</p>
      )}
      <div className={s.footnote}>
        <ClipboardCheck size={16} aria-hidden="true" />
        교재의 꼭지 완료는 학습 진행, 시험의 새 문항은 실력 확인이에요.
      </div>
    </section>
  )
}
