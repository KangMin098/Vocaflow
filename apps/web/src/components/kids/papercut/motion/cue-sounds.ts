// apps/web/src/components/kids/papercut/motion/cue-sounds.ts
// 연출 시간표의 소리 큐를 CSS 움직임과 같은 시계(장면이 붙은 순간 = 애니메이션 시작)로 낸다 — 보상(PaperComplete)과 같은 방식.
// 바깥 시계는 requestAnimationFrame 의 시각이라 큐마다 어긋남은 한 프레임(≈17ms) 이하. 건너뛰면 남은 소리는 내지 않는다.
// 잰 값은 window.__pcCues[시간표 id] 에 남긴다(측정 스크립트 play-motion.measure.ts 가 소리·움직임 어긋남을 읽는다).
'use client'
import { useEffect, useRef } from 'react'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import { TimelinePlayer, type Timeline } from './core'

export type CueLog = { id: string; at: number; firedMs: number }
declare global { interface Window { __pcCues?: Record<string, CueLog[]> } }

/** run 이 참이 되는 순간부터 시간표의 소리 큐를 낸다. 돌려준 ref 의 skip() 으로 건너뛴다. */
export function useTimelineSounds(timeline: Timeline, run: boolean) {
  const ref = useRef<TimelinePlayer | null>(null)
  useEffect(() => {
    if (!run) return
    const t0 = performance.now()
    let last = t0
    let raf = 0
    const log: CueLog[] = []
    window.__pcCues = { ...(window.__pcCues ?? {}), [timeline.id]: log }
    const player = new TimelinePlayer(timeline, event => {
      if (event.type !== 'cue' || !event.cue.sound) return
      log.push({ id: event.cue.id, at: event.cue.at, firedMs: performance.now() - t0 })
      sfx(event.cue.sound as SfxName)
    })
    ref.current = player
    const step = (now: number) => {
      player.advance((now - last) / 1000)
      last = now
      if (!player.finished) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(raf); ref.current = null }
  }, [timeline, run])
  return ref
}
