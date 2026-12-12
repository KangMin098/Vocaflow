// apps/web/src/components/csat/goal/v2/seen.tsx
'use client'
// 새 응답지 뒤 길이 달라진 것을 한 번만 보여 준다(05 S7) — 이 기기에서 지난번에 본 값과 지금 값이 다를 때만.
//   · 머리 등급: 「4등급」 이 위로 넘어가고 「3등급」 이 올라온다(300ms) · 줄이기에서는 바로 지금 값
//   · 점검 탭 그래프: 지난번에 없던 마지막 점이 한 번 찍힌다
// 값은 계산하지 않는다 — 화면이 이미 받은 등급 · 점 키만 기억한다. 처음 보는 기기(기억 없음)에서는 움직이지 않는다.
import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

export const SEEN_GRADE = 'csat-goal-seen-grade'
export const SEEN_POINT = 'csat-goal-seen-point'

/** 지난번에 본 값 — 바뀌었으면 그 값, 같거나 기억이 없으면 null. 지금 값을 기억에 남긴다 */
export function changedSince(key: string, now: string | null): string | null {
  if (now === null) return null
  try {
    const prev = localStorage.getItem(key)
    localStorage.setItem(key, now)
    return prev !== null && prev !== now ? prev : null
  } catch { return null }
}

/** 한 번만 재는 훅 — 처음 그린 뒤 지난 값을 돌려준다(서버 그림과 맞추려고 첫 그림은 null) */
export function useChangedOnce(key: string, now: string | null, off = false): string | null {
  const [prev, setPrev] = useState<string | null>(null)
  useEffect(() => { if (!off) setPrev(changedSince(key, now)) }, [key, now, off])
  return prev
}

/** 머리의 등급 글자 — 지난번 본 등급과 다르면 한 번 넘어간다. 지난 길을 보는 동안(off)에는 기억도 움직임도 없다 */
export function GradeTurn({ grade, off = false }: { grade: number | null; off?: boolean }) {
  const reduce = useReducedMotion()
  const prev = useChangedOnce(SEEN_GRADE, grade === null ? null : String(grade), off)
  const [shown, setShown] = useState<string | null>(null)
  useEffect(() => {
    if (prev === null || reduce) { setShown(null); return }
    setShown(prev)
    const t = window.setTimeout(() => setShown(null), 450)
    return () => window.clearTimeout(t)
  }, [prev, reduce])
  const text = grade === null ? '등급 확인 전' : `${grade}등급`
  const now = shown !== null ? `${shown}등급` : text
  return (
    <span className="relative inline-flex overflow-hidden align-bottom" data-testid="head-grade" data-turned={prev !== null ? prev : undefined}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={now} initial={reduce ? { opacity: 0 } : { y: '100%', opacity: 0 }} animate={reduce ? { opacity: 1 } : { y: 0, opacity: 1 }} exit={reduce ? { opacity: 0 } : { y: '-100%', opacity: 0 }} transition={{ duration: reduce ? 0.15 : 0.3, ease: 'easeOut' }}>{now}</motion.span>
      </AnimatePresence>
      {prev !== null && <span className="sr-only" role="status">지난번 {prev}등급에서 {text}으로 바뀌었어요</span>}
    </span>
  )
}
