// apps/web/src/components/kids/guide/PlayGuideMailCard.tsx
'use client'
// 홈 우편 자리의 잇기 카드 — 「해 봤어요」 한 번 누르면 끝(사진·녹음 없음, 진행·보상 조건 아님).
import { useState } from 'react'
import './guide-moments.css'
import { Check, Hand, Heart, Mail } from 'lucide-react'

export interface PlayGuideMailCardProps { title: string; en: string; pipKo: string; done: boolean; reply?: string | null; onDidIt: () => void }

export function PlayGuideMailCard({ title, en, pipKo, done, reply, onDidIt }: PlayGuideMailCardProps) {
  const [sent, setSent] = useState(false)
  const isDone = done || sent
  // 핍 한국어 줄은 서버가 섬 4부터만 채운다(koreanChildText) — 그 전 섬에서는 버튼·완료 표시도 아이콘으로
  const korean = pipKo.length > 0
  return <article className="guide-mail-card" data-done={isDone || undefined} aria-label={`${title} 집에서 해 볼 일${isDone ? ', 한 일' : ''}`}>
    <Mail size={36} aria-hidden className="guide-mail-icon" />
    {pipKo && <p className="guide-mail-pip break-keep">{pipKo}</p>}
    <p className="guide-mail-en" lang="en">{en}</p>
    {reply && <p className="guide-mail-reply break-keep" aria-label="보호자의 한마디"><Heart size={20} aria-hidden /> {reply}</p>}
    {isDone
      ? <span className="guide-mail-done break-keep" aria-label="한 일"><Check size={22} aria-hidden />{korean && ' 한 일'}</span>
      : <button type="button" className="kids-button guide-mail-didit break-keep" aria-label="해 봤어요" onClick={() => { setSent(true); onDidIt() }}>{korean ? '해 봤어요' : <Hand size={30} aria-hidden />}</button>}
  </article>
}
