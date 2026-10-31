// apps/web/src/components/csat/theater/EvidenceResizer.tsx
'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'

import styles from './theater.module.css'

const KEY = 'csat-evidence-width'
const DEFAULT = 36
const MIN = 25
const MAX = 65

export function EvidenceResizer({ panesRef }: { panesRef: RefObject<HTMLDivElement> }) {
  const [percent, setPercent] = useState(DEFAULT)
  const drag = useRef<{ x: number; percent: number } | null>(null)
  const choose = (value: number, save = true) => {
    const next = Math.max(MIN, Math.min(MAX, value))
    setPercent(next)
    panesRef.current?.style.setProperty('--csat-workspace-split', `minmax(0, ${next}fr) minmax(0, ${100 - next}fr)`)
    panesRef.current?.style.setProperty('--evidence-ratio', String(next / 100))
    if (save) {
      try { localStorage.setItem(KEY, String(next)) } catch { /* 폭 조절은 저장소 없이도 작동한다. */ }
    }
  }

  useEffect(() => {
    let saved = DEFAULT
    try {
      const raw = localStorage.getItem(KEY)
      if (raw !== null && Number.isFinite(Number(raw))) saved = Number(raw)
    } catch { /* 기본 비율을 쓴다. */ }
    choose(saved, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div
    role="separator" aria-label="근거·관계와 설명·판단 폭 조절" aria-orientation="vertical"
    aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={Math.round(percent)} aria-valuetext={`근거·관계 ${Math.round(percent)}%`}
    tabIndex={0} className={styles.evidenceResizer} data-testid="evidence-resizer"
    onPointerDown={(e) => {
      e.preventDefault()
      e.currentTarget.focus()
      drag.current = { x: e.clientX, percent }
      e.currentTarget.setPointerCapture(e.pointerId)
    }}
    onPointerMove={(e) => {
      const width = (panesRef.current?.clientWidth ?? 0) - 30
      if (drag.current && width > 0) choose(drag.current.percent + (e.clientX - drag.current.x) / width * 100, false)
    }}
    onPointerUp={(e) => {
      if (!drag.current) return
      choose(percent)
      drag.current = null
      e.currentTarget.releasePointerCapture(e.pointerId)
    }}
    onLostPointerCapture={() => { drag.current = null }}
    onPointerCancel={() => { drag.current = null; choose(percent) }}
    onDoubleClick={() => choose(DEFAULT)}
    onKeyDown={(e) => {
      const next = e.key === 'ArrowLeft' ? percent - 3 : e.key === 'ArrowRight' ? percent + 3 : e.key === 'Home' ? MIN : e.key === 'End' ? MAX : null
      if (next === null) return
      e.preventDefault()
      e.stopPropagation()
      choose(next)
    }}
  />
}
