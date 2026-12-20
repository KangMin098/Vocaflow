// apps/web/src/components/curriculum/useChoiceMotion.ts
'use client'

import { animate } from 'motion/mini'
import { useEffect, useRef } from 'react'

/** Follow the user's choice without remounting the panel or moving focus. */
export function useChoiceMotion<T extends HTMLElement>(index: number) {
  const panel = useRef<T>(null)
  const previous = useRef(index)
  useEffect(() => {
    const direction = Math.sign(index - previous.current)
    previous.current = index
    const el = panel.current
    if (!direction || !el?.animate) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const token = getComputedStyle(el).getPropertyValue('--dur-slow').trim()
    const duration = parseFloat(token) / (token.endsWith('ms') ? 1000 : 1)
    if (!(duration > 0)) return
    const transition = animate(
      el,
      {
        opacity: [0.65, 1],
        ...(!reduced.matches && { transform: ['translateX(' + direction * 14 + 'px)', 'none'] }),
      },
      { duration, ease: 'easeOut' }
    )
    const cancel = () => transition.cancel()
    reduced.addEventListener('change', cancel)
    return () => {
      reduced.removeEventListener('change', cancel)
      cancel()
    }
  }, [index])
  return panel
}
