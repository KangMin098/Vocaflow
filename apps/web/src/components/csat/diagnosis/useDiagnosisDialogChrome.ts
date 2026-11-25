// apps/web/src/components/csat/diagnosis/useDiagnosisDialogChrome.ts
'use client'
import { useEffect, useRef, type KeyboardEvent } from 'react'

/** Visual navigation only; callers retain persistence, routing and deletion contracts. */
export function useDiagnosisDialogChrome(tab: string) {
  const bodyRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = before
    }
  }, [])
  useEffect(() => {
    bodyRef.current?.scrollTo(0, 0)
  }, [tab])
  const onTabKey = (e: KeyboardEvent<HTMLElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
    if (!buttons.length) return
    const i = buttons.indexOf(e.target as HTMLButtonElement)
    const n =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? buttons.length - 1
          : (i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length
    e.preventDefault()
    buttons[n].click()
    buttons[n].focus()
  }
  return { bodyRef, onTabKey }
}
