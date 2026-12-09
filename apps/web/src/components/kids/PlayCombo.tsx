// apps/web/src/components/kids/PlayCombo.tsx
'use client'
import { Sparkle } from 'lucide-react'

/**
 * 연속 반짝(Duolingo 연속 정답 응원의 아이판): 한 번에 맞힌 활동이 2개 이상 이어지면 반짝이가 하나씩 늘어난다.
 * 끊겨도 벌칙·안내 없이 조용히 사라진다. 별·숙달에는 넣지 않는다.
 */
export function PlayCombo({ count }: { count: number }) {
  if (count < 2) return null
  const shown = Math.min(count, 5)
  return <div className="play-combo" role="status" aria-label={`${count}번 연속 한 번에 맞혔어요`}>
    {Array.from({ length: shown }, (_, index) => <Sparkle key={index} size={30} aria-hidden="true" />)}
  </div>
}
