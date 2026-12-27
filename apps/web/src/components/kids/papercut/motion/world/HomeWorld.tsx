// apps/web/src/components/kids/papercut/motion/world/HomeWorld.tsx
// 홈 배경 한 장(단계 2 · 3). 부모는 이것을 home1-far · mid · front 세 장 대신 맨 뒤에 깔고, 핍 · 돌 · 책 · 단추는 지금처럼 위에 그린다.
// 단계 1 이면 아무것도 그리지 않는다 → 부모가 지금 홈을 그대로 쓴다. 장면을 세우지 못하면 onFallback.
'use client'
import { useEffect, useMemo } from 'react'
import { PixiStage } from '../PixiStage'
import { groupAt, type Growth } from '../grow/growth'
import { setAir } from './air'
import { marksOf, timeAt, type HomeTime, type HomeWeather } from './home-plan'
import { buildHomeScene } from './home-scene'

export function HomeWorld({ growth, time, weather = 'clear', people = false, reduced = false, paused, listening, onReady, onFallback, className }: {
  growth: Growth
  /** 없으면 기기의 지금 시각 */
  time?: HomeTime
  weather?: HomeWeather
  people?: boolean
  reduced?: boolean
  paused?: boolean
  listening?: () => boolean
  onReady?: () => void
  onFallback?: (reason: string) => void
  className?: string
}) {
  const tier = groupAt(growth.islandsDone), marks = marksOf(growth), when = useMemo(() => time ?? timeAt(new Date().getHours()), [time])
  // 홈의 때와 날씨를 전환 · 유닛 마침이 이어받는다(비 오는 홈 → 비 오는 바다)
  useEffect(() => { setAir({ time, weather }) }, [time, weather])
  if (tier === 1) return null
  return <PixiStage key={`${tier}-${marks}-${when}-${weather}`} name="home-world" className={className} style={{ position: 'absolute', inset: 0 }} reduced={reduced} paused={paused} onReady={onReady} onFallback={onFallback} build={ctx => buildHomeScene(ctx, { tier, marks, time: when, weather, people, listening })} />
}
