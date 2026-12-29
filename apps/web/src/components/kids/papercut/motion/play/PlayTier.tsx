// apps/web/src/components/kids/papercut/motion/play/PlayTier.tsx
// 놀이 여섯(성문 다리 · 문장 기차 · 그림자 극장 · 시장 저울 · 우체국 · 바람 철길)의 무대를 자람의 단계에 맞춘다. 놀이의 규칙은 모른다.
//   1 지금 그대로 — 환한 낮 · 2 늦은 오후 — 비낀 볕, 지나가는 구름 그림자, 날리는 종이 잎 · 3 저녁 — 하늘이 물들고 창과 등에 불이 켜지고 반딧불이 난다
// 누를 것과 글자가 있는 아래쪽 · 간판은 어두워지지 않는다(--pt-keep). 장면 그림(canvas) 위, 단추와 글자(DOM) 아래에 둔다.
'use client'
import { useSyncExternalStore, type CSSProperties } from 'react'
import { AnswerPip } from '../cast/AnswerPip'
import { useLeadWho } from '../cast/hero-pose'
import { groupOf } from '../grow/cast'
import { groupAt, growthNow, journey, watchGrowth } from '../grow/growth'
import type { Answer } from '../grow/react'
import { heroPoseUrl, newPoseUrl, type HeroPose } from '../cast/hero-pose'
import './play-tier.css'

export type PlayPlace = 'castle' | 'valley' | 'theatre' | 'orchard' | 'post'
/** 불이 켜지는 자리(무대의 %): 가로 · 세로 · 지름 */
const LAMPS: Record<PlayPlace, readonly (readonly [number, number, number])[]> = {
  castle: [], valley: [[14.6, 45.6, 7], [17.4, 44.4, 9], [20.6, 45.4, 6]], theatre: [[5.9, 39, 20], [94.1, 39, 20]],
  orchard: [[9, 12, 11], [23, 14.6, 11], [77, 14.6, 11], [91, 12, 11]], post: [[7.6, 33, 17], [92.4, 33, 17], [50, 45, 22]],
}
export const usePlayTier = (): 1 | 2 | 3 => useSyncExternalStore(watchGrowth, () => groupAt(growthNow().islandsDone), () => 1)

export function PlayTier({ place, tier }: { place: PlayPlace; /** 없으면 자람을 따른다 */ tier?: 1 | 2 | 3 }) {
  const grown = usePlayTier(), level = tier ?? grown
  if (level === 1) return null
  return <div className="pt-air" data-place={place} data-tier={level} aria-hidden="true">
    <i className="pt-tone" />
    {place !== 'theatre' && <><i className="pt-ray" /><i className="pt-cloud" /></>}
    {level === 2 && place !== 'theatre' && [0, 1, 2, 3, 4].map(i => <i key={i} className="pt-leaf" style={{ left: `${8 + i * 21}%`, animationDelay: `${-i * 2.3}s`, animationDuration: `${10 + (i % 3) * 2.4}s` }} />)}
    {(level === 3 || place === 'theatre') && LAMPS[place].map(([x, y, d], i) => <i key={i} className="pt-lamp" style={{ left: `${x}%`, top: `${y}%`, width: `${d}%`, animationDelay: `${-i * 0.7}s` }} />)}
    {level === 3 && place !== 'theatre' && [0, 1, 2, 3, 4, 5, 6].map(i => <i key={i} className="pt-star" style={{ left: `${5 + ((i * 41) % 90)}%`, top: `${4 + ((i * 17) % 22)}%`, animationDelay: `${-i * 0.9}s` }} />)}
    {level === 3 && [0, 1, 2, 3, 4, 5].map(i => <i key={i} className="pt-fly" style={{ left: `${7 + ((i * 37) % 86)}%`, top: `${46 + ((i * 23) % 24)}%`, animationDelay: `${-i * 1.1}s` }} />)}
  </div>
}

/** 놀이 곁에 선 주인공. 아이의 답에 몸으로 답한다(맞음 · 다시 해 보기 · 도움 받음). 자리는 무대의 %: 발의 가로 · 세로, 키 */
export function PlayHero({ at, answer = null, turn = 0, reduced, paused }: { at: readonly [x: number, y: number, tall: number]; answer?: Answer | null; turn?: number; reduced?: boolean; paused?: boolean }) {
  const who = useLeadWho(), tall = at[2] * (groupOf(who) === 3 ? 1.1 : 1), box: CSSProperties = { left: `${at[0]}%`, top: `${at[1]}%`, height: `${tall / 0.72}%` }
  return <div className="pt-hero" style={box} aria-hidden="true"><AnswerPip answer={answer} turn={turn} reduced={reduced} paused={paused} style={{ width: '100%', height: '100%' }} /></div>
}

const HEAD = { 1: [0.5, 0.31, 1.62], 2: [0.5, 0.25, 1.95], 3: [0.5, 0.2, 2.6] } as const // 머리의 가운데(그림의 비율)와 크기
const NEW_HEAD = { 1: [0.5, 0.31, 1.7], 2: [0.5, 0.25, 2.2], 3: [0.5, 0.21, 2.7] } as const // 새 그림은 머리가 다른 자리다
/** 기관실 창의 얼굴: 멈춘 그림의 머리만 */
export function HeroFace({ pose = 'idle', className }: { pose?: HeroPose; className?: string }) {
  const who = useLeadWho(), [x, y, z] = (newPoseUrl(who, pose) ? NEW_HEAD : HEAD)[groupOf(who)]
  // eslint-disable-next-line @next/next/no-img-element -- 창 안의 작은 얼굴
  return <span className={className} aria-hidden="true" style={{ overflow: 'hidden', display: 'block' }}><img src={heroPoseUrl(who, pose)} alt="" draggable={false} style={{ position: 'absolute', width: `${z * 100}%`, maxWidth: 'none', left: `${50 - x * z * 100}%`, top: '50%', transform: `translateY(${-y * 100}%)` }} /></span>
}
/** 관객: 지금까지 만난 주인공들(1 → 2 → 3)의 앉은 뒷그림자. 첫 무리는 지금처럼 혼자 */
export function PlayCrowd({ className }: { className?: string }) {
  useSyncExternalStore(watchGrowth, () => JSON.stringify(growthNow()), () => '')
  return <span className={className} aria-hidden="true">{journey().map(w => /* eslint-disable-next-line @next/next/no-img-element */ <img key={w} src={w === 'pip' && !newPoseUrl(w, 'sleepy') ? '/kids/papercut/castle/pip-sit.webp' : heroPoseUrl(w, 'sleepy')} alt="" draggable={false} data-group={groupOf(w)} />)}</span>
}
