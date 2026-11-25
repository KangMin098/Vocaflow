// apps/web/src/components/csat/home/ExploreEntry.tsx
'use client'

import Link from 'next/link'
import { ArrowRight, Search } from 'lucide-react'
import { useState } from 'react'

import { track } from '@/lib/analytics/client'
import { EMPTY_SELECTION, finderItemHref } from '@/lib/csat/item-finder'
import { ItemFinderDialog } from '../browse/ItemFinderDialog'
import { EvidenceArt, ExploreFlow } from '../browse/TypeClue'
import s from '../browse/explore.module.css'

export function ExploreEntry() {
  const [open, setOpen] = useState(false)
  return <>
    <section className={s.entry} aria-label="기출 탐구" data-testid="home-explore-entry">
      <EvidenceArt compact />
      <div className={s.entryText}><h2>한 문항에서, 다음 문항으로</h2><p>처음이라면 문항 하나를 골라, 내가 고른 근거에서 풀이 기준을 찾아보세요.</p><ExploreFlow /></div>
      <div className={s.entryActions}>
        <button type="button" className={s.primary} aria-haspopup="dialog" onClick={() => { track({name:'csat_path_chosen',props:{axis:'finder',need:'none',origin:'home',action:'open'}}); setOpen(true) }}><Search size={15} aria-hidden />기출 찾기</button>
        <Link className={s.secondary} href="/csat/browse">전체 기출<ArrowRight size={14} aria-hidden /></Link>
      </div>
    </section>
    {open ? <ItemFinderDialog origin="home" initial={EMPTY_SELECTION} browseContext={{fromMap:true}} hrefFor={id => finderItemHref(id, {fromMap:true})} onClose={() => setOpen(false)} /> : null}
  </>
}
