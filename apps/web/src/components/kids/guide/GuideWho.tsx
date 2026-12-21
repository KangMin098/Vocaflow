// apps/web/src/components/kids/guide/GuideWho.tsx
// A1 누구랑 할까 — 그림 단추 둘(학습자 §3 차례 0). 글자는 최소, 그림이 먼저.
'use client'
import { Users } from 'lucide-react'
import type { GuideWhoProps } from './guide-types'
import './guide.css'

export function GuideWho({ onPick }: GuideWhoProps) {
  return <div className="guide-who" role="group" aria-label="누구랑 읽을까요">
    <button type="button" className="guide-who-button" data-lead="adult" onClick={() => onPick('adult')}>
      <Users aria-hidden="true" />
      <span lang="en" aria-hidden="true">Grown-up</span><span className="kids-sr">어른이랑</span>
    </button>
    <button type="button" className="guide-who-button" data-lead="pip" onClick={() => onPick('pip')}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/kids/pip-guide.svg" alt="" />
      <span lang="en" aria-hidden="true">Pip</span><span className="kids-sr">핍이랑</span>
    </button>
  </div>
}
