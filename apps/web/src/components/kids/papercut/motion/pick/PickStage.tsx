// apps/web/src/components/kids/papercut/motion/pick/PickStage.tsx
// 읽고 고르기 · 읽고 잇기 · 짝 맞추기의 새 화면. 활동 판(.kids-activity-board)의 첫 아이로 한 줄 끼우면
//   <PickStage />  → 뒤에 그 섬의 그루터기 무대가 서고, 낱말은 줄에 걸린 종이가, 보기는 접힌 발로 선 종이 판이 된다.
// 활동의 규칙은 하나도 모른다: 정답 · 보기 차례 · 채점 · 도움 사다리 · 단추 이름은 부모가 그린 그대로다. 부모가 이미 적는 data-state / data-choice-state 만 보고 옷을 입힌다(pick-stage.css).
// 무대의 단계는 자람(마친 섬)을 따른다: 1 볕 · 2 줄 깃발과 긴 그림자 · 3 열쇠 빛과 떠다니는 빛가루.
'use client'
import { useState, useSyncExternalStore } from 'react'
import { useRegisterActiveScene } from '../../game-art/active-scene'
import { usePaperScreen } from '../../screen-context'
import { groupAt, growthNow, watchGrowth } from '../grow/growth'
import './pick-stage.css'

const P = '/kids/papercut'
/** 그루터기 무대는 섬마다 한 장. 아직 없는 섬은 첫 섬의 것 */
export const pickStageUrl = (island: number): string => `${P}/stage-stump-island${Math.min(6, Math.max(1, Math.round(island) || 1))}.webp`
const FLAGS = ['#f2695c', '#f8c24a', '#4fb3a5', '#6f8fe0', '#f2695c', '#f8c24a', '#4fb3a5', '#6f8fe0', '#f2695c'] as const

export function PickStage({ island, tier }: { /** 1~6. 없으면 지금 걷는 섬(마친 섬 + 1) */ island?: number; /** 없으면 자람을 따른다 */ tier?: 1 | 2 | 3 }) {
  const paper = usePaperScreen() === 'activity', done = useSyncExternalStore(watchGrowth, () => growthNow().islandsDone, () => 0), at = island ?? done + 1, level = tier ?? groupAt(done), url = pickStageUrl(at), [lost, setLost] = useState('')
  useRegisterActiveScene(paper ? 'choose' : null) // 집 · 발자국 · 달팽이 · 핍도 새 그림으로
  if (!paper) return null
  return <div className="pk-stage" data-tier={level} data-night={at >= 6 || undefined} aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element -- 화면을 덮는 무대 한 장(다른 활동 무대와 같다) */}
    <img className="pk-place" src={lost === url ? pickStageUrl(1) : url} alt="" draggable={false} onError={() => setLost(url)} />
    {level > 1 && <svg className="pk-flags" viewBox="0 0 1000 120" preserveAspectRatio="none"><path d="M-10 6 Q500 96 1010 6" fill="none" stroke="#8a5a34" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg>}
    {level > 1 && FLAGS.map((c, i) => { const u = (i + 1) / (FLAGS.length + 1); return <i key={i} className="pk-flag" style={{ left: `${u * 100}%`, top: `calc(var(--pk-flags) * ${(6 + 180 * u * (1 - u)) / 120})`, background: c, animationDelay: `${-i * 0.37}s` }} /> })}
    {level > 2 && <><b className="pk-key" />{[0, 1, 2, 3, 4, 5].map(i => <i key={i} className="pk-mote" style={{ left: `${14 + i * 14.5}%`, top: `${30 + ((i * 37) % 34)}%`, animationDelay: `${-i * 1.3}s` }} />)}</>}
  </div>
}
