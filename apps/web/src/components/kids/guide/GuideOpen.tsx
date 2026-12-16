// apps/web/src/components/kids/guide/GuideOpen.tsx
// A2 열기(학습자 §4.1 · 보완 「핍이 이끄는 방식」) — 근거 쪽이 아닌 그림, 영어 질문 한 문장, 미리 답하기. 고른 뒤 정답 표시 없음·별 없음.
// 핍 판은 한국어 소리·글 없이 이끈다: 영어 질문을 한 번 들려주고, 보기 단추가 차례로 반짝이며 핍이 그쪽을 가리킨다. 고르면 핍이 책을 펼친다.
'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, Volume2 } from 'lucide-react'
import type { GuideOpenProps } from './guide-types'
import './guide.css'

export function GuideOpen({ guide, image, imageAlt, lead, play, onEstimate }: GuideOpenProps) {
  const [picked, setPicked] = useState<string | null>(null)
  const sent = useRef(false)
  const clip = guide.moments.open?.clip ?? null
  const pip = lead === 'pip'
  // 핍 판만 질문을 스스로 들려준다(영어 한 문장). 어른 판은 어른이 말하거나 띠의 「듣기」.
  useEffect(() => { if (pip && clip) play(clip) }, [pip, clip, play])
  const finish = (value: string) => { if (sent.current) return; sent.current = true; onEstimate(value) }
  useEffect(() => {
    if (picked === null) return
    const timer = setTimeout(() => finish(picked), 1200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked])
  return <section className="guide-open" aria-label="미리 답하기" data-cue={pip && picked === null ? 'options' : undefined}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="guide-open-picture" src={image} alt={imageAlt} />
    <div className="guide-question-row">
      {pip && /* eslint-disable-next-line @next/next/no-img-element */ <img className="guide-pip" data-pose={picked === null ? 'point' : 'open-book'} src="/kids/pip-guide.svg" alt="" aria-hidden />}
      <p className="guide-question" lang="en">{guide.questionEn}</p>
      {clip && <button type="button" className="guide-next" onClick={() => play(clip)} aria-label="질문 다시 듣기"><Volume2 aria-hidden="true" /></button>}
    </div>
    <div className="guide-options" role="group" aria-label="보기">
      {guide.options.map((option, i) => {
        const value = String(option)
        return <button key={value} type="button" className="guide-option" lang="en" style={{ ['--cue-i' as string]: i }} aria-pressed={picked === value} disabled={picked !== null} onClick={() => setPicked(value)}>{value}</button>
      })}
    </div>
    {picked !== null && <div className="guide-after" role="status" data-testid="guide-after" aria-label="읽고 나서 알아보자">
      <BookOpen size={32} aria-hidden />
      <button type="button" className="guide-next" onClick={() => finish(picked)} aria-label="책 읽으러 가기"><ArrowRight aria-hidden="true" /></button>
    </div>}
  </section>
}
