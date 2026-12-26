// apps/web/src/components/kids/papercut/motion/day/useMotionCover.tsx
// 하루 흐름의 전환 손잡이 — 자리마다 하나로 고정(활동 사이 톱니문 · 레벨 사이 문짝 · 책 책장 넘김, lib/play-content/motion-places).
// 꺼져 있으면(enabled=false) 층을 그리지 않고 cover(swap) 는 swap 을 그대로 부른다.
// 화면이 다 덮이면(onCovered) swap 으로 화면을 바꾼다. 열린 뒤 초점이 갈 곳을 잃었으면 새 화면의 첫 조작으로 옮긴다.
'use client'
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { MOTION_PLACES, type MotionPlace } from '@/lib/play-content/motion-places'
import { reducedMotion } from '../../PapercutRoot'
import { PaperTransition, type PaperTransitionHandle } from '../castle/PaperMoment'
import { GearTransition, type GearTransitionRef } from '../machine/MachineMoment'
import { WorldTransition, type WorldTransitionRef } from '../stage/StageMoments'

const P = '/kids/papercut'
export const MOTION_ART = {
  gears: `${P}/machine/machine-atlas.webp`,
  doors: `${P}/castle/castle-atlas.webp`,
  page: { atlas: `${P}/stage/stage-atlas.webp`, paper: `${P}/stage/paper.webp` },
} as const

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** 초점이 사라졌을 때만(누른 단추가 바뀐 화면과 함께 없어짐) 새 화면의 첫 조작으로 — 아이가 고른 초점을 빼앗지 않는다 */
export function focusFirstControl(root: HTMLElement | null | undefined): boolean {
  if (!root || typeof document === 'undefined') return false
  const active = document.activeElement
  if (active && active !== document.body && active.isConnected) return false
  const first = root.querySelector<HTMLElement>(FOCUSABLE)
  if (!first) return false
  first.focus()
  return true
}

export type MotionCoverHandle = {
  /** 이 자리의 전환을 띄우고 다 덮이면 swap 을 부른다. 꺼져 있으면 swap 만 */
  cover: (swap: () => void | Promise<void>) => Promise<void>
  /** 화면 위에 얹을 층(꺼져 있으면 null — 아무것도 그리지 않는다) */
  layer: ReactNode
  reduced: boolean
}

export function useMotionCover(place: MotionPlace, enabled: boolean, focusRoot?: RefObject<HTMLElement | null>): MotionCoverHandle {
  const gears = useRef<GearTransitionRef>(null), doors = useRef<PaperTransitionHandle>(null), page = useRef<WorldTransitionRef>(null)
  const [reduced, setReduced] = useState(false)
  useEffect(() => { if (enabled) setReduced(reducedMotion()) }, [enabled])
  const kind = MOTION_PLACES[place]
  const cover = useCallback(async (swap: () => void | Promise<void>) => {
    if (!enabled) { await swap(); return }
    let swapped = false
    const once = async () => { if (swapped) return; swapped = true; await swap() }
    try {
      if (kind === 'gears' && gears.current) await gears.current.run(once)
      else if (kind === 'doors' && doors.current) await doors.current.run('doors', once)
      else if (kind === 'page' && page.current) await page.current.run('page', once)
    } catch (error) {
      if (swapped) throw error // 화면을 바꾸다 난 실패는 부른 쪽이 안다
      // 그림이 못 그려져도 화면은 바뀐다 — 전환은 꾸밈이지 길이 아니다
    }
    await once()
    focusFirstControl(focusRoot?.current)
  }, [enabled, kind, focusRoot])
  const layer = enabled ? <div data-play-motion={place} data-cover={kind} style={{ position: 'fixed', inset: 0, zIndex: 60, pointerEvents: 'none' }}>
    {kind === 'gears' && <GearTransition ref={gears} atlas={MOTION_ART.gears} reduced={reduced} />}
    {kind === 'doors' && <PaperTransition ref={doors} atlas={MOTION_ART.doors} reduced={reduced} />}
    {kind === 'page' && <WorldTransition ref={page} art={MOTION_ART.page} reduced={reduced} />}
  </div> : null
  return { cover, layer, reduced }
}

/**
 * 책 자리의 책장 넘김(WorldTransition 'page'). 오늘의 책(PlayTodayBook)에는 아직 잇지 않았다.
 * 잇는 꼴: const book = useBookTransition(motionOn, flowRoot) → 종이 흐름 <PapercutRoot className="pt-root"> 안에 {book.layer},
 * 단계가 바뀌는 setStep(미리 만나기→읽기 · 읽기→질문 · 질문→다시 말하기/마침)을 book.turn(() => setStep(next)) 으로 감싼다.
 * 책 속 쪽 넘김(PaperTodayReader 의 쪽)은 감싸지 않는다 — 그것은 책 자체의 넘김이다.
 */
export function useBookTransition(enabled: boolean, focusRoot?: RefObject<HTMLElement | null>): { turn: MotionCoverHandle['cover']; layer: ReactNode; reduced: boolean } {
  const { cover, layer, reduced } = useMotionCover('book', enabled, focusRoot)
  return { turn: cover, layer, reduced }
}
