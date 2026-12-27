// apps/web/src/components/kids/papercut/PapercutRoot.tsx
// 「펼치는 책 세상」 화면 루트 — 글꼴(Baloo 2·Andika, 저장소 파일 papercut/fonts · OFL)·종이 결·섬 색·시차를 한 곳에서 건다.
'use client'
import './fonts/play-fonts.css'
import './play-papercut.css'
import './paper-tree.css'
import './paper-course-material.css'
import './paper-phonics-stage.css'
import './paper-course-games.css'
import { watchCoursePress } from './course-press'
import { useReviewedLetterMaterial } from './game-art/use-reviewed-letter-material'
import { useCourseMaterial } from './game-art/use-course-material'
import './game-art/ambient.css'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PaperDefs } from './CutPaper'
import { sfx } from '@/lib/play-content/sfx'
import { PaperIslandContext, PaperScreenContext } from './screen-context'
import { FollowScene, GameArtSwitchContext, gameAsset } from './game-art/context'
import { useActiveScene } from './game-art/active-scene'
import { sceneReady } from './game-art/scenes'
import { useGameArt } from './game-art/switch'
import { useHoldScene } from './game-art/hold'
import { sampleMotionTier } from './motion/device-tier'

export type IslandTone = 1 | 2 | 3 | 4 | 5 | 6 | 'sea'

/** 움직임 줄이기(사용자 설정 또는 시스템) */
export function reducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  return ['true', 'on'].includes(document.documentElement.dataset.reducedMotion ?? '') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

/**
 * 시차 — 화면을 밀 때(누른 채 끌기)와 기기 기울임에 층이 다른 속도로 움직인다.
 * 기울임은 권한을 묻지 않는다: 권한 요청이 필요한 기기(iOS)는 이미 허락된 경우가 아니면 끈다. 움직임 줄이기에서는 끈다.
 */
export function usePaperParallax(root: React.RefObject<HTMLElement | null>): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = root.current
    if (!el || reducedMotion()) return
    setOn(true)
    // 값이 바뀔 때만 쓴다 — 뿌리의 상속 변수를 쓰면 화면의 모든 요소 스타일을 다시 계산한다(r5 측정 ×4: 누를 때마다 384개 · 53ms).
    // 그대로 0 인데 손을 뗄 때마다 다시 쓰던 것이 바다→섬 누름 프레임을 무겁게 했다.
    let last = ['0.000', '0.000']
    const set = (x: number, y: number) => {
      const px = Math.max(-1, Math.min(1, x)).toFixed(3)
      const py = Math.max(-1, Math.min(1, y)).toFixed(3)
      if (px === last[0] && py === last[1]) return
      last = [px, py]
      el.style.setProperty('--pc-px', px)
      el.style.setProperty('--pc-py', py)
    }
    let start: { x: number; y: number } | null = null
    const down = (e: PointerEvent) => { start = { x: e.clientX, y: e.clientY } }
    const move = (e: PointerEvent) => {
      if (!start) return
      set((e.clientX - start.x) / (el.clientWidth / 3), (e.clientY - start.y) / (el.clientHeight / 3))
    }
    const up = () => { start = null; set(0, 0) }
    el.addEventListener('pointerdown', down, { passive: true })
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', up, { passive: true })
    window.addEventListener('pointercancel', up, { passive: true })
    const needsPermission = typeof (window.DeviceOrientationEvent as unknown as { requestPermission?: unknown } | undefined)?.requestPermission === 'function'
    const tilt = (e: DeviceOrientationEvent) => {
      if (start || e.gamma == null || e.beta == null) return
      // 가로 패드: gamma 가 앞뒤, beta 가 좌우에 가깝다 — 작은 각만 쓴다
      set((e.beta) / 25, (e.gamma) / 25)
    }
    if (!needsPermission) window.addEventListener('deviceorientation', tilt, { passive: true })
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('deviceorientation', tilt)
      set(0, 0)
    }
  }, [root])
  return on
}

/** 닿으면 흔들림 + 종이 소리 — 장면의 해·구름·나무처럼 누르면 반응만 하는 그림에 쓴다.
 *  afterPaint: 소리를 누른 프레임을 그린 뒤 다음 틈에 낸다(한 프레임 안쪽 늦음) — 누른 프레임이 무거운 곳(바다→섬 당기기)에서 쓴다. */
