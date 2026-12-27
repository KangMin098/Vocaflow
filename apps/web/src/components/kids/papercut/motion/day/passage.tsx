// apps/web/src/components/kids/papercut/motion/day/passage.tsx
// 섬에서 섬으로 넘어가는 순간을 하루 흐름에 놓는 곳.
//   · 섬의 서른째 유닛을 마친 날(UnitEndGate): 상징물이 다 지어진 뒤 떠난다. 다음 섬은 아직 구름 속이다 — 여는 것은 서버의 소리 찾기(승급)다.
//   · 다음 섬의 첫 유닛 첫날을 처음 연 때(useArrival): 열린 섬의 수업이 왔다는 것이 곧 섬이 열렸다는 뜻이라 구름이 걷힌다. 기기에서 섬마다 한 번.
//   · 섬 6 을 마친 날: 떠남에 이어 열린 바다의 등대와 책 섬.
// 그림이 늦으면 기다리게 하지 않고 넘어간다. 기록 · 보상을 만들지 않는다.
'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { KidsCourse } from '@/components/kids/contracts'
import { reducedMotion } from '../../PapercutRoot'
import type { Gift, PassageAssets, PassageKind } from '../world/passage-scene'
import { friendArt, friendOf } from '../rig/friend-rig'

const P = '/kids/papercut'
export const PASSAGE_ART: PassageAssets = {
  bg: `${P}/world/sea-bg.webp`, waves: [`${P}/world/sea-wave-1.webp`, `${P}/world/sea-wave-2.webp`], clouds: [`${P}/map-cloud-a.webp`, `${P}/map-cloud-b.webp`, `${P}/map-cloud-c.webp`],
  boat: `${P}/map-boat.webp`, pip: `${P}/body/body-atlas.webp`, mound: `${P}/prop-bookmound.webp`, flag: `${P}/flag-a.webp`,
}
/** 7 = 열린 바다의 등대 섬 */
export const islandPicture = (n: number): string => `${P}/map-island-${n > 6 ? 'open-sea' : n}.webp`
export type PassageStep = { kind: PassageKind; from?: string; to: string; berthed?: boolean; /** 그 섬의 친구가 건네는 것 */ gift?: Gift }
/** 섬마다 건네주는 친구. 섬 1 은 이야기를 들려주던 나팔새 */
export const giftOf = (island: number): Gift => { const name = friendOf(island); return { island, giver: name ? { name, atlas: friendArt(name) } : { still: `${P}/prop-hornbird.webp` } } }
const GEAR = `${P}/grow/gear-atlas.webp`
/** 이 섬을 다 마쳤을 때 이어지는 장면들 */
export const passagesAfter = (island: number): PassageStep[] => [{ kind: 'leave', from: islandPicture(island), to: islandPicture(island + 1), gift: giftOf(island) }, ...(island === 6 ? [{ kind: 'sea' as const, to: islandPicture(7), berthed: true }] : [])]
export const passageImages = (steps: readonly PassageStep[]): string[] => [...new Set([PASSAGE_ART.bg, ...PASSAGE_ART.waves, ...PASSAGE_ART.clouds, PASSAGE_ART.boat, PASSAGE_ART.pip, PASSAGE_ART.mound, PASSAGE_ART.flag, ...steps.flatMap(s => [s.to, ...(s.from ? [s.from] : []), ...(s.gift ? [GEAR, 'still' in s.gift.giver ? s.gift.giver.still : s.gift.giver.atlas] : [])])])]
export const loadPassage = () => import('../world/IslandOpening').then(m => m.IslandPassage)
const IslandPassage = dynamic(loadPassage, { ssr: false })

