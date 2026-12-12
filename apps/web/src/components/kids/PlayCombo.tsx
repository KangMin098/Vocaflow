// apps/web/src/components/kids/PlayCombo.tsx
'use client'
import { Sparkle } from 'lucide-react'
import { PlayBurst } from './PlayBurst'

/**
 * 연속 반짝(Duolingo 연속 정답 응원의 아이판): 한 번에 맞힌 활동이 2개 이상 이어지면 반짝이가 하나씩 늘어난다.
 * 끊겨도 벌칙·안내 없이 조용히 사라진다. 별·숙달에는 넣지 않는다.
 */
const CHEERS: [number, string[]][] = [[12, ['반짝 왕!', '멈출 수 없어!', '우주 최고!']], [8, ['최고야!', '전설이다!', '우와, 짱!']], [5, ['대단해!', '불꽃 같아!', '신난다!']], [3, ['잘한다!', '멋져!']]]
/** 응원 말: 단계마다 몇 가지를 돌아가며(같은 말만 반복하지 않게). */
export function cheerOf(count: number): string | null {
  const level = CHEERS.find(([from]) => count >= from)
  return level ? level[1][(count - level[0]) % level[1].length] : null
}

export function PlayCombo({ count }: { count: number }) {
  if (count < 2) return null
  const shown = Math.min(count, 5)
  // 3·5·8번째에 응원 말풍선이 한 번 튀어나온다(재미 — 벌칙·점수 없음).
  const cheer = cheerOf(count)
  return <div className="play-combo" data-level={count >= 12 ? 'blaze' : count >= 5 ? 'hot' : count >= 3 ? 'warm' : undefined} role="status" aria-label={`${count}번 연속 한 번에 맞혔어요`}>
    {Array.from({ length: shown }, (_, index) => <Sparkle key={index} size={30} aria-hidden="true" />)}
    <b key={count} className="play-combo-count" aria-hidden="true">{count}</b>
    {count % 5 === 0 && <PlayBurst key={`burst-${count}`} pieces={10} />}
    {cheer && <span key={cheer} className="play-combo-cheer break-keep" aria-hidden="true">{cheer}</span>}
  </div>
}
