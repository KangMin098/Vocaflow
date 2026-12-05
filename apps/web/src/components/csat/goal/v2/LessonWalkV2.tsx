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

export function walkCaption(steps: { done: number; total: number }): string {
  return `걸음 ${steps.done}/${steps.total}. 확인은 다음 시험에서.`
}

export function walkLabel(d: WalkData): string {
  const c = d.cell
  const check = c ? `${c.name} 확인 ${c.correct}/${c.n}, ${c.short === 'none' ? '아직 본 문제가 없어요' : (c.short ?? 0) > 0 ? `${c.short}문제 더 보면 정해져요` : '다음 시험에서 확인'}. ` : ''
  return `${check}걸음 ${d.steps.done}/${d.steps.total}`
}

export function LessonWalkV2({ data, saved, next, mapHref }: { data: WalkData; saved: boolean; next: NextLesson; mapHref: string }) {
  const reduce = useReducedMotion()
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
      <WalkScene data={data} p={p} title={walkLabel({ ...data, steps: shown })} />
      <h2 id="walk-h" className={s.sentence} aria-live="polite" data-testid="walk-caption">{walkCaption(shown)}</h2>
      <div className={s.controls}>
        {saved && next ? <Link href={`/csat/goal/lesson/${next.productId}/${next.lessonId}`} className={`${s.primary} inline-flex items-center no-underline`} data-testid="walk-next">다음 꼭지</Link> : <span />}
        {/* 문서 전체 이동 — 지도에 돌아가면 방금 찬 걸음이 바로 보이게(라우터 캐시를 쓰지 않는다 · S56) */}
        <a href={mapHref} className="inline-flex min-h-[44px] items-center px-2 text-[var(--t2)] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--t1)]" data-testid="walk-stop">오늘은 여기까지</a>
      </div>
    </section>
  )
}
