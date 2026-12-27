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
  // 핍 한국어 줄(서버가 섬 4부터만 채운다)·보호자 한마디는 화면 읽기로만 — 보이는 것은 영어 한 줄과 아이콘(방법 정렬 3차 §5).
  return <article className="guide-mail-card" data-done={isDone || undefined} aria-label={`${title} 집에서 해 볼 일${isDone ? ', 한 일' : ''}`}>
    <Mail size={36} aria-hidden className="guide-mail-icon" />
    {pipKo && <p className="guide-mail-pip kids-sr">{pipKo}</p>}
    <p className="guide-mail-en" lang="en">{en}</p>
    {reply && <p className="guide-mail-reply"><Heart size={20} aria-hidden /><span className="kids-sr">보호자의 한마디 {reply}</span></p>}
    {isDone
      ? <span className="guide-mail-done break-keep" aria-label="한 일"><Check size={22} aria-hidden /></span>
      : <button type="button" className="kids-button guide-mail-didit break-keep" aria-label="해 봤어요" onClick={() => { setSent(true); onDidIt() }}><Hand size={30} aria-hidden /></button>}
  </article>
}
