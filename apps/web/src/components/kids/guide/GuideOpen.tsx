// apps/web/src/components/kids/guide/GuideOpen.tsx
// A2 열기(학습자 §4.1) — 근거 쪽이 아닌 그림, 질문 소리, 미리 답하기. 고른 뒤 정답 표시 없음·별 없음.
'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Volume2 } from 'lucide-react'
import type { GuideOpenProps } from './guide-types'
import './guide.css'

export function GuideOpen({ guide, image, imageAlt, lead, play, onEstimate }: GuideOpenProps) {
  const [picked, setPicked] = useState<string | null>(null)
  const sent = useRef(false)
  const moment = guide.moments.open
  // 핍 판만 질문을 스스로 들려준다(핍 대사 클립 → 없으면 영어 질문 클립). 어른 판은 어른이 말하거나 띠의 「듣기」.
  const clip = lead === 'pip' ? moment?.pipClip ?? moment?.clip ?? null : null
  useEffect(() => { if (clip) play(clip) }, [clip, play])
  const finish = (value: string) => { if (sent.current) return; sent.current = true; onEstimate(value) }
  useEffect(() => {
    if (picked === null) return
    const timer = setTimeout(() => finish(picked), 1200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked])
  const replay = moment?.clip ?? moment?.pipClip ?? null
  return <section className="guide-open" aria-label="미리 답하기">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="guide-open-picture" src={image} alt={imageAlt} />
    <div className="guide-question-row">
      <p className="guide-question" lang="en">{guide.questionEn}</p>
      {replay && <button type="button" className="guide-next" onClick={() => play(replay)} aria-label="질문 다시 듣기"><Volume2 aria-hidden="true" /></button>}
    </div>
    {lead === 'pip' && moment?.pipKo && <p className="guide-band-tip" style={{ color: 'inherit', textAlign: 'center' }}>{moment.pipKo}</p>}
    <div className="guide-options" role="group" aria-label="보기">
      {guide.options.map(option => {
        const value = String(option)
        return <button key={value} type="button" className="guide-option" lang="en" aria-pressed={picked === value} disabled={picked !== null} onClick={() => setPicked(value)}>{value}</button>
      })}
    </div>
    {picked !== null && <div className="guide-after" role="status" data-testid="guide-after">
      <span>읽고 나서 알아보자</span>
      <button type="button" className="guide-next" onClick={() => finish(picked)} aria-label="책 읽으러 가기"><ArrowRight aria-hidden="true" /></button>
    </div>}
  </section>
}
