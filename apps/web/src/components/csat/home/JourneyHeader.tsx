// apps/web/src/components/csat/home/JourneyHeader.tsx
import Link from 'next/link'
import type { ReactNode } from 'react'

import s from './system-workspace.module.css'

export type JourneyKind = 'explore' | 'review' | 'record' | 'criteria' | 'practice' | 'intro'

/** 자체 제작 도해: 학습 활동의 관계만 그린다. 문항·정답·성취 수치를 대신하지 않는다. */
export function JourneyArt({ kind }: { kind: JourneyKind }) {
  return <svg className={s.art} viewBox="0 0 220 116" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3">
    {kind === 'record' ? <><rect x="26" y="15" width="168" height="90" rx="12" fill="var(--bg)"/><path d="M26 40h168M56 8v16M164 8v16"/>{[0,1,2,3].map(i=><g key={i}><rect x={44+i*35} y="53" width="20" height="16" rx="4" fill={i===1?'var(--csat-ref-green-200, #e1f0e8)':'var(--bg2)'}/><rect x={44+i*35} y="78" width="20" height="12" rx="4" fill="var(--bg2)"/></g>)}</> : kind === 'review' ? <><path d="M52 25C140-7 207 61 167 90M170 71l-3 19 20-2M164 95C80 127 9 53 50 26M30 29l20-3-1 20"/><rect x="75" y="38" width="66" height="43" rx="10" fill="var(--csat-ref-sky-200, #e9eef3)"/><path d="m93 59 10 10 22-25"/></> : kind==='criteria' ? <><rect x="30" y="14" width="100" height="88" rx="10" fill="var(--bg)"/><path d="M47 37h64M47 51h48M47 65h60M47 79h34"/><rect x="112" y="34" width="77" height="55" rx="10" fill="var(--csat-ref-purple-200, #eeedf9)"/><path d="m130 60 10 10 25-25"/></> : <><rect x="14" y="20" width="67" height="76" rx="10" fill="var(--bg)"/><path d="M27 38h40M27 50h30M27 63h36M27 76h22M81 57h27m-7-6 7 6-7 6M108 57c20 0 18-25 37-25M108 57c20 0 18 25 37 25"/><rect x="145" y="15" width="61" height="34" rx="10" fill="var(--csat-ref-green-200, #e1f0e8)"/><rect x="145" y="65" width="61" height="34" rx="10" fill="var(--csat-ref-sky-200, #e9eef3)"/><path d="M157 32h37M157 82h37"/></>}
  </svg>
}

export function JourneyHeader({ title, description, kind, children }: { title: string; description: string; kind: JourneyKind; children?: ReactNode }) {
  return <header role="presentation" className={s.pageHeader} data-testid="journey-header"><div><h1>{title}</h1><p>{description}</p>{children ? <div className={s.headerActions}>{children}</div> : null}</div><JourneyArt kind={kind}/></header>
}

export function CriteriaTabs({ current }: { current: 'saved' | 'connections' }) {
  return <nav className={s.viewTabs} aria-label="내 기준 보기"><Link href="/csat/criteria" aria-current={current==='saved'?'page':undefined}>담은 기준</Link><Link href="/csat/formulas" aria-current={current==='connections'?'page':undefined}>유형과 출처</Link></nav>
}
