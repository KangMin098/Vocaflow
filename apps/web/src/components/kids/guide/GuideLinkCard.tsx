// apps/web/src/components/kids/guide/GuideLinkCard.tsx
'use client'
// A5 잇기 카드(책 끝): 그림 하나, 영어 한 문장. 섬 4부터 한국어 한 줄은 화면 읽기로만(koreanChildText — 방법 정렬 3차 §5 보이는 한국어 0). 같이 해 보기는 그림만(준비물은 보호자 화면).
import { Home, Volume2, X } from 'lucide-react'
import './guide-moments.css'
import type { GuideLinkCardProps } from './guide-types'
import { koreanChildText } from '@/lib/play-content/scope'

export function GuideLinkCard({ guide, play, onClose }: GuideLinkCardProps) {
  const link = guide.moments.link
  const together = guide.linkKind === 'together'
  const clip = link?.clip ?? null
  return <section className="guide-link-card" aria-label="집에서 해 볼 일">
    <div className="guide-link-picture" aria-hidden><Home size={72} /></div>
    {!together && link?.pipKo && koreanChildText(guide.island) && <p className="guide-link-pip kids-sr">{link.pipKo}</p>}
    {!together && link?.en && <p className="guide-link-en" lang="en">{link.en}</p>}
    <div className="guide-link-actions">
      {clip && <button type="button" className="kids-button guide-listen" onClick={() => play(clip)} aria-label="듣기"><Volume2 size={30} aria-hidden /></button>}
      <button type="button" className="kids-button guide-close" onClick={onClose} aria-label="닫기"><X size={30} aria-hidden /></button>
    </div>
  </section>
}
