// apps/web/src/components/csat/goal/v2/PlanPositionBand.tsx
//
// 교재 꼭지 화면 위 「내 계획의 어디」 띠 · 마친 뒤 「이번 꼭지로 채운 것」(M5 · 물음 6).
// 숫자는 이 교재의 꼭지 목록(bank 진행)에서만 센다 — 칸 상태는 응답지로만 바뀐다는 말을 그대로 둔다.
'use client'

import { useEffect, useState } from 'react'
import { typeLabel, type LessonRow } from '@/lib/csat/map/v5/bank'
import s from './goal-journey.module.css'

/** 이 꼭지가 교재에서 몇째인지 · 마친 꼭지 수(지금 꼭지를 마쳤으면 더한다) */
export function positionOf(all: readonly LessonRow[], lessonId: string, finished = false): { index: number; total: number; done: number } {
  const open = all.filter((r) => !r.closed)
  const index = open.findIndex((r) => r.lessonId === lessonId) + 1
  const here = open.find((r) => r.lessonId === lessonId)
  const done = open.filter((r) => r.done).length + (finished && here && !here.done ? 1 : 0)
  return { index, total: open.length, done }
}

/** 위에 붙는 메뉴 탭 줄(`csat-tabs`, sticky top 0)의 높이 — 띠는 그 줄 아래에 붙는다. 탭 줄이 없으면 0 */
function useTabsHeight(): number {
  const [h, setH] = useState(0)
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-testid="csat-tabs"]')
    if (!el) return
    const read = () => setH(Math.ceil(el.getBoundingClientRect().height))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return h
}

export function PlanPositionBand({ all, lessonId, finished }: { all: readonly LessonRow[]; lessonId: string; finished: boolean }) {
  const p = positionOf(all, lessonId, finished)
  const open = all.filter((r) => !r.closed)
  const kind = open.find((r) => r.lessonId === lessonId)?.itemType
  const tabsH = useTabsHeight()
  return (
    <nav aria-label="내 계획에서 이 꼭지의 자리" style={{ top: tabsH }} data-top={tabsH} className="sticky top-0 z-[19] mb-5 rounded-md border border-[var(--bd)] bg-[var(--bg)] p-3" data-testid="plan-position" data-index={p.index} data-total={p.total} data-done={p.done}>
      <p className="text-sm"><span className="text-[var(--t2)]">내 계획</span> · {kind ? `${typeLabel(kind)} 교재` : '교재'} · <strong>{p.total}꼭지 중 {p.index}번째</strong> · 마친 꼭지 {p.done}</p>
      <ol className="mt-2 flex gap-1" aria-hidden="true">
        {open.map((r) => {
          const here = r.lessonId === lessonId
          const done = r.done || (here && finished)
          return <li key={r.lessonId} className="h-2 flex-1 rounded-sm border border-[var(--bd)]" style={{ background: done ? '#2E7D5A' : here ? 'var(--t1)' : 'transparent' }} data-state={done ? 'done' : here ? 'here' : 'left'} />
        })}
      </ol>
    </nav>
  )
}

export function LessonFilledV2({ all, lessonId, score }: { all: readonly LessonRow[]; lessonId: string; score: { total: number; correct: number } | null }) {
  const p = positionOf(all, lessonId, true)
  return (
    <section className="mt-4 rounded-md border border-[var(--bd)] p-4" aria-labelledby="filled-h" data-testid="lesson-filled">
      <h2 id="filled-h" className="text-lg font-semibold">이번 꼭지로 채운 것</h2>
      <dl className="mt-2 grid grid-cols-2 gap-3">
        <div><dt className="text-sm text-[var(--t2)]">맞힌 문항</dt><dd className="text-2xl font-semibold" data-testid="filled-score">{score ? `${score.correct} / ${score.total}` : '—'}</dd></div>
        <div><dt className="text-sm text-[var(--t2)]">이 교재 마친 꼭지</dt><dd className="text-2xl font-semibold" data-testid="filled-done">{p.done} / {p.total}</dd></div>
      </dl>
      <p className="mt-2 text-sm text-[var(--t2)]">교재의 마친 꼭지 기록이에요. 이번 주에 배치되지 않은 연습도 기록에 남지만 이번 주 계획과는 구분해요. 지도의 자리 색은 다음 시험 결과를 넣을 때 바뀌어요.</p>
      <div className={`${s.comparison} mt-4`}><div><strong>교재 연습 · 완료</strong><p className="mt-2 text-sm">이번 꼭지를 마친 기록이에요. 같은 문항을 다시 맞힌 것도 여기에 남아요.</p></div><div><strong>새 문항의 실력 · 별도 확인</strong><p className="mt-2 text-sm">다음 시험을 푼 뒤 시험 결과를 넣어요. 새 문항의 결과로 지도를 다시 살펴봐요.</p><a href="/csat/goal#rec-h" className={`${s.button} mt-3`}>지도로 돌아가 재점검</a></div></div>
    </section>
  )
}
