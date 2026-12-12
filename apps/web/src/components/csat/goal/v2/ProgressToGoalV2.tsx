// apps/web/src/components/csat/goal/v2/ProgressToGoalV2.tsx
//
// 목표까지 걸어온 길(M7) — 시험 결과마다 등급을 목표선과 함께 점 그래프로 · 지난 번 대비 한 줄 · 도달 표시 · 남은 것 한 줄.
// 등급은 기록에 적힌 등급, 없으면 총점에서 낸 등급만 쓴다(상수 금지 I5). 그래프와 같은 내용을 화면 읽기용 표로도 둔다.
'use client'

import { motion, useReducedMotion } from 'motion/react'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import { SEEN_POINT, useChangedOnce } from './seen'
import { gradeMetSays, REACHED_NEXT_SAYS, REACHED_SAYS, scorePendingSays } from './GoalHeroV2'
import { gradeOfScore } from '@/lib/csat/map/v5/definition'
import { roadOf } from '@/lib/csat/map/v5/goal-evidence'
import type { ScoreRecordView, SessionView } from '@/lib/csat/map/v5/load'

export interface ResultPoint { key: string; label: string; at: string; grade: number }

/** 시험 결과 → 등급 점(시각 순) — 등급을 낼 수 없는 기록은 뺀다 */
export function pointsOf(scoreRecords: readonly ScoreRecordView[], sessions: readonly SessionView[] = []): ResultPoint[] {
  const a = scoreRecords.map((r) => ({ key: `s-${r.id}`, label: r.examLabel, at: r.takenAt, grade: r.grade ?? (r.total !== null ? gradeOfScore(r.total) : null) }))
  const b = sessions.map((s) => ({ key: `d-${s.id}`, label: s.examId, at: s.takenAt, grade: s.reportGrade ?? s.grade }))
  return [...a, ...b].flatMap((p) => (p.grade === null ? [] : [{ ...p, grade: p.grade as number }])).sort((x, y) => x.at.localeCompare(y.at))
}

/** 지난 번 대비 한 줄 — 등급은 숫자가 작을수록 높다 */
export function changeSays(points: readonly ResultPoint[]): string | null {
  if (points.length < 2) return null
  const prev = points[points.length - 2].grade, now = points[points.length - 1].grade
  if (now < prev) return `지난 번보다 ${prev - now}등급 올랐어요 (${prev}등급 → ${now}등급)`
  if (now > prev) return `지난 번보다 ${now - prev}등급 내려갔어요 (${prev}등급 → ${now}등급)`
  return `지난 번과 같은 ${now}등급이에요`
}

/** 약한 학습자에게 남은 것 한 줄 — 등급이 목표보다 3단계 이상 낮거나 채울 칸이 많을 때만(많음 = 5칸 이상) */
export const MANY_CELLS = 5
export function leftSays(current: number | null, target: number | null, cellsLeft: number, scorePending: string | null = null): string | null {
  const steps = current !== null && target !== null ? current - target : null
  // 등급은 목표에 닿았는데 채울 칸이 남았으면 그 사실을 먼저 말한다(엔진의 도달 판정은 그대로 · 칸까지 채워야 도달)
  if (steps !== null && steps <= 0) return gradeMetSays(cellsLeft, scorePending)
  if (!((steps !== null && steps >= 3) || cellsLeft >= MANY_CELLS)) return null
  return `목표까지 남은 것: 남은 자리 ${cellsLeft}개${steps !== null && steps > 0 ? ` · 등급 ${steps}단계` : ''}`
}