/** 장면이 서로 녹아드는 시간 */
export const MELT_MS = 420
/** 장면들을 이음매 없이 잇는다: 다음 것은 뒤에 미리 세워 멈춰 두었다가, 앞의 것이 옅어지는 동안 움직이기 시작한다. go = 거짓이면 첫 장면도 멈춰 둔다 */
export function PassageRun({ steps, go = true, length, reduced, onReady, onEnd }: { steps: readonly PassageStep[]; go?: boolean; length: 'full' | 'short'; reduced: boolean; onReady?: () => void; onEnd: () => void }) {
  const [at, setAt] = useState(0), [gone, setGone] = useState(-1), timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(timer.current), [])
  const end = (i: number) => { if (i !== at) return; if (i + 1 >= steps.length) { onEnd(); return } setAt(i + 1); timer.current = setTimeout(() => setGone(i), reduced ? 0 : MELT_MS) }
  return <>{steps.map((s, i) => (i <= gone || i > at + 1 ? null : (
    <div key={i} data-passage={s.kind} data-on={i === at ? '' : undefined} aria-hidden={i === at ? undefined : true} style={{ position: 'absolute', inset: 0, zIndex: steps.length - i, opacity: i < at ? 0 : 1, transition: reduced ? 'none' : `opacity ${MELT_MS}ms ease`, pointerEvents: i === at ? 'auto' : 'none' }}>
      <IslandPassage assets={PASSAGE_ART} {...s} length={length} reduced={reduced} hold={!go || i > at} onReady={i === 0 ? onReady : undefined} onEnd={() => end(i)} />
    </div>)))}</>
}

/** 섬의 첫 유닛 첫날인가 → 섬 번호(2~6). 아니면 null */
export function arrivalIsland(course: Pick<KidsCourse, 'unitId' | 'dayInUnit'>): number | null {
  const m = /^i([2-6])-l(\d\d)-u1$/.exec(course.unitId ?? ''); return m && course.dayInUnit === 1 && Number(m[2]) === (Number(m[1]) - 1) * 5 + 1 ? Number(m[1]) : null
}
const KEY = 'everyen-play-arrived'
type Memory = Pick<Storage, 'getItem' | 'setItem'> | null
const seenIslands = (storage: Memory): string[] => { try { return (storage?.getItem(KEY) ?? '').split(',').filter(Boolean) } catch { return [] } }
/** 이 기기에서 그 섬에 이미 닿았는가. 저장을 막은 기기에서는 늘 처음이다 */
export const hasArrived = (storage: Memory, island: number): boolean => seenIslands(storage).includes(String(island))
/** 장면이 정말 화면에 뜬 뒤에만 적는다 — 그림이 늦어 못 본 아이는 다음에 본다 */
export function markArrived(storage: Memory, island: number): void { try { storage?.setItem(KEY, [...new Set([...seenIslands(storage), String(island)])].join(',')) } catch { /* 저장 거부 */ } }
const memory = (): Memory => { try { return window.localStorage } catch { return null } }
export const ARRIVAL_WAIT_MS = 2600
/** 새 섬의 첫 수업 앞에 한 번. 그림이 준비될 때까지는 바다 빛깔로 덮어 수업 화면이 비쳤다 사라지지 않게 한다 */
export function useArrival(course: KidsCourse, enabled: boolean, activityIndex: number, short: boolean): ReactNode {
  const island = useMemo(() => (enabled ? arrivalIsland(course) : null), [course, enabled]), first = useRef(activityIndex)
  const [phase, setPhase] = useState<'off' | 'wait' | 'on' | 'out'>('off'), timer = useRef<ReturnType<typeof setTimeout>>(), reduced = useRef(false)
  const steps = useMemo<PassageStep[]>(() => (island ? [{ kind: 'arrive', to: islandPicture(island) }] : []), [island])
  useLayoutEffect(() => {
    if (!island || first.current !== 0) return
    if (hasArrived(memory(), island)) return
    reduced.current = reducedMotion(); setPhase('wait'); timer.current = setTimeout(() => setPhase(p => (p === 'wait' ? 'off' : p)), ARRIVAL_WAIT_MS)
    return () => { clearTimeout(timer.current); setPhase('off') }
  }, [island])
  const leave = useCallback(() => { setPhase('out'); timer.current = setTimeout(() => setPhase('off'), reduced.current ? 0 : MELT_MS) }, [])
  if (phase === 'off') return null
  return <div data-arrival={island ?? undefined} data-phase={phase} style={{ position: 'fixed', inset: 0, zIndex: 58, background: 'linear-gradient(#a9d6ee 0 46%, #57b3aa 46%, #1f7f7c)', opacity: phase === 'out' ? 0 : 1, transition: reduced.current ? 'none' : `opacity ${MELT_MS}ms ease`, pointerEvents: phase === 'out' ? 'none' : 'auto' }}>
    <PassageRun steps={steps} length={short ? 'short' : 'full'} reduced={reduced.current} onReady={() => { clearTimeout(timer.current); if (island) markArrived(memory(), island); setPhase('on') }} onEnd={leave} />
  </div>
}
