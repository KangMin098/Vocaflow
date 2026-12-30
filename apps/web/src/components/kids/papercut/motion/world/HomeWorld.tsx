// apps/web/src/components/kids/papercut/motion/world/HomeWorld.tsx
// 홈 배경 한 장(단계 2 · 3). 부모는 이것을 home1-far · mid · front 세 장 대신 맨 뒤에 깔고, 핍 · 돌 · 책 · 단추는 지금처럼 위에 그린다.
// 단계 1 이면 아무것도 그리지 않는다 → 부모가 지금 홈을 그대로 쓴다. 장면을 세우지 못하면 onFallback.
'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PixiStage, type SceneContext } from '../PixiStage'
import { groupAt, type Growth } from '../grow/growth'
import { warmWaits } from '../wait/WaitStage'
import { setAir } from './air'
import { animeNow } from './anime'
import { warmNext } from './warm'
import { marksOf, timeAt, type HomeTime, type HomeWeather } from './home-plan'
import { buildHomeScene, type HomeHandle } from './home-scene'

export function HomeWorld({ growth, time, weather = 'clear', people = false, known, onWord, reduced = false, paused, listening, onReady, onFallback, className }: {
  growth: Growth
  /** 없으면 기기의 지금 시각 */
  time?: HomeTime
  weather?: HomeWeather
  /** 주인공과 곁 친구가 홈에서 스스로 산다. true 면 부모는 멈춘 주인공(ph-pip)을 그리지 않는다. 'friends' 면 곁 친구만 살고 멈춘 주인공과 겹치지 않는다(앞선 아이가 없는 무리 1 은 아무것도 달라지지 않는다). 단계 1 에서도 켜면 지금 홈의 그림 위에 산다(끄면 단계 1 은 아무것도 그리지 않는다) */
  people?: boolean | 'friends'
  /** 아이가 배운 낱말(소문자). 주면 홈의 물건 · 몸을 눌러 그 낱말로 답하게 한다. 없으면 누를 것이 없다 */
  known?: ReadonlySet<string> | readonly string[]
  /** 그 낱말의 녹음을 들려준다. 녹음이 없는 낱말은 known 에서 뺀다. 세거나 저장하지 않는다 */
  onWord?: (word: string) => void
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
  const scene = useRef<HomeHandle | null>(null), [said, setSaid] = useState<{ word: string; x: number; y: number; n: number } | null>(null), set = useMemo(() => new Set(known), [known])
  useEffect(() => { warmWaits() }, [])
  useEffect(() => { if (!animeNow()) return; const id = window.setTimeout(() => warmNext(growth), 2500); return () => window.clearTimeout(id) }, [growth])
  useEffect(() => { if (!said) return; const id = window.setTimeout(() => setSaid(null), 1500); return () => window.clearTimeout(id) }, [said])
  const live = useRef({set,onWord})
  live.current = {set,onWord}
  const build = useCallback(async (ctx: SceneContext) => (scene.current = await buildHomeScene(ctx, { tier, marks, time: when, weather, people, listening, onHabit: word => live.current.onWord?.(word) })), [tier, marks, when, weather, people]) // eslint-disable-line react-hooks/exhaustive-deps -- listening 은 장면이 부를 때 읽는다
  if (tier === 1 && !people) return null
  const tap = (e: React.MouseEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(), got = scene.current?.touch((e.clientX - b.left) * (e.currentTarget.clientWidth / b.width), (e.clientY - b.top) * (e.currentTarget.clientHeight / b.height), w => live.current.set.has(w)); if (!got) return; if (got.word) { onWord?.(got.word); setSaid(q => ({ word: got.word!, x: got.x, y: got.y, n: (q?.n ?? 0) + 1 })) } }
  return <>
    <PixiStage key={`${tier}-${marks}-${when}-${weather}-${people}`} name="home-world" className={className} style={{ position: 'absolute', inset: 0 }} reduced={reduced} paused={paused} onReady={onReady} onFallback={onFallback} build={build} />
    {set.size > 0 && <div data-home-touch="" onClick={tap} style={{ position: 'absolute', inset: 0, pointerEvents: 'auto', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}>
      {said && <span key={said.n} aria-live="polite" style={{ position: 'absolute', left: `clamp(72px, ${said.x}px, calc(100% - 72px))`, top: Math.max(58, said.y), transform: 'translate(-50%, -100%)', padding: '4px 20px 9px', borderRadius: 18, background: '#fff8e6', color: '#3b3247', font: "700 34px/1.2 var(--pc-font-read, 'Andika', 'Baloo 2', ui-rounded, system-ui, sans-serif)", boxShadow: '0 4px 0 #e3cfa2, 0 8px 10px rgb(40 70 90 / .22)', whiteSpace: 'nowrap', pointerEvents: 'none' }}>{said.word}</span>}
    </div>}
  </>
}
