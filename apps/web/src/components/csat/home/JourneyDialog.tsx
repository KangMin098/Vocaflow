// apps/web/src/components/csat/home/JourneyDialog.tsx
'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useCloseOnBack } from '@/lib/ui/use-close-on-back'
import { useFocusTrap } from '@/lib/ui/use-focus-trap'
import s from './system-workspace.module.css'

/** 목록은 그대로 둔다. 상세의 머리·탭·동작은 고정하고 본문만 스크롤한다. */
export function JourneyDialog({ open, onClose, title, tabs, children, footer }: { open: boolean; onClose: () => void; title: string; tabs?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const scroll = useRef(0)
  const close = useRef(onClose)
  close.current = onClose
  const id = useId()
  useCloseOnBack(open, onClose)
  useFocusTrap(open, ref)
  useEffect(() => { scroll.current=0; if(body.current) body.current.scrollTop=0 }, [title])
  useEffect(() => {
    if (!open) return
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (body.current) body.current.scrollTop = scroll.current
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close.current() } }
    document.addEventListener('keydown', escape)
    return () => { document.body.style.overflow = old; document.removeEventListener('keydown', escape) }
  }, [open])
  if (!open) return null
  return createPortal(
    <div className={s.dialogBackdrop} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={s.dialog} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} data-testid="journey-dialog" onKeyDown={e => {
        if (e.key !== 'Tab') e.stopPropagation()
        if (e.key === 'Escape') onClose()
      }}>
        <header role="presentation" className={s.dialogHead}>
          <h2 id={id}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="상세 닫기"><X size={20} aria-hidden /></button>
        </header>
        {tabs}
        <div className={s.dialogBody} ref={body} onScroll={e => { scroll.current = e.currentTarget.scrollTop }}>{children}</div>
        {footer ? <footer role="presentation" className={s.dialogFoot}>{footer}</footer> : null}
      </div>
    </div>, document.body,
  )
}
