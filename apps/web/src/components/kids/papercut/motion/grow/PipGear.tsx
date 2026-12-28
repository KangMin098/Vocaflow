// apps/web/src/components/kids/papercut/motion/grow/PipGear.tsx
// 앱 화면(홈 · 게임 무대 · 마침)의 한 장짜리 핍에게 지닌 것을 입히는 부품. 핍 그림과 똑같은 크기의 상자에 뒤(back)와 앞(front) 두 번 놓는다.
//   <span style="position:relative"><PipGear pose="idle" layer="back"/><img src="pip-pose-idle.webp"/><PipGear pose="idle" layer="front"/></span>
// 핍이 「나」일 때만 그린다. 누가 「나」이든 되는 부품은 LeadPicture 다.
// 모자는 그림에 이미 그려져 있어 차장 모자가 그 위를 덮는다. 지닌 것이 없으면 아무것도 그리지 않는다. 읽어 주는 글을 붙이지 않는다(꾸밈이 아니라 핍의 일부라 핍의 이름에 들어 있다).
'use client'
import { useSyncExternalStore, type CSSProperties } from 'react'
import atlas from './gear-atlas.json'
import { GEAR_ATLAS } from './gear'
import { growthNow, leadNow, watchGrowth, wornKeepsakes, type Keepsake } from './growth'
import { layeredOf } from '../rig/layered-art'
import { hasPose, layGear, POSES } from './still-gear'

/** pose = 핍 그림 이름에서 'pip-pose-' 를 뺀 것(idle · point · wave · cheer · nope · think · listen · walk-a · walk-b · sleepy · read) 또는 'pip-sit'. 입 모양만 다른 그림(mouth-a …)은 idle */
export function PipGear({ pose, layer, worn, className, style }: { pose: string; layer: 'back' | 'front'; /** 없으면 지금 진도 */ worn?: readonly Keepsake[]; className?: string; style?: CSSProperties }) {
  const done = useSyncExternalStore(watchGrowth, () => growthNow().islandsDone, () => 0), pip = useSyncExternalStore(watchGrowth, () => leadNow() === 'pip' && !layeredOf('pip'), () => true), list = worn ?? wornKeepsakes(done), name = hasPose(pose) ? pose : hasPose(`pip-pose-${pose}`) ? (`pip-pose-${pose}` as const) : 'pip-pose-idle'
  if (!list.length || !pip) return null
  const [w, h] = POSES[name as keyof typeof POSES].size, laid = layGear(name as keyof typeof POSES, list).filter(p => p.back === (layer === 'back'))
  return <svg className={className} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true" data-pip-gear={layer} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none', ...style }}>
    {laid.map(p => { const f = atlas.pieces[p.piece]; return <g key={p.piece} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${((p.r * 180) / Math.PI).toFixed(2)}) scale(${p.sx.toFixed(4)} ${p.sy.toFixed(4)})`}><svg x={-f.w / 2} y={-f.h / 2} width={f.w} height={f.h} viewBox={`${f.x} ${f.y} ${f.w} ${f.h}`}><image href={GEAR_ATLAS} width={atlas.size[0]} height={atlas.size[1]} /></svg></g> })}
  </svg>
}
