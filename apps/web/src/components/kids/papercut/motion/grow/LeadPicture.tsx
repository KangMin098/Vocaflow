// apps/web/src/components/kids/papercut/motion/grow/LeadPicture.tsx
// 앱 화면의 멈춘 주인공. <img src="/kids/papercut/pip-pose-idle.webp"> 가 있던 자리에 놓는다. 누가 「나」인지, 무엇을 지녔는지, 무엇이 되게 지었는지 저절로 따른다.
// 핍이고 지은 말이 없으면 지금 그림을 그대로 쓴다(지닌 것은 PipGear 가 얹는다). 굽는 동안에는 자리만 잡아 두고, 굽지 못하면 핍 그림을 보인다.
'use client'
import { leadName } from '@/lib/play-world/friends/hero-looks'
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { craftNow, watchCraft } from '../craft/craft-state'
import { HERO_POSES, newPoseUrl, type HeroPose } from '../cast/hero-pose'
import { type Who } from './cast'
import { growthNow, leadNow, watchGrowth, wornKeepsakes } from './growth'
import { LEAD_H, LEAD_W, leadPicture } from './lead-picture'
import { PipGear } from './PipGear'
import type { Stance } from './stances'

const craftKey = () => JSON.stringify(craftNow().look), growthKey = () => JSON.stringify(growthNow())
export function LeadPicture({ pose = 'idle', who, alt, className, style }: { pose?: Stance; /** 곁 친구처럼 정해진 아이. 없으면 「나」 */ who?: Who; /** 없으면 이름 */ alt?: string; className?: string; style?: CSSProperties }) {
  const craft = useSyncExternalStore(watchCraft, craftKey, () => '{"things":[]}'), growth = useSyncExternalStore(watchGrowth, growthKey, () => ''), lead = growth ? leadNow() : 'pip', me = who ?? lead, dressed = me === lead
  const fresh = newPoseUrl(me, (HERO_POSES as readonly string[]).includes(pose) || pose === 'sit' ? (pose as HeroPose) : 'idle'), plain = me === 'pip' && (!dressed || craft === '{"things":[]}') && pose !== 'sit', [url, setUrl] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    if (plain || fresh) return
    let live = true; void leadPicture(me, pose, dressed, `${craft}|${dressed ? wornKeepsakes(growthNow().islandsDone).join() : ''}`).then(u => { if (live) setUrl(u) }); return () => { live = false }
  }, [craft, dressed, fresh, growth, me, plain, pose])
  const still = `/kids/papercut/pip-pose-${pose === 'sit' ? 'idle' : pose}.webp`, src = fresh ? fresh : plain || url === null ? still : url, name = alt ?? leadName(me)
  return <span className={className} data-lead={me} style={{ position: 'relative', display: 'inline-block', ...style }}>
    {plain && !fresh && dressed && <PipGear pose={pose} layer="back" />}
    {/* eslint-disable-next-line @next/next/no-img-element -- 이 기기에서 구운 그림(data 주소)이라 다시 줄일 것이 없다 */}
    {src ? <img src={src} alt={name} draggable={false} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain', objectPosition: '50% 100%' }} /> : <span aria-label={name} role="img" style={{ display: 'block', width: '100%', aspectRatio: `${LEAD_W} / ${LEAD_H}` }} />}
    {plain && !fresh && dressed && <PipGear pose={pose} layer="front" />}
  </span>
}
