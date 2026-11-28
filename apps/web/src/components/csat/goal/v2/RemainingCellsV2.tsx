// apps/web/src/components/csat/goal/v2/RemainingCellsV2.tsx
'use client'
// 「길」의 첫 순간 — 남은 칸 하나를 누르면 그 칸의 응답 정오가 펼쳐지고, 같은 칸이 교재로 이어진다.
// 같은 요소가 이어지도록 Motion layout/layoutId 만 쓴다. 등장 효과 · 반복 · 자동 재생 없음.
// 데이터는 기존 v5 판정(goalEvidenceOf)의 표시뿐 — 새 점수 · 숙달 · 진단을 만들지 않는다.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { LayoutGroup, MotionConfig, motion } from 'motion/react'
import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { GoalView } from '@/lib/csat/map/v5/load'
import type { BankView } from '@/lib/csat/map/v5/bank-server'
import type { CellId } from '@/lib/csat/map/v5/definition'
import { goalEvidenceOf, type EvidenceSheet } from '@/lib/csat/map/v5/goal-evidence'
import { track } from '@/lib/analytics/client'
import s from './remaining-cells.module.css'

/** --dur-normal(200ms) · --ease-out-quint. 펼침은 팝업 범위(240ms). */
const EASE = [0.22, 1, 0.36, 1] as const
const MOVE = { duration: 0.24, ease: EASE }
type Stage = 'evidence' | 'book'

