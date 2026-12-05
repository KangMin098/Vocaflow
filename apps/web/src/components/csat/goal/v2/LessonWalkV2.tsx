// apps/web/src/components/csat/goal/v2/LessonWalkV2.tsx
'use client'
// 꼭지 완료 → 길에 걸음. 글 덩어리 대신 길 장면 하나 · 자막 한 줄 · 출구 둘(「다음 꼭지」 · 보조 「오늘은 여기까지」).
// 걸음 점은 저장이 끝난 뒤(saved)에만 찬다 — 저장 전에는 비어 있는 채로 둔다(기록보다 앞서 보이지 않게).
// 움직임을 줄이면 점은 바로 차고, 방금 찬 점의 고리로 전 · 후를 구분한다.
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { WalkScene, type WalkData } from '../scene/WalkScene'
import type { NextLesson } from '../BankLessonRunner'
import s from './guide-scene.module.css'
import { GuideLecturePlayer } from '../../lecture/GuideLecturePlayer'
import { lectureL4 } from '@/lib/csat/lecture/guide-scripts'
import type { GuideCue } from '@/lib/csat/lecture/types'
import { track } from '@/lib/analytics/client'
import { rememberWalked } from './walked'

/** 완료 장면(자리가 있을 때)이 그리는 강의 대상 — 마친 꼭지 자막 · 걸음 줄 · 확인 줄 · 길로 돌아가는 링크 */
export const L4_PRESENT = ['lesson:done', 'goal:cell-steps', 'goal:cell-checks', 'goal:next'] as const

export function walkCaption(steps: { done: number; total: number }): string {
  return `걸음 ${steps.done}/${steps.total}. 확인은 다음 시험에서.`
}

export function walkLabel(d: WalkData): string {
  const c = d.cell
  const check = c ? `${c.name} 확인 ${c.correct}/${c.n}, ${c.short === 'none' ? '아직 본 문제가 없어요' : (c.short ?? 0) > 0 ? `${c.short}문제 더 보면 정해져요` : '다음 시험에서 확인'}. ` : ''
  return `${check}걸음 ${d.steps.done}/${d.steps.total}`
}

export function LessonWalkV2({ data, saved, next, mapHref, score = null }: { data: WalkData; saved: boolean; next: NextLesson; mapHref: string; score?: { total: number; correct: number } | null }) {
  const reduce = useReducedMotion()
  // 길 강의 L4 — 저장이 끝나고 자리(확인 줄)가 그려질 때만. 걸음 줄 · 확인 줄은 SVG 라 강조를 장면이 직접 그린다
  const [lit, setLit] = useState<'steps' | 'checks' | null>(null)
  // 「여기 점 하나 찼죠」가 참일 때만(이미 마친 꼭지를 다시 풀면 새 점이 없다)
  const l4 = saved && data.cell && data.fresh ? lectureL4(score) : null
  const onCue = (c: GuideCue) => setLit(c.target.id === 'cell-steps' ? 'steps' : c.target.id === 'cell-checks' ? 'checks' : null)
  const [p, setP] = useState(0)
  useEffect(() => {
    if (!saved) { setP(0); return }
    if (reduce || !data.fresh) { setP(1); return }
    const c = animate(0, 1, { duration: 0.6, delay: 0.25, ease: [0.22, 1, 0.36, 1], onUpdate: setP })
    return () => c.stop()
  }, [saved, reduce, data.fresh])
  const shown = saved ? data.steps : { done: data.fresh ? data.steps.done - 1 : data.steps.done, total: data.steps.total }
  return (
    <section className={s.scene} aria-labelledby="walk-h" data-testid="lesson-walk" data-saved={saved ? 'true' : 'false'}>
      <WalkScene data={data} p={p} title={walkLabel({ ...data, steps: shown })} lit={lit} />
      <h2 id="walk-h" className={s.sentence} aria-live="polite" data-testid="walk-caption" data-lecture-target="lesson:done">{walkCaption(shown)}</h2>
      {l4 && <GuideLecturePlayer lecture={l4} present={L4_PRESENT} onCue={onCue} onClose={() => setLit(null)} testid="lecture-l4" />}
      <div className={s.controls}>
        {saved && next ? <Link href={`/csat/goal/lesson/${next.productId}/${next.lessonId}`} className={`${s.primary} inline-flex items-center no-underline`} data-testid="walk-next" onClick={() => track({ name: 'csat_guide_lesson_next', props: { to: 'next' } })}>다음 꼭지</Link> : <span />}
        {/* 문서 전체 이동 — 지도에 돌아가면 방금 찬 걸음이 바로 보이게(라우터 캐시를 쓰지 않는다 · S56) */}
        <a href={mapHref} data-lecture-target="goal:next" className="inline-flex min-h-[44px] items-center px-2 text-[var(--t2)] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--t1)]" data-testid="walk-stop" onClick={() => { track({ name: 'csat_guide_lesson_next', props: { to: 'stop' } }); if (saved && data.fresh && data.cell) rememberWalked(data.cell.id) }}>오늘은 여기까지</a>
      </div>
    </section>
  )
}
