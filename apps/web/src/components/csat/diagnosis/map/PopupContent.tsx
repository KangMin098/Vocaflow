// apps/web/src/components/csat/diagnosis/map/PopupContent.tsx
// Content compositions derived from the public 3B connector/access implementation.
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ChevronRight } from 'lucide-react'
import s from './popup-content.module.css'

/** Presentational only: callers retain their own data, permissions and actions. */
export function PopupSection({ id, title, description, icon: Icon, step, aside, children }: {
  id: string; title: string; description?: string; icon?: LucideIcon; step?: number; aside?: ReactNode; children: ReactNode
}) {
  return <section className={s.section} aria-labelledby={id}>
    <div className={s.heading}>{step !== undefined ? <span className={s.step} aria-label={`단계 ${step}`}>{step}</span> : Icon ? <span className={s.tile}><Icon size={18} aria-hidden="true" /></span> : null}<div className={s.headingText}><h3 id={id}>{title}</h3>{description && <p>{description}</p>}</div>{aside && <div className={s.aside}>{aside}</div>}</div>
    {children}
  </section>
}

export function PopupList({ children, label }: { children: ReactNode; label: string }) {
  return <div className={s.list} role="group" aria-label={label}>{children}</div>
}

export function PopupRow({ icon: Icon, title, description, end, onClick, testId }: {
  icon: LucideIcon; title: ReactNode; description?: ReactNode; end?: ReactNode; onClick?: () => void; testId?: string
}) {
  const content = <><span className={s.tile}><Icon size={18} aria-hidden="true" /></span><span className={s.rowText}><strong>{title}</strong>{description && <small>{description}</small>}</span>{end && <span className={s.end}>{end}</span>}{onClick && <ChevronRight size={15} aria-hidden="true" />}</>
  return onClick ? <button type="button" className={s.row} onClick={onClick} data-testid={testId}>{content}</button> : <div className={s.row} data-testid={testId}>{content}</div>
}