export function RemainingCellsV2({ view, goal, bank, sheets, onBook, onSelect }: {
  view: GoalReachView; goal: GoalView | null; bank: BankView | null; sheets: EvidenceSheet[]
  onBook: (cell: CellId) => void; onSelect?: (cell: CellId) => void
}) {
  const [open, setOpen] = useState<CellId | null>(null)
  const [stage, setStage] = useState<Stage>('evidence')
  const bookHeading = useRef<HTMLHeadingElement>(null)
  const evidenceHeading = useRef<HTMLHeadingElement>(null)
  const moved = useRef<Stage | null>(null)
  const base = goalEvidenceOf(view, goal, bank, sheets)
  const order = view.gap?.order.map((g) => g.cell) ?? []
  const rank = (id: CellId) => { const i = order.indexOf(id); return i < 0 ? order.length : i }
  // 먼저 볼 칸이 맨 위 — 기존 v5 순서(단계 · 회당 평균 배점) 그대로
  const cells = [...base.missing].sort((a, b) => rank(a.id) - rank(b.id)).map((c) => ({ ...c, m: goalEvidenceOf(view, goal, bank, sheets, c.id) }))
  const priority = base.priority?.cell ?? null

  useEffect(() => {
    if (moved.current === 'book') bookHeading.current?.focus()
    if (moved.current === 'evidence') evidenceHeading.current?.focus()
    moved.current = null
  }, [stage, open])

  const choose = (id: CellId) => {
    // 같은 칸을 다시 누르면 닫는다. 다른 칸은 그 칸만 남긴다(마지막 선택만).
    if (open === id) { setOpen(null); setStage('evidence'); return }
    setOpen(id); setStage('evidence'); onSelect?.(id)
    track({ name: 'csat_path_chosen', props: { axis: 'goal_workspace', need: 'evidence', action: 'go' } })
  }
  const go = (next: Stage) => { moved.current = next; setStage(next) }
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Escape' || !open) return
    e.preventDefault()
    if (stage === 'book') go('evidence')
    else { const id = open; setOpen(null); document.getElementById(`cell-btn-${id}`)?.focus() }
  }
  const grade = view.current.grade
  return (
    <MotionConfig reducedMotion="user" transition={MOVE}>
      <section className={s.road} aria-labelledby="road-h" onKeyDown={onKey} data-testid="remaining-cells" data-open={open ?? 'none'} data-stage={open ? stage : 'none'}>
        <h3 id="road-h" className={s.band}>
          <span>{view.current.score === null ? '점수 확인 전' : `${view.current.score}점`} · {grade === null ? '등급 확인 전' : `${grade}등급`}</span>
          <span aria-hidden="true">→</span>
          <span>목표 {goal?.targetGrade ?? '—'}등급</span>
          <span className={s.bandSub}>필수 능력 안정 {base.stable.length}/{base.required.length} · 남은 칸 {cells.length}</span>
        </h3>
        <LayoutGroup>
          <ol className={s.cells}>
            {cells.map((c) => {
              const isOpen = open === c.id
              const m = c.m
              const own = m.focus?.cell === c.id && m.matches
              const rows = own ? m.focusSheets.slice(-2) : []
              const first = c.id === priority
              return (
                <motion.li layout key={c.id} className={s.cell} data-open={isOpen} data-cell={c.id}>
                  <button
                    type="button" id={`cell-btn-${c.id}`} className={s.cellBtn}
                    aria-expanded={isOpen} aria-controls={`cell-panel-${c.id}`} onClick={() => choose(c.id)}
                  >
                    <motion.span layout="position" className={s.cellName}>{c.name}</motion.span>
                    <motion.span layout="position" className={s.cellCount}>{c.status.correct}/{c.status.n}</motion.span>
                    {!isOpen && rows.length > 0 && (
                      <span className={s.dotsInline} aria-hidden="true">
                        {rows.flatMap((r, i) => r.rows.map((good, j) => <Dot key={`${i}-${j}`} id={`${c.id}-${i}-${j}`} good={good} />))}
                      </span>
                    )}
                  </button>
                  {first && !isOpen && (
                    <p className={s.why}>먼저 · {m.focus?.step}등급 준비 단계 · 같은 단계에서 회당 평균 {m.focus?.pointsPerExam}점으로 가장 커요</p>
                  )}
                  {isOpen && (
                    <div id={`cell-panel-${c.id}`} className={s.panel} data-testid="cell-panel">
                      <nav className={s.steps} aria-label="이 칸의 단계">
                        <button type="button" aria-current={stage === 'evidence' ? 'step' : undefined} onClick={() => go('evidence')}>① 내 응답</button>
                        <span aria-hidden="true" className={s.stepLine} />
                        <button type="button" aria-current={stage === 'book' ? 'step' : undefined} onClick={() => go('book')} disabled={!own}>② 교재</button>
                      </nav>
                      {first && <p className={s.whyOpen}>왜 이 칸부터 · {m.focus?.step}등급 준비 단계에서 유형 회당 평균 {m.focus?.pointsPerExam}점이 가장 커요. 순서의 근거이며 예상 점수가 아니에요.</p>}
                      {stage === 'evidence' || !own ? (
                        <div className={s.evidence}>
                          <h4 ref={evidenceHeading} tabIndex={-1}>내 응답 · 회차별 정오</h4>
                          {rows.length === 0 ? (
                            <p className={s.stop} data-stopped="true">회차별 정오를 아직 연결하지 못했어요. 응답지를 더 넣으면 여기서 이어져요.</p>
                          ) : (
                            <ul className={s.sheets}>
                              {rows.map((r, i) => (
                                <li key={r.at}>
                                  <span className={s.date}>{r.date}</span>
                                  <span className={s.dotsRow} role="img" aria-label={`${r.correct}문항 맞음, ${r.n - r.correct}문항 틀림`}>
                                    {r.rows.map((good, j) => <Dot key={j} id={`${c.id}-${i}-${j}`} good={good} big />)}
                                  </span>
                                  <span className={s.rowCount}>{r.correct}/{r.n}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {rows.length > 0 && <p className={s.sum}>두 회차 합 {c.status.correct}/{c.status.n} · 안정 기준에 아직 못 미쳐요</p>}
                          {own && <button type="button" className={s.primary} onClick={() => go('book')}>이 칸의 교재로 이어 보기</button>}
                        </div>
                      ) : (
                        <div className={s.book}>
                          <p className={s.trail} aria-hidden="true">
                            {rows.map((r, i) => <span key={r.at} className={s.trailRow}>{r.rows.map((good, j) => <Dot key={j} id={`${c.id}-${i}-${j}`} good={good} />)}</span>)}
                          </p>
                          <p className={s.trailText}>근거 {rows.map((r) => `${r.correct}/${r.n}`).join(' → ')} · 합 {c.status.correct}/{c.status.n}</p>
                          {m.book && m.lesson ? (
                            <>
                              <h4 ref={bookHeading} tabIndex={-1} className={s.bookTitle}>{m.book.title}</h4>
                              <p className={s.today}>오늘 · {m.lesson.unitNo}단원 {m.lesson.lessonNo}꼭지 · 실제 {m.lesson.items}문항</p>
                              <p className={s.action}>{m.action}</p>
                              <p className={s.check}>다음 확인 · {m.expectation}</p>
                              <button type="button" className={s.primary} onClick={() => onBook(c.id)} data-testid="cell-book-open">이 꼭지 열기</button>
                            </>
                          ) : (
                            <>
                              <h4 ref={bookHeading} tabIndex={-1} className={s.bookTitle}>교재 준비 대기</h4>
                              <p className={s.stop} data-stopped="true">이 칸에 맞는 등록 교재 꼭지가 아직 없어요. 선은 여기서 멈춰요.</p>
                              <p className={s.action}>{m.action}</p>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </motion.li>
              )
            })}
          </ol>
        </LayoutGroup>
      </section>
    </MotionConfig>
  )
}

/** 응답 하나 = 점 하나. 같은 layoutId 로 칸 안 → 회차 줄 → 교재 위 흔적으로 이어진다. 모양(✓/×)으로도 말한다. */
function Dot({ id, good, big = false }: { id: string; good: boolean; big?: boolean }) {
  return (
    <motion.span layoutId={`dot-${id}`} className={`${s.dot} ${big ? s.dotBig : ''}`} data-good={good}>
      <span aria-hidden="true">{good ? '✓' : '×'}</span>
    </motion.span>
  )
}