export function wobble(el: Element | null, sound: Parameters<typeof sfx>[0] = 'paper-tick', afterPaint = false): void {
  if (!el) return
  el.classList.remove('pc-wobble')
  void (el as HTMLElement).offsetWidth
  el.classList.add('pc-wobble')
  if (afterPaint) requestAnimationFrame(() => { window.setTimeout(() => sfx(sound), 0) })
  else sfx(sound)
}

/** 틀렸을 때 살짝 접힘 */
export function fold(el: Element | null): void {
  if (!el) return
  el.classList.remove('pc-fold')
  void (el as HTMLElement).offsetWidth
  el.classList.add('pc-fold')
}

/** 꼬리표 글 — 처음 세 번만(기기 보관 횟수). 반환: 지금 보일지. */
export function useFirstTimes(key: string, limit = 3): boolean {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const k = `everyen-play-label:${key}`
    try {
      const n = Number(window.localStorage.getItem(k) ?? '0') || 0
      if (n < limit) { setShow(true); window.localStorage.setItem(k, String(n + 1)) }
    } catch { setShow(true) }
  }, [key, limit])
  return show
}

/** 화면 루트. data-papercut-screen 은 자동 검사가 화면을 찾는 표식이다. */
export function PapercutRoot({ screen, island = 1, islandId = null, children, className, inert }: { screen: 'home' | 'map' | 'activity' | 'complete'; island?: IslandTone; islandId?: string | null; children: ReactNode; className?: string; /** 위에 겹 화면(지도·놀이·핍의 집)이 떠 있으면 이 화면을 초점 순서·보조 기술에서 뺀다 */ inert?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current ? watchCoursePress(ref.current) : undefined, [])
  const parallax = usePaperParallax(ref)
  // 화면이 바뀔 때 앞 화면을 다음 화면 그림이 풀릴 때까지 붙잡는다(빈 바탕 프레임 0 — r5 §1)
  useHoldScene(ref)
  // r13 — 기기 움직임 단계: 페이지에서 처음 선 종이 화면의 프레임으로 한 번 잰다(느린 기기는 바다→섬 당기기 대신 짧은 겹쳐 나타남)
  useEffect(() => { sampleMotionTier() }, [])
  // 게임 그림 스위치(play_gameart) — 켜져 있어도 각 화면(ArtScene)은 제 그림이 다 모였을 때만 새 그림을 쓴다
  const gameArt = useGameArt()
  const material = useCourseMaterial(gameArt && screen === 'activity')
  // 겹 화면(핍의 집 · 영어 나무)의 뒷배경 — 홈과 같은 섬 1 새벽 그림(있을 때만)
  const phonicsEnabled = gameArt && screen === 'activity' && islandId === 'phonics-island'
  const phonics = useReviewedLetterMaterial(phonicsEnabled)
  const lockMaterial = phonicsEnabled ? phonics.lockIfNotReady : undefined
  const backdrop = gameArt && sceneReady('tree') ? gameAsset('home1-far') : null
  // 활동 틀(집 단추·발자국·달팽이·안내 핍)은 지금 떠 있는 게임 그림 화면(듣고 고르기·책·그 시작)을 따른다 — 한 화면에 두 스타일이 섞이지 않게
  const activeScene = useActiveScene()
  return (
    <div ref={ref} className={`pc-root pc-stage${className ? ` ${className}` : ''}`} data-island={String(island)} data-papercut-screen={screen} data-course-material={material || undefined} data-phonics-material={phonics.ready || undefined} onPointerDownCapture={lockMaterial} onKeyDownCapture={lockMaterial} data-parallax={parallax ? 'on' : 'off'} data-game-art={gameArt ? 'on' : 'off'} style={backdrop ? { ['--gm-backdrop' as string]: `url(${backdrop.src})` } : undefined}
      /* React 18 은 inert 를 불리언 속성으로 모른다 — 빈 문자열로 달고, 꺼지면 속성을 뺀다 */
      {...(inert ? ({ inert: '' } as unknown as { inert: boolean }) : {})}>
      <PaperDefs />
      <GameArtSwitchContext.Provider value={gameArt}>
        <PaperIslandContext.Provider value={islandId}><PaperScreenContext.Provider value={screen}><FollowScene name={screen === 'activity' ? activeScene : null}>{children}</FollowScene></PaperScreenContext.Provider></PaperIslandContext.Provider>
      </GameArtSwitchContext.Provider>
    </div>
  )
}