const W = 560, H = 220, L = 44, R = 16, T = 16, B = 40
const yOf = (g: number) => T + ((g - 1) / 8) * (H - T - B)
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`

export interface ProgressToGoalV2Props { view: GoalReachView; scoreRecords: readonly ScoreRecordView[]; sessions?: readonly SessionView[] }

export function ProgressToGoalV2({ view, scoreRecords, sessions = [] }: ProgressToGoalV2Props) {
  const points = pointsOf(scoreRecords, sessions)
  const target = view.gap?.targetGrade ?? null
  const cellsLeft = roadOf(view, null).missing.length
  const current = points.length ? points[points.length - 1].grade : null
  const reached = view.reached.cellsMet && view.reached.scoreMet === true
  const change = changeSays(points)
  const left = reached ? null : leftSays(current, target, view.reached.cellsMet ? 0 : cellsLeft, scorePendingSays(view.reached))
  const xOf = (i: number) => (points.length < 2 ? (L + W - R) / 2 : L + (i / (points.length - 1)) * (W - L - R))
  const reduce = useReducedMotion()
  // 마지막 점의 키를 이 기기에서 지난번에 본 것과 견준다 — 다르면(새 시험 결과) 그 점이 한 번 찍힌다
  const newPoint = useChangedOnce(SEEN_POINT, points.length ? points[points.length - 1].key : null) !== null
  return (
    <section className="mt-6 rounded-md border border-[var(--bd)] p-4 break-keep" aria-labelledby="progress-v2-h" data-testid="progress-to-goal-v2">
      <h2 id="progress-v2-h" className="text-lg font-semibold text-[var(--t1)]">시험 결과로 본 걸음</h2>
      {reached && (
        <div className="mt-2 rounded-md border-2 p-3" style={{ borderColor: '#2E7D5A' }} role="status" data-testid="progress-v2-reached">
          <p className="font-semibold" style={{ color: '#2E7D5A' }}><span aria-hidden="true">● </span>{REACHED_SAYS}</p>
          <p className="text-[var(--t2)]">시험 결과도 {target}등급 안에 들고, 채울 자리도 다 채웠어요. {REACHED_NEXT_SAYS}</p>
        </div>)}
      {points.length === 0 ? <p className="mt-2 text-[var(--t2)]" data-testid="progress-v2-empty">아직 등급이 나온 시험 결과가 없어요. 시험 결과를 넣으면 여기에 점으로 쌓여요. <a href="#rec-h" className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" data-testid="progress-v2-empty-cta">시험 결과 넣기</a></p> : (<>
        {change && <p className="mt-2 text-[var(--t1)]" data-testid="progress-v2-change">{change}</p>}
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full max-w-[560px]" role="img" aria-label={`시험 결과 ${points.length}번의 등급${target ? ` · 목표 ${target}등급` : ''}`} data-testid="progress-v2-chart">
          {[1, 3, 5, 7, 9].map((g) => <g key={g}><line x1={L} x2={W - R} y1={yOf(g)} y2={yOf(g)} stroke="var(--bd)" /><text x={L - 8} y={yOf(g) + 4} textAnchor="end" fontSize="12" fill="var(--t2)">{g}등급</text></g>)}
          {target !== null && <g data-testid="progress-v2-target"><line x1={L} x2={W - R} y1={yOf(target)} y2={yOf(target)} stroke="var(--p)" strokeWidth="2" strokeDasharray="6 4" /><text x={W - R} y={yOf(target) - 6} textAnchor="end" fontSize="12" fill="var(--p)">목표 {target}등급</text></g>}
          {points.length > 1 && <polyline fill="none" stroke="var(--t2)" strokeWidth="1.5" points={points.map((p, i) => `${xOf(i)},${yOf(p.grade)}`).join(' ')} />}
          {points.map((p, i) => { const met = target !== null && p.grade <= target; const fresh = i === points.length - 1 && newPoint; return (
            <g key={p.key} data-testid="progress-v2-point" data-grade={p.grade} data-met={met} data-fresh={fresh ? 'true' : undefined}>
              {fresh ? (
                // 지난번에 없던 마지막 점 — 한 번 찍힌다(05 S7 · 줄이기에서는 바로)
                <motion.g style={{ transformOrigin: `${xOf(i)}px ${yOf(p.grade)}px`, transformBox: 'view-box' }} initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.3, delay: 0.2, ease: 'easeOut' }}>
                  {met ? <circle cx={xOf(i)} cy={yOf(p.grade)} r="6" fill="#2E7D5A" /> : <rect x={xOf(i) - 5} y={yOf(p.grade) - 5} width="10" height="10" fill="#B5803A" />}
                </motion.g>
              ) : met ? <circle cx={xOf(i)} cy={yOf(p.grade)} r="6" fill="#2E7D5A" /> : <rect x={xOf(i) - 5} y={yOf(p.grade) - 5} width="10" height="10" fill="#B5803A" />}
              <text x={xOf(i)} y={H - B + 18} textAnchor="middle" fontSize="11" fill="var(--t2)">{md(p.at)}</text>
            </g>) })}
          <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" fontSize="11" fill="var(--t2)">시험 본 날</text>
        </svg>
        <p className="text-[var(--t2)]"><span aria-hidden="true" style={{ color: '#2E7D5A' }}>●</span> 목표 안 · <span aria-hidden="true" style={{ color: '#B5803A' }}>■</span> 목표 밖</p>
        <table className="sr-only" data-testid="progress-v2-table">
          <caption>시험 결과별 등급</caption>
          <thead><tr><th scope="col">시험</th><th scope="col">본 날</th><th scope="col">등급</th><th scope="col">목표 안</th></tr></thead>
          <tbody>{points.map((p) => <tr key={p.key}><td>{p.label}</td><td>{p.at.slice(0, 10)}</td><td>{p.grade}등급</td><td>{target === null ? '목표 없음' : p.grade <= target ? '예' : '아니오'}</td></tr>)}</tbody>
        </table>
      </>)}
      {left && <p className="mt-2 font-semibold text-[var(--t1)]" data-testid="progress-v2-left">{left}</p>}
    </section>
  )
}
