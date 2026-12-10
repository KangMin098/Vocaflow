// apps/web/src/components/kids/PlayInterestPicker.tsx
'use client'
// 보호자 화면: 아이와 함께 관심사 2개 고르기(설계 L5). 도서관 추천 순서만 바뀐다 — 진도·난이도는 그대로.
import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { INTERESTS, MAX_INTERESTS, readInterests, writeInterests, type InterestId } from '@/lib/play-content/interests'

export function PlayInterestPicker({ childId }: { childId: string }) {
  const [chosen, setChosen] = useState<InterestId[]>(() => readInterests(childId))
  function toggle(id: InterestId) {
    const next = chosen.includes(id) ? chosen.filter(item => item !== id) : chosen.length < MAX_INTERESTS ? [...chosen, id] : [chosen[1], id]
    setChosen(next); writeInterests(childId, next)
  }
  return <section className="play-interest-picker" aria-label="아이 관심사">
    <h3><Sparkles aria-hidden size={24} /> 좋아하는 이야기 (2개까지)</h3>
    <p>아이와 함께 골라 주세요. 도서관에서 이 이야기가 담긴 책이 먼저 보여요. 진도와 난이도는 바뀌지 않아요. 이 기기에만 저장해요.</p>
    <div className="play-interest-options" role="group" aria-label="관심사 고르기">
      {INTERESTS.map(item => <button key={item.id} type="button" className="kids-button" aria-pressed={chosen.includes(item.id)} onClick={() => toggle(item.id)}>{item.ko}</button>)}
    </div>
  </section>
}
