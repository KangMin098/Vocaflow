// apps/web/src/components/kids/papercut/game-art/GameMap.tsx
// 게임 그림 지도 — 정본 PLAY_GAME_ART_DESIGN §3.1·§3.2. 그림은 층으로 쌓는다: 배경 한 장 + 물건(투명 그림) + 누를 영역(보이지 않는 둥근 단추) + 글자 없음.
// 바다: 펼친 책 바다 그림의 빈 물자리 일곱에 섬 그림. 잠긴 섬은 구름 그림 셋을 섞어 덮는다. 핍의 배는 지금 섬 옆.
// 섬 1 안: 섬 안 지도 그림의 자리 서른(구역 다섯 × 여섯)에 자리 그림을 상태대로 놓는다. 마친 자리 깃발 천에는 유닛의 낱말 그림.
// 핍은 걷기 두 장을 번갈아 끼우며 길을 따라 지난 자리에서 지금 자리로 걸어간다(움직임 줄이기: 바로 그 자리에 선다).
// 자료 의미·누름 동작은 PaperMap 이 정하고 여기는 그리기만 한다.
'use client'
import './game-map.css'
import './island3-map.css'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { sfxStep } from '@/lib/play-content/sfx'
import { PixiStage, pauseStagesIn } from '../motion/PixiStage'
import { buildIslandScene, type IslandSceneHandle } from '../motion/island-scene'
import { DIVE_NORMAL_MS } from '../motion/device-tier'
import { buildSeaScene } from '../motion/sea-scene'
import { ISLAND_OPEN } from '../motion/timelines'
import { useTimelineSounds } from '../motion/cue-sounds'
import { useHeroName } from '../motion/cast/hero-name'
import { Boat, CloudPuff, Flag, IslandLandmark, PipFigure, PipHouse, Stepstone, type FlagPicture, type IslandNo } from '../art'
import { reducedMotion, wobble } from '../PapercutRoot'
import { gameAsset } from './context'
import { heroPoseUrl, useLeadWho } from '../motion/cast/hero-pose'
import type { Who } from '../motion/grow/cast'
import { SEA7_ASPECT, SEA7_SLOTS } from './sea7-slots'
import { WordToys, type WordToySpec } from './WordToys'
import { wordArt } from './word-art'
import { ISLAND1_SPOTS, ISLAND1_SUMMIT } from './island1-spots'
import { ISLAND1_PATH_DOCK, ISLAND1_PATH_GATES, ISLAND1_PATH_LINE, ISLAND1_PATH_SPOTS, ISLAND1_PATH_SUMMIT, ISLAND1_PATH_WIDTH_PCT } from './island1-path'
import { ISLAND4_PATH_DOCK, ISLAND4_PATH_GATES, ISLAND4_PATH_LINE, ISLAND4_PATH_SPOTS, ISLAND4_PATH_SUMMIT } from './island4-path'
import { ISLAND5_PATH_DOCK, ISLAND5_PATH_GATES, ISLAND5_PATH_LINE, ISLAND5_PATH_SPOTS, ISLAND5_PATH_SUMMIT } from './island5-path'
import { ISLAND6_PATH_DOCK, ISLAND6_PATH_GATES, ISLAND6_PATH_LINE, ISLAND6_PATH_SPOTS, ISLAND6_PATH_SUMMIT } from './island6-path'
import { ISLAND2_PATH_DOCK, ISLAND2_PATH_GATES, ISLAND2_PATH_LINE, ISLAND2_PATH_SPOTS, ISLAND2_PATH_SUMMIT } from './island2-path'
import { ISLAND3_PATH_DOCK, ISLAND3_PATH_GATES, ISLAND3_PATH_LINE, ISLAND3_PATH_SPOTS, ISLAND3_PATH_SUMMIT } from './island3-path'
import { PathFollower } from '../motion/core'

const at = ([x, y]: readonly [number, number], extra?: CSSProperties): CSSProperties => ({ ...extra, left: `${x}%`, top: `${y}%` })

/** 장면 층이 DOM 그림 위에 겹쳐 나타나는 시간(r10) — 이 동안 DOM 그림은 그대로 아래에 있다 */
export const CANVAS_FADE_MS = 280

/**
 * 장면 층 상태 — 'on' 이면 DOM 바탕 그림을 숨긴다. 돌아가는 장면 층은 준비(onReady) 뒤 화면에서 두 프레임 그린 다음에 'on'
 * (r5 후속 녹화: 바탕을 먼저 숨기면 섬 안 첫 0.3~0.4초가 크림 바탕에 깃발만 떴다). 멈춘 채 세운 장면 층은 준비 0.5초 뒤 'on'.
 * 'wait' = 처음 돌기 시작한 장면 층이 아직 두 프레임을 그리지 않았다(캔버스는 감춰 둔다) · 'fade' = 그 캔버스가 DOM 그림 위로 겹쳐 나타나는 중(CANVAS_FADE_MS).
 */
type CanvasState = 'on' | 'wait' | 'fade' | 'fallback' | undefined
function useCanvasShown(paused: boolean, hasStage = true) {
  const [ready, setReady] = useState<'on' | 'fallback' | undefined>(undefined)
  // 장면 층을 떼면(당기는 동안 deferCanvas) 준비 상태도 지운다 — 캔버스 없는 판의 바탕을 숨기면 크림 바탕에 깃발만 뜬다
  useEffect(() => { if (!hasStage) setReady(undefined) }, [hasStage])
  const [canvas, setCanvas] = useState<CanvasState>(undefined)
  const shown = useRef(canvas)
  shown.current = canvas
  // 한 번도 보이지 않은(on·fade 전) 돌아가는 장면 층은 그리는 그대로 'wait'(감춤) — 효과(useEffect)로 바꾸면 그 전 한 프레임에
  // 크기가 덜 잡힌 첫 그림이 DOM 그림 위로 번쩍였다(r10 실측 차가운 길 3633ms 한 프레임). 멈춘 채 세운 장면 층은 예전처럼 둔다.
  const everShown = useRef(false)
  if (canvas === 'on' || canvas === 'fade') everShown.current = true
  const visible: CanvasState = canvas === undefined && hasStage && !paused && !everShown.current ? 'wait' : canvas
  const [drawn, setDrawn] = useState(false)
  useEffect(() => { if (paused) setDrawn(false) }, [paused])
  useEffect(() => {
    if (ready !== 'on') { setCanvas(ready); return }
    // 멈춘 채 세운 장면 층(숨겨 데운 섬)은 준비 0.5초 뒤 바탕을 숨긴다 — 당기기 시작 프레임에 redrawStagesIn 이 한 장 다시 그린다.
    // 바탕을 계속 보이면 당기는 첫 프레임에 큰 그림을 풀어 그려 ×4 에서 당기기가 51.6 프레임으로 떨어졌고, 막 세운 장면 층(그림이 아직
    // 올라가지 않음)에서 바로 숨기면 당기는 동안 크림 바탕에 깃발만 떴다(바다에 오자마자 누름).
    if (paused) {
      setCanvas(undefined)
      const t = window.setTimeout(() => setCanvas('on'), 500)
      return () => window.clearTimeout(t)
    }
    // 돌아가는 장면 층은 화면에서 실제로 두 프레임 그린 뒤(onDrawn)에 바탕을 숨긴다 — 그 전 캔버스는 비어 있을 수 있다.
    // r10: 한 프레임에 바꾸지 않는다 — 캔버스가 DOM 그림 위에서 0.28초 겹쳐 나타난 뒤 DOM 그림을 숨긴다(차가운 길 「툭」 · r9 모션 채점).
    //   이미 'on' 이던 장면 층(멈춤이 풀린 데운 섬)은 겹침 없이 그대로 둔다. 움직임 줄이기는 바로.
    if (!drawn) { if (shown.current !== 'on') setCanvas(everShown.current ? undefined : 'wait'); return }
    if (shown.current === 'on' || everShown.current || reducedMotion()) { setCanvas('on'); return }
    setCanvas('fade')
    const t = window.setTimeout(() => setCanvas('on'), CANVAS_FADE_MS)
    return () => window.clearTimeout(t)
  }, [ready, paused, drawn])
  return { canvas: visible, onReady: () => setReady('on'), onFallback: () => setReady('fallback'), onDrawn: () => setDrawn(true) }
}

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** 그림 비율을 지키며 화면을 덮는 무대(가운데 맞춤). 안쪽 좌표는 그림 기준 % */
export function GameStage({ bg, className, children, label, canvas }: { bg: string; className?: string; children: ReactNode; label?: string; canvas?: CanvasState }) {
  const a = gameAsset(bg)
  // 바탕 그림이 아직 읽히지 않았으면 판 전체를 숨긴다(r5 후속 녹화: 막 붙은 바탕 img 가 미리 풀어 둔 같은 그림이어도 0.1~0.3초 늦게
  // 읽혀, 섬 판이 크림 바탕에 깃발만 떴다). 숨긴 동안은 아래 화면(당기는 바다)이 그대로 비친다. 읽기 실패도 보인다(DOM 그림 그대로).
  const img = useRef<HTMLImageElement>(null)
  const [loaded, setLoaded] = useState(false)
  useIsoLayoutEffect(() => { if (img.current?.complete) setLoaded(true) }, [a?.src])
  if (!a) return null
  return (
    <div className="gm-host">
      <div className={`gm-stage${className ? ` ${className}` : ''}`} style={{ ['--gm-ar' as string]: `${a.w} / ${a.h}`, ['--gm-arn' as string]: a.w / a.h }} data-game-bg={bg} data-canvas={canvas} data-bg-wait={loaded ? undefined : 'true'} role="group" aria-label={label}>
        {/* 동기 그리기: 바탕이 늦게 풀려 크림 바탕에 깃발만 뜨는 프레임이 없게(r5 후속 녹화 — 섬 안 첫 0.3초) */}
        {/* eslint-disable-next-line @next/next/no-img-element -- 배경 그림 한 장(정적 webp, 크기 고정) */}
        <img ref={img} className="gm-bg" src={a.src} alt="" aria-hidden="true" draggable={false} decoding="sync" onLoad={() => setLoaded(true)} onError={() => setLoaded(true)} />
        {children}
      </div>
    </div>
  )
}

export type SeaIsland = { name: string; ready: boolean; here: boolean; peek: boolean; peekN: number }
type CloudBit = { variant: 0 | 1 | 2; x: number; y: number; z: number; flip?: boolean }
/** 잠긴 섬 구름 — 섬마다 두 덩어리를 아래쪽 가장자리에(상징물 꼭대기가 보이게 · 2차 지시 §3 · 독립 채점 r1 「구름 더미」) */
// 3차 지시 §4: 잠긴 섬마다 구름 한두 덩이로 섬의 아래 절반만(위 56% 이하) 가린다 — 상징물과 섬 윤곽이 보이고, 덩이는 섬 상자 안(오른끝 ≤ 82%)이라 이웃 섬 구름과 띠가 되지 않는다
const GAME_CLOUDS: readonly (readonly CloudBit[])[] = [
  [{ variant: 0, x: 16, y: 56, z: 0.8 }],
  [{ variant: 1, x: 26, y: 58, z: 0.76, flip: true }],
  [{ variant: 2, x: 14, y: 56, z: 0.8, flip: true }, { variant: 0, x: 58, y: 64, z: 0.4 }],
  [{ variant: 0, x: 24, y: 57, z: 0.78, flip: true }],
  [{ variant: 1, x: 12, y: 58, z: 0.8 }, { variant: 2, x: 60, y: 64, z: 0.4, flip: true }],
  [{ variant: 2, x: 20, y: 56, z: 0.8, flip: true }],
  [{ variant: 0, x: 22, y: 58, z: 0.78 }],
]
// 등대 불빛: 열린 바다 섬(자리 7) 그림 안 등불 = 그림의 (50%, 18%) — 자리 상자 폭 2r/0.84, 그림 비 697×720, 바탕 비 1536×1024 로 바탕 % 로 옮긴다
const SEA_LAMP = (() => { const s = SEA7_SLOTS[6]; const w = (s.r * 2) / 0.84; const h = w * SEA7_ASPECT * (720 / 697); return { x: s.x, y: s.y + (0.18 - 0.5) * h } })()
const SEA_SEEN_KEY = 'everyen-play-sea-seen-ready'
/** 지난번 본 뒤 새로 열린 섬(가장 앞의 하나) — 처음 보는 기기는 없음 */
export function freshlyOpened(ready: readonly boolean[], seenCount: number | null): number | null {
  if (seenCount === null) return null
  const count = ready.filter(Boolean).length
  return count > seenCount ? ready.lastIndexOf(true) : null
}
const SAIL_MS = 480
/** 바다 → 섬 당기기 배율(바다 카메라 끝 = 섬 화면 시작의 역수). 섬 자리 지름 13.5% × 2.6 ≈ 섬 화면 시작 크기 1/2.6 — 같은 카메라로 이어진다 */
export const DIVE_SCALE = 2.6
/** 보통 단계의 바다 → 섬 당기기 시간(느린 기기 단계는 motion/device-tier diveMs) */
export const DIVE_MS = DIVE_NORMAL_MS

/** 핍 걷기·뛰기 시트(4×4 · 10차 판정 통과 · sheet-prep.cjs 가 칸 313×341, 발밑 = 칸의 (0.5, 0.94)) — 걷기 여덟 칸이 위 두 줄. 몸 키 ≈ 칸의 86% */
const PIP_SHEET = () => {
  const a = gameAsset('pip-sheet-walk')
  return a ? { url: a.src, cols: 4, rows: 4, walk: [0, 1, 2, 3, 4, 5, 6, 7], anchor: [0.5, 0.94] as const, fig: 0.865 } : undefined
}
/** 섬 지도 위를 걷는 「나」 — 핍이면 핍 그림(깜박임 · 걷기 시트까지), 다른 주인공이면 구운 자세 그림(깜박임 · 시트는 핍 것이라 뺀다) */
export function mapLeadArt(who: Who): { idle: string; point?: string; blink?: string; walkA: string; walkB: string; sheet?: NonNullable<ReturnType<typeof PIP_SHEET>> } {
  if (who !== 'pip') return { idle: heroPoseUrl(who, 'idle'), point: heroPoseUrl(who, 'point'), walkA: heroPoseUrl(who, 'walk-a'), walkB: heroPoseUrl(who, 'walk-b') }
  const src = (key: string, fallback: string) => gameAsset(key)?.src ?? gameAsset(fallback)?.src ?? ''
  return { idle: src('pip-pose-idle', 'pip-pose-point'), point: gameAsset('pip-pose-point')?.src, blink: gameAsset('pip-eyes-closed')?.src, walkA: src('pip-pose-walk-a', 'pip-pose-walk-b'), walkB: src('pip-pose-walk-b', 'pip-pose-idle'), sheet: PIP_SHEET() }
}

export function GameSea({ islands, openSea, pipState, onIsland, onSailStart, onBoat, onHome, onPoke, onOpenSea, listening = false, paused = false }: {
  islands: readonly SeaIsland[]
  /** 섬으로 당겨 들어가는 동안: 바다 물결 그리기를 멈춘다(섬 화면이 그 위에서 커지는 동안 프레임 예산을 섬에 준다) */
  paused?: boolean
  openSea: boolean
  pipState: 'idle' | 'shake'
  /** 섬으로 들어간다 — sailed: 배가 그 섬으로 당겨 간 뒤(누른 순간의 반응은 onSailStart 가 이미 냈다) */
  onIsland: (index: number, el: HTMLElement, sailed: boolean) => void
  /** 열린 섬을 누른 순간(배 당기기 시작) — 누름 반응(흔들림·소리)을 여기서 낸다 */
  onSailStart?: (index: number, el: HTMLElement) => void
  onBoat: (el: HTMLElement) => void
  onHome: (el: HTMLElement) => void
  onPoke: (el: HTMLElement) => void
  /** 열린 바다가 열렸을 때 누르면 — 없으면 흔들림만 */
  onOpenSea?: (el: HTMLElement) => void
  /** 영어 소리가 나는 중 — 배경 움직임 절반 */
  listening?: boolean
}) {
  const heroName = useHeroName()
  const { canvas, onReady: canvasReady, onFallback: canvasFallback, onDrawn: canvasDrawn } = useCanvasShown(paused)
  const listeningRef = useRef(listening)
  useEffect(() => {
    const a = gameAsset('island1-path-map')
    if (!a || typeof Image === 'undefined') return
    const img = new Image()
    img.src = a.src
    img.decode?.().catch(() => undefined)
  }, [])
  listeningRef.current = listening
  const buildSea = useCallback((ctx: Parameters<typeof buildSeaScene>[0]) => buildSeaScene(ctx, { bg: gameAsset('map-sea-bg7')?.src ?? '', listening: () => listeningRef.current, beam: SEA_LAMP }), [])
  // 배 타고 들어가기: 누른 섬으로 카메라가 당겨진 뒤(0.48초) 섬 안으로. 그 사이 다시 누르면 바로.
  // 당기기는 React 를 거치지 않고 카메라·배 요소에 바로 쓴다(r5 §5 — 누른 프레임에 바다 전체를 다시 그리지 않는다 · 측정 ×4).
  // React 쪽 값(data-sail·style)은 늘 비어 있어 이후 다시 그려도 덮어쓰지 않는다. 바다는 당긴 뒤 섬 화면으로 넘어가며 사라진다.
  const camera = useRef<HTMLDivElement>(null)
  const boatEl = useRef<HTMLButtonElement>(null)
  const sail = useRef<number | null>(null)
  const sailTimer = useRef<number | undefined>(undefined)
  const sailTo = (index: number, el: HTMLElement) => {
    if (reducedMotion() || !islands[index]?.ready) { onIsland(index, el, false); return }
    if (sail.current !== null) { window.clearTimeout(sailTimer.current); sail.current = null; onIsland(index, el, true); return }
    sail.current = index
    const cam = camera.current
    // 누른 프레임에는 읽기 → 누름 반응 → 쓰기 순서로 스타일 계산을 한 번만 한다(측정 ×4: 읽기·쓰기가 섞여 누른 프레임이 50~89ms).
    // 배는 지금 자리(left/top 그대로)에서 누른 섬 자리까지 translate 로 — 카메라 안 좌표(변환 전 크기)로 잰다
    const camW = cam?.clientWidth ?? 0, camH = cam?.clientHeight ?? 0
    onSailStart?.(index, el)
    // 카메라가 CSS 로 당겨지는 동안 물결 그리기와 바다 소품 움직임(구름·갈매기·게·물보라)은 멈춘다 — 화면 전체가 커지며 움직이는 동안이라
    // 멈춤이 눈에 띄지 않고, 매 프레임 메인 스레드 일(물결 그리기·스타일 계산)이 빠진다(측정 ×4: 항해·당기기 프레임이 자주 33ms).
    pauseStagesIn(cam)
    if (cam) { cam.style.transformOrigin = `${slot(index).x}% ${slot(index).y}%`; cam.dataset.sail = String(index) }
    const b = boatEl.current
    if (b && cam) {
      const [fx, fy] = boatSpot(here), [tx, ty] = boatSpot(index)
      b.style.translate = `${((tx - fx) / 100) * camW}px ${((ty - fy) / 100) * camH}px`
    }
    // 소품 CSS 움직임 멈춤은 누른 프레임을 그린 다음 프레임에(목록 읽기가 스타일 계산을 당겨 온다 — 누른 프레임에 두면 ×4 에서 5ms).
    // 카메라·배를 옮기는 CSS 전환(CSSTransition)은 멈추지 않는다.
    if (cam) requestAnimationFrame(() => requestAnimationFrame(() => { for (const a of cam.getAnimations?.({ subtree: true }) ?? []) if ('animationName' in a) a.pause() }))
    // 당긴 카메라는 되돌리지 않는다 — 섬 화면이 같은 배율에서 이어 받는다(PaperMap 이 이 바다를 섬 화면 뒤에 그대로 남겨 둔다)
    sailTimer.current = window.setTimeout(() => onIsland(index, el, true), SAIL_MS)
  }
  useEffect(() => () => window.clearTimeout(sailTimer.current), [])
  // 섬 열림(5초 이하, 누르면 0.2초 안에 끝): 구름 걷힘 → 햇빛 → 섬이 솟으며 인사
  const [opening, setOpening] = useState<number | null>(null)
  useEffect(() => {
    let seen: number | null = null
    try { const raw = window.localStorage.getItem(SEA_SEEN_KEY); seen = raw === null ? null : Number(raw) } catch { seen = null }
    const ready = islands.map(i => i.ready)
    const fresh = freshlyOpened(ready, seen)
    try { window.localStorage.setItem(SEA_SEEN_KEY, String(ready.filter(Boolean).length)) } catch { /* 이번만 */ }
    if (fresh === null || reducedMotion()) return
    setOpening(fresh)
    const t = window.setTimeout(() => setOpening(null), ISLAND_OPEN.length * 1000)
    return () => window.clearTimeout(t)
  // 처음 그릴 때 한 번
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // 섬 열림 소리 큐(구름 걷힘 · 열림)를 움직임과 같은 시계로 — 건너뛰면 남은 소리 없음
  const openSounds = useTimelineSounds(ISLAND_OPEN, opening !== null)
  const skipOpening = () => { if (opening !== null) { openSounds.current?.skip(); setOpening(null) } }
  // 자리 = 배경 그림의 빈 물자리 일곱(sea-slots.cjs 가 잰 값). 뱃길은 그림에 그려진 점선을 그대로 쓴다(덧그린 선 없음).
  const here = Math.max(0, islands.findIndex(i => i.here))
  const slot = (i: number) => SEA7_SLOTS[i]
  const spotStyle = (i: number): CSSProperties => at([slot(i).x, slot(i).y], { width: `${(slot(i).r * 2) / 0.84}%` })
  // 배는 지금 섬 자리의 오른쪽 아래 물 위(반지름은 그림 너비 % → 높이 % 는 ×1.5).
  // 배 상자의 왼변이 섬 가운데보다 오른쪽에 오게 — 섬 가운데를 누르는 손가락이 배에 먹히지 않는다(검사에서 섬 1 누름이 배 상자에 가로막혔다)
  const boatSpot = (i: number): [number, number] => [Math.min(95, slot(i).x + slot(i).r * 1.7), Math.min(92, slot(i).y + slot(i).r * 1.5 * 0.85 + 2)]
  const boat = boatSpot(here)
  return (
    <GameStage bg="map-sea-bg7" className="gm-sea" label="바다 지도 그림" canvas={canvas}>
      <div className="gm-sea-camera" ref={camera} data-opening={opening ?? undefined} onPointerDownCapture={skipOpening}
        style={opening !== null ? { transformOrigin: `${slot(opening).x}% ${slot(opening).y}%` } : undefined}>
      {/* 바탕(물·빈 자리·뱃길 점)을 그리는 장면 층도 같은 카메라 안 — 당겨 들어갈 때 섬만 미끄러져 빈 자리가 남지 않는다(독립 채점 r1) */}
      <PixiStage name="sea" build={buildSea} reduced={reducedMotion()} paused={paused} onReady={canvasReady} onFallback={canvasFallback} onDrawn={canvasDrawn} />
      <ol className="pm-islands gm-islands" aria-label="섬 여섯">
        {islands.map((island, index) => {
          const no = (index + 1) as IslandNo
          return (
            <li key={island.name} className={`gm-island-spot pm-tone-${no}`} style={spotStyle(index)}>
              <button type="button" className="pm-island gm-island pc-touch" data-ready={island.ready} data-here={island.here && island.ready ? 'true' : undefined} data-peek={island.peek || undefined} data-peek-n={island.peek ? island.peekN : undefined} data-island-no={no}
                aria-label={island.ready ? `${island.name} 길 보기` : `${island.name} 구름 속`}
                data-opening={opening === index || undefined}
                onClick={e => sailTo(index, e.currentTarget)}>
                <span className="pm-island-shape gm-island-art" aria-hidden="true"><IslandLandmark island={no} size={200} /></span>
                {(!island.ready || opening === index) && (
                  <span key={island.peek ? island.peekN : 0} className="pm-clouds gm-clouds" aria-hidden="true">
                    {GAME_CLOUDS[index].map((bit, k) => (
                      <span key={k} className="gm-cloud" data-cloud-variant={bit.variant} style={{ left: `${bit.x}%`, top: `${bit.y}%`, ['--gm-cz' as string]: bit.z, ['--gm-cm' as string]: bit.flip ? -1 : 1, ['--gm-ck' as string]: k }}>
                        <CloudPuff size={160} variant={bit.variant} seed={700 + index * 10 + k} />
                      </span>
                    ))}
                  </span>
                )}
              </button>
            </li>
          )
        })}
        <li className="gm-island-spot gm-open-sea" style={spotStyle(6)} data-open-sea={openSea}>
          <button type="button" tabIndex={-1} className="pm-poke gm-island gm-poke pc-touch" aria-label={openSea ? '열린 바다' : '열린 바다 구름 속'} data-reacts="wobble" onClick={e => { const art = e.currentTarget.firstElementChild as HTMLElement; if (openSea && onOpenSea) onOpenSea(art); else onPoke(art) }}>
            <span className="gm-island-art" aria-hidden="true"><IslandLandmark island={6} raster="open" size={200} className="gm-open-sea-art" /></span>
            {!openSea && (
              <span className="pm-clouds gm-clouds" aria-hidden="true">
                {GAME_CLOUDS[6].map((bit, k) => (
                  <span key={k} className="gm-cloud" style={{ left: `${bit.x}%`, top: `${bit.y}%`, ['--gm-cz' as string]: bit.z, ['--gm-cm' as string]: bit.flip ? -1 : 1, ['--gm-ck' as string]: k }}>
                    <CloudPuff size={160} variant={bit.variant} seed={790 + k} />
                  </span>
                ))}
              </span>
            )}
          </button>
        </li>
      </ol>
      <SeaLife />
      <SeaWords />
      <button type="button" tabIndex={-1} ref={boatEl} className="pm-boat gm-boat pc-touch" data-boat="here" aria-label={`${heroName}의 배`} style={at(boat)}
        onPointerDown={e => wobble(e.currentTarget.querySelector('.gm-boat-ride'), 'paper-flap')} onClick={e => onBoat(e.currentTarget.querySelector('.pm-boat-ride') as HTMLElement)}>
        <span className="pm-boat-ride gm-boat-ride">
          <BoatSpray />
          <PipFigure state={pipState} size={150} base={false} className="pm-boat-pip gm-boat-pip" />
          <Boat size={150} />
        </span>
      </button>
      <button type="button" className="pm-home gm-home pc-touch" aria-label="홈으로" data-control="close" style={at([6, 12])} onClick={e => onHome(e.currentTarget.querySelector('.pm-home-house') as HTMLElement)}>
        <span className="pm-home-house"><PipHouse size={150} /></span>
      </button>
      </div>
    </GameStage>
  )
}

export type IslandNode = {
  id: string
  name: string
  level: number
  index: number
  state: 'done' | 'now' | 'next' | 'locked'
  picture?: FlagPicture
  seed: number
}

/** 깃발 천 가운데(Flag viewBox 80×130 안) — 깃발 그림마다 잰 값(build-webp 의 알파 자르기·2% 여백 + 아래 가운데 맞춤을 거쳐 환산).
 *  0 = flag-a(천 x260–840·y135–540 / 1024) · 1 = flag-b(천 x360–840·y150–520 / 1024) · 2 = flag-c(천 x430–1020·y190–630 / 1254). */
export const FLAG_CLOTH: Record<0 | 1 | 2, { x: number; y: number; r: number }> = {
  0: { x: 44.5, y: 58.7, r: 17 },
  1: { x: 49, y: 57.8, r: 16 },
  2: { x: 49.3, y: 58.3, r: 16 },
}

const SEEN_KEY = 'everyen-play-island1-seen-done'
/** 지난번에 본 뒤 새로 마친 자리(최근 둘까지)와 그 때문에 새로 다 찬 구역 — 기기 기억, 보상·점수와 무관 */
export function freshlyDone(nodes: readonly IslandNode[], seen: ReadonlySet<string> | null): { bloom: string[]; gates: number[] } {
  if (!seen) return { bloom: [], gates: [] } // 처음 보는 기기: 지난 기록을 한꺼번에 터뜨리지 않는다
  const fresh = nodes.filter(n => n.state === 'done' && !seen.has(n.id))
  const gates = [0, 1, 2, 3, 4].filter(level => {
    const zone = nodes.filter(n => n.level === level)
    return zone.length > 0 && zone.every(n => n.state === 'done') && zone.some(n => fresh.includes(n))
  })
  return { bloom: fresh.slice(-2).map(n => n.id), gates }
}

const DAYS_KEY = 'everyen-play-island1-days'
function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
/** 날마다 그날 새로 마친 자리(이어하기의 기억 — 어제 핀 꽃). 날짜 'YYYY-MM-DD' 는 사전순 = 시간순 */
export type DayLog = Record<string, string[]>
/** 오늘 마친 자리를 기록한다 — 앞선 날에 이미 있던 자리는 빼고, 최근 14일만 남긴다 */
export function recordDay(log: DayLog, today: string, doneIds: readonly string[]): DayLog {
  const before = new Set(Object.entries(log).filter(([d]) => d < today).flatMap(([, ids]) => ids))
  const next: DayLog = { ...log, [today]: doneIds.filter(id => !before.has(id)) }
  return Object.fromEntries(Object.keys(next).sort().slice(-14).map(d => [d, next[d]]))
}
/** 오늘보다 앞선 마지막 날(자리를 마친 날)에 핀 꽃 — 없으면 빈 목록 */
export function lastDayBlooms(log: DayLog, today: string): string[] {
  const prev = Object.keys(log).filter(d => d < today && log[d].length > 0).sort().pop()
  return prev ? log[prev] : []
}

type Pt = readonly [number, number]
/** 섬 안 길 그림 하나의 잰 값(tools/path-trace.cjs 생성물) — 배경 이름표·중심선·자리(구역 × 자리)·문·꼭대기·선착장·자리 그림 지름(그림 너비 %) */
export interface IslandLayout {
  bg: string
  /** 장면 층 이름(섬마다 따로) */
  stage: string
  label: string
  line: readonly (readonly Pt[])[]
  spots: readonly (readonly Pt[])[]
  gates: readonly Pt[]
  summit: Pt
  dock: Pt
  nodePct: number
}
/** 섬 1 — 끊김 없는 길(자리 = 길 폭 × 1.2) */
export const ISLAND1_LAYOUT: IslandLayout = { bg: 'island1-path-map', stage: 'island1', label: '소리 섬 길 그림', line: ISLAND1_PATH_LINE, spots: ISLAND1_PATH_SPOTS, gates: ISLAND1_PATH_GATES, summit: ISLAND1_PATH_SUMMIT, dock: ISLAND1_PATH_DOCK, nodePct: ISLAND1_PATH_WIDTH_PCT * 1.2 }
/** 섬 2(글자 섬) — 길 위에 빈 둥근 자리가 그려진 그림. 자리 = 그려진 원의 중심(구역마다 원 수 5·6·6·5·5), 자리 그림은 원을 덮는 지름 */
export const ISLAND2_LAYOUT: IslandLayout = { bg: 'island2-level-map', stage: 'island2', label: '글자 섬 길 그림', line: ISLAND2_PATH_LINE, spots: ISLAND2_PATH_SPOTS, gates: ISLAND2_PATH_GATES, summit: ISLAND2_PATH_SUMMIT, dock: ISLAND2_PATH_DOCK, nodePct: 5.6 }
/** Accepted Phonics map: five groups of six, with separately measured touch and art sizes. */
export const ISLAND3_LAYOUT: IslandLayout = { bg: 'island3-level-map', stage: 'island3', label: 'Phonics island path', line: ISLAND3_PATH_LINE, spots: ISLAND3_PATH_SPOTS, gates: ISLAND3_PATH_GATES, summit: ISLAND3_PATH_SUMMIT, dock: ISLAND3_PATH_DOCK, nodePct: 4.2 }
/** 섬 4 · 5 · 6 — 그림과 자리를 한 번에 적는다(scripts/play-world/grow/make_island_maps.py). 구역 5 × 자리 6 */
export const ISLAND4_LAYOUT: IslandLayout = { bg: 'island4-level-map', stage: 'island4', label: '낱말 섬 길 그림', line: ISLAND4_PATH_LINE, spots: ISLAND4_PATH_SPOTS, gates: ISLAND4_PATH_GATES, summit: ISLAND4_PATH_SUMMIT, dock: ISLAND4_PATH_DOCK, nodePct: 5.2 }
export const ISLAND5_LAYOUT: IslandLayout = { bg: 'island5-level-map', stage: 'island5', label: '문장 섬 길 그림', line: ISLAND5_PATH_LINE, spots: ISLAND5_PATH_SPOTS, gates: ISLAND5_PATH_GATES, summit: ISLAND5_PATH_SUMMIT, dock: ISLAND5_PATH_DOCK, nodePct: 5.2 }
export const ISLAND6_LAYOUT: IslandLayout = { bg: 'island6-level-map', stage: 'island6', label: '이야기 섬 길 그림', line: ISLAND6_PATH_LINE, spots: ISLAND6_PATH_SPOTS, gates: ISLAND6_PATH_GATES, summit: ISLAND6_PATH_SUMMIT, dock: ISLAND6_PATH_DOCK, nodePct: 5.2 }
/** 섬 번호(0 부터) → 그 섬의 길 그림. 섬 1 은 GameIsland1 의 기본값 */
export const ISLAND_LAYOUTS: readonly (IslandLayout | undefined)[] = [undefined, ISLAND2_LAYOUT, ISLAND3_LAYOUT, ISLAND4_LAYOUT, ISLAND5_LAYOUT, ISLAND6_LAYOUT]
/** 본 깃발 · 지난 날을 섬마다 따로 기억하고, 작은 깃발을 쓰는 섬(3 ~ 6) */
const ownStage = (lay: IslandLayout | null): string | null => (lay && /^island[3-6]$/.test(lay.stage) ? lay.stage : null)
export function fitsIsland3Layout(levels: readonly { unitIds: readonly string[] }[]): boolean {
  return levels.length === 5 && levels.every(level => level.unitIds.length === 6) && new Set(levels.flatMap(level => level.unitIds)).size === 30
}
/** 그 길 그림에 들어가는 섬 크기(층 ≤ 구역 수 · 층마다 자리 ≤ 그 구역 자리 수) */
export function fitsLayout(levels: readonly { unitIds: readonly string[] }[], layout: IslandLayout): boolean {
  return levels.length <= layout.spots.length && levels.every((level, i) => level.unitIds.length <= layout.spots[i].length)
}

/** 길 그림의 중심선을 따라 a → b 로 걷는 점들(자리 사이를 곧게 가로지르지 않는다) */
const FOLLOWERS = new Map<IslandLayout['line'], PathFollower>()
function walkAlongPath(line: IslandLayout['line'], a: Pt, b: Pt): Pt[] {
  let follower = FOLLOWERS.get(line)
  if (!follower) { follower = new PathFollower(line.flat().map(([x, y]) => ({ x, y }))); FOLLOWERS.set(line, follower) }
  const f = follower
  const ta = f.nearest({ x: a[0], y: a[1] }).t
  const tb = f.nearest({ x: b[0], y: b[1] }).t
  const n = Math.max(2, Math.round(Math.abs(tb - ta) * 60))
  return Array.from({ length: n + 1 }, (_, i) => { const p = f.at(ta + ((tb - ta) * i) / n); return [p.x, p.y] as const })
}

/** 핍 걷기 — 지난 자리에서 지금 자리로 길을 따라 걷는다(걷기 두 장 번갈아). 다 오면 가리키기. */
function WalkingPip({ path, size, onDone }: { path: readonly (readonly [number, number])[]; size: number; onDone?: () => void }) {
  const [step, setStep] = useState(() => ({ k: path.length - 1, frame: 0, walking: false }))
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (path.length < 2 || reducedMotion()) { setStep({ k: path.length - 1, frame: 0, walking: false }); done.current?.(); return }
    setStep({ k: 0, frame: 0, walking: true })
    let k = 0, frame = 0
    const flip = setInterval(() => { frame = 1 - frame; setStep(s => ({ ...s, frame })) }, 170)
    const move = setInterval(() => {
      k += 1
      if (k >= path.length - 1) { clearInterval(move); setTimeout(() => { clearInterval(flip); setStep({ k: path.length - 1, frame: 0, walking: false }); done.current?.() }, 520) }
      setStep(s => ({ ...s, k: Math.min(k, path.length - 1) }))
    }, 520)
    return () => { clearInterval(flip); clearInterval(move) }
  }, [path])
  const p = path[Math.min(step.k, path.length - 1)]
  return (
    <span className="gm-pip" data-walking={step.walking || undefined} style={at([p[0], p[1]])} aria-hidden="true">
      <PipFigure state="point" pose={step.walking ? (step.frame ? 'walk-b' : 'walk-a') : undefined} size={size} base={false} />
    </span>
  )
}

/** 그림 주소들을 모두 풀어 둔(decode) 뒤 true — 깃발(SVG 안 그림)은 화면 붙잡기(hold)가 기다리지 않아 천이 늦게 뜨면 흰 낱말 딱지만 떠 보였다(r6 §1) */
function useImagesReady(urls: readonly string[]): boolean {
  const key = urls.join('|')
  const [ready, setReady] = useState(urls.length === 0)
  useEffect(() => {
    if (!key) { setReady(true); return }
    let live = true
    setReady(false)
    void Promise.all(key.split('|').map(u => { const im = new Image(); im.src = u; return im.decode().catch(() => undefined) })).then(() => { if (live) setReady(true) })
    return () => { live = false }
  }, [key])
  return ready
}

export function GameIsland1({ nodes, onNode, onPoke, onBack, currentHref, bg: bgName = 'island1-path-map', layout, listening = false, deferCanvas = false, active = true, paused = false }: {
  nodes: readonly IslandNode[]
  onNode: (node: IslandNode, el: HTMLElement) => void
  onPoke: (el: HTMLElement) => void
  onBack: () => void
  currentHref?: string
  /** 배경 이름표(기본: 끊김 없는 길 그림) */
  bg?: string
  /** 길 그림의 잰 값(15회차 — 섬 2 도 같은 화면). 없으면 bg 가 섬 1 길 그림일 때 섬 1 값 */
  layout?: IslandLayout
  /** 영어 소리가 나는 중 — 배경 움직임을 절반으로 */
  listening?: boolean
  /** 바다→섬 당기기 중 — 장면 층(WebGL 준비·텍스처 올리기)을 당기기가 끝난 뒤로 미룬다(측정: 당기기 중 준비하면 한 프레임 117ms) */
  deferCanvas?: boolean
  /** 학습자가 이 섬 안에 있다(false = 바다 뒤에 숨겨 미리 세운 것 — 「본 깃발·지난 날」 기억을 아직 고치지 않는다) */
  active?: boolean
  /** 장면 층 그리기 멈춤(숨겨 데우는 동안 · 당기는 동안). 멈춰도 첫 그림 한 장은 그려 텍스처를 올려 둔다. */
  paused?: boolean
}) {
  const who = useLeadWho()
  // 끊김 없는 길 그림이면 그 그림에서 잰 중심선 위 자리(path-trace.cjs), 아니면 옛 디딤돌 그림의 자리
  const lay = layout ?? (bgName === 'island1-path-map' ? ISLAND1_LAYOUT : null)
  const own = ownStage(lay)
  const seenKey = own ? `${SEEN_KEY}:${own}` : SEEN_KEY
  const daysKey = own ? `${DAYS_KEY}:${own}` : DAYS_KEY
  const bg = lay?.bg ?? bgName
  const spots = lay ? lay.spots : ISLAND1_SPOTS
  const summit = lay ? lay.summit : ISLAND1_SUMMIT
  const spot = (n: IslandNode) => { const row = spots[Math.min(n.level, spots.length - 1)]; return row[Math.min(n.index, row.length - 1)] }
  // 장면 층(Pixi) — 되면 배경·자리·핍을 캔버스가 그리고 DOM 단추는 같은 좌표에서 누름만 받는다. WebGL 이 없으면 아래 DOM 그림 그대로.
  // r9: 이미 세운 장면 층(숨겨 데운 섬)은 당기는 동안에도 떼지 않는다(멈춘 채 둔다) — 떼었다가 섬에 들어온 뒤 다시 세우느라
  //   WebGL 준비·텍스처 올리기 동안 둥근 가림 판이 0.3~1초 굳었다(r8 모션 채점). 아직 세우지 않았을 때만 당기기 뒤로 미룬다.
  // r10 차가운 길(바다에서 막 들어와 세우는 장면 층): DOM 핍이 다 걸은 뒤(onWalked) 장면 층을 세우고, 장면 층의 핍은 도착한 자리에서 시작한다(아래 walk)
  //   당기기 중 장면 층 준비가 큰 일(누른 뒤 529~1275ms 막힘)로 둥근 가림 판을 굳혔고, 다 선 장면 층의 핍이 길 처음부터 다시 걸어 캔버스가
  //   켜지는 프레임에 한 번 더 「툭」 바뀌었다(r9 채점 · r10 프레임 차 24.8 · 21). 장면 층 준비도 한가한 틈에(lazy).
  const [late] = useState(deferCanvas)
  const [walked, setWalked] = useState(() => !deferCanvas || !nodes.some(n => n.state === 'now'))
  const onWalked = useCallback(() => setWalked(true), [])
  const [stageKept, setStageKept] = useState(!deferCanvas)
  useEffect(() => { if (!deferCanvas) setStageKept(true) }, [deferCanvas])
  const stageOn = (!deferCanvas || stageKept) && walked
  const { canvas, onReady: canvasReady, onFallback: canvasFallback, onDrawn: canvasDrawn } = useCanvasShown(paused, stageOn)
  const scene = useRef<IslandSceneHandle | null>(null)
  // 장면 카메라를 따라가는 DOM 층(깃발 줄·종이배·자리 단추) — 매 프레임 React 를 거치지 않고 변수만 바꾼다
  const camLayer = useRef<HTMLDivElement | null>(null)
  const listeningRef = useRef(listening)
  listeningRef.current = listening
  const order = new Map(nodes.map((n, i) => [n.id, i]))
  // 눌림은 손가락이 닿는 순간(pointerdown) — 찌그러짐 + 자리 순서대로 오르는 음. 동작(onNode)은 누름이 끝날 때(click).
  const down = (node: IslandNode, el?: HTMLElement) => {
    scene.current?.press(node.id)
    sfxStep('paper-tick', (order.get(node.id) ?? 0) % 5)
    // 마친 깃발은 DOM 그림이라 장면 층의 눌림이 닿지 않는다 — 깃발 자체가 흔들린다(소리는 위에서 한 번)
    const flag = el?.querySelector<HTMLElement>('.gm-node-flag')
    if (flag) { flag.classList.remove('gm-flag-poke'); void flag.offsetWidth; flag.classList.add('gm-flag-poke') }
  }
  const press = (node: IslandNode, el: HTMLElement) => onNode(node, el)
  // 마친 깃발의 천(flag-a/b/c)과 얹는 낱말 그림 — 다 풀린 뒤에 깃발을 세운다
  const flagUrls = [...new Set([
    ...(['flag-a', 'flag-b', 'flag-c'] as const).map(k => gameAsset(k)?.src ?? ''),
    ...nodes.filter(n => n.state === 'done').map(n => { const p = n.picture ?? gameAsset('prop-star')?.src; return typeof p === 'string' ? p : p?.src ?? '' }),
  ].filter(Boolean))].sort()
  const flagsReady = useImagesReady(nodes.some(n => n.state === 'done') ? flagUrls : [])
  const now = nodes.find(n => n.state === 'now')
  // 핍이 걸어올 길: 지금 자리 앞의 마친 자리 둘(없으면 선착장)에서 지금 자리로
  const nowAt = now ? nodes.indexOf(now) : -1
  const walkNow: (readonly [number, number])[] = now
    ? lay
      ? walkAlongPath(lay.line, nowAt > 0 ? spot(nodes[Math.max(0, nowAt - 2)]) : lay.dock, spot(now))
      : [...(nowAt > 0 ? nodes.slice(Math.max(0, nowAt - 2), nowAt).map(spot) : [[16, 86] as const]), spot(now)]
    : own && nodes.some(node => node.state === 'done')
      ? [spot(nodes.filter(node => node.state === 'done').at(-1)!)]
      : []
  // 같은 길이면 같은 배열 — 다시 그릴 때마다 새 배열이면 DOM 핍이 처음부터 다시 걸었다(r10: 장면 층 상태가 바뀔 때마다 걸음이 되감겨 겹침 끝에 튀었다)
  const walkKey = walkNow.map(p => p.join(',')).join(' ')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const walk = useMemo(() => walkNow, [walkKey])
  // 새로 마친 자리·새로 열린 문 — 처음 그릴 때 한 번 정하고 기억을 갱신한다
  // 읽기는 처음 그릴 때(미리 세울 때도), 기억 쓰기는 학습자가 실제로 들어왔을 때 한 번(r5 §5 — 들어가지 않은 섬을 「본 것」으로 적지 않는다)
  const [celebrate] = useState(() => {
    if (typeof window === 'undefined') return { bloom: [], gates: [] }
    let seen: Set<string> | null = null
    try { const raw = window.localStorage.getItem(seenKey); seen = raw ? new Set(JSON.parse(raw) as string[]) : null } catch { seen = null }
    return freshlyDone(nodes, seen)
  })
  // 어제 핀 꽃 — 지난 날 마친 자리에 작은 꽃 무리가 남아 있다(보상·점수와 무관한 기억)
  const [memory] = useState<string[]>(() => {
    if (typeof window === 'undefined') return []
    let log: DayLog = {}
    try { log = JSON.parse(window.localStorage.getItem(daysKey) ?? '{}') as DayLog } catch { log = {} }
    return lastDayBlooms(log, todayKey()).filter(id => nodes.some(n => n.id === id && n.state === 'done'))
  })
  const recorded = useRef(false)
  useEffect(() => {
    if (!active || recorded.current) return
    recorded.current = true
    const done = nodes.filter(n => n.state === 'done').map(n => n.id)
    try { window.localStorage.setItem(seenKey, JSON.stringify(done)) } catch { /* 이번만 */ }
    let log: DayLog = {}
    try { log = JSON.parse(window.localStorage.getItem(daysKey) ?? '{}') as DayLog } catch { log = {} }
    try { window.localStorage.setItem(daysKey, JSON.stringify(recordDay(log, todayKey(), done))) } catch { /* 이번만 */ }
  // 들어온 그때 한 번
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])
  const build = useCallback(async (ctx: Parameters<typeof buildIslandScene>[0]) => {
    const src = (key: string, fallback: string) => gameAsset(key)?.src ?? gameAsset(fallback)?.src ?? ''
    const handle = await buildIslandScene(ctx, {
      bg: src(bg, 'island1-level-map'),
      nodeArt: { done: src('node-done', 'node-next'), now: src('node-now', 'node-next'), next: src('node-next', 'node-next'), locked: src('node-locked', 'node-next') },
      nodes: nodes.map(n => { const [x, y] = spot(n); return { id: n.id, x, y, state: n.state } }),
      // 자리 지름 = 길 폭의 1.2배(ROUND2 §2) — 잰 폭(그림 너비 %)을 화면 높이 % 로(그림 3:2)
      nodeSize: lay ? lay.nodePct * 1.5 : 7.2,
      pip: mapLeadArt(who),
      walk: (late ? walk.slice(-1) : walk).map(([x, y]) => ({ x, y })),
      listening: () => listeningRef.current,
      gates: lay ? lay.gates.map(([x, y]) => ({ x, y })) : undefined,
      celebrate,
      memory,
      onCamera: (s, x, y) => {
        const el = camLayer.current
        if (!el) return
        el.style.setProperty('--gm-cam-s', String(s))
        el.style.setProperty('--gm-cam-x', String(x))
        el.style.setProperty('--gm-cam-y', String(y))
      },
    })
    scene.current = handle
    return handle
  // 자리 상태·길이 바뀌면 장면을 다시 짓는다
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bg, late, who, nodes.map(n => `${n.id}:${n.state}`).join('|')])
  return (
    <GameStage bg={bg} className={`gm-island1${own ? ' gm-island3' : ''}`} label={lay?.label ?? '소리 섬 길 그림'} canvas={canvas}>
      {stageOn && <PixiStage key={own ? `${walkKey}:${nodes.map(n => n.state).join(',')}` : undefined} name={lay?.stage ?? 'island1'} build={build} reduced={reducedMotion()} paused={paused} lazy={late} onReady={canvasReady} onFallback={canvasFallback} onDrawn={canvasDrawn} />}
      <div className="gm-cam" ref={camLayer}>
      <button type="button" tabIndex={-1} className="pm-poke gm-poke gm-summit pc-touch" style={at(summit)} aria-label="섬의 큰 것" data-reacts="wobble" onClick={e => onPoke(e.currentTarget)} />
      {/* 자리 그림 지름 = 길 폭 × 1.2 (누름 칸 .gm-node-spot 5.4% 는 그대로 — 64px 이상) */}
      <ol className="pm-path gm-path" aria-label="산길" data-flags-ready={flagsReady || undefined} style={lay ? { ['--gm-node-art' as string]: `${(lay.nodePct / 5.4) * 100}%` } : undefined}>
        {spots.map((_, level) => {
          const inLevel = nodes.filter(n => n.level === level)
          if (!inLevel.length) return null
          return (
            <li key={level} className="gm-zone" data-zone={level + 1}>
              <ul className="pm-flags gm-nodes">
                {inLevel.map(node => {
                  const s = spot(node)
                  const variant = (node.seed % 3) as 0 | 1 | 2
                  const cloth = FLAG_CLOTH[variant]
                  const inner = (
                    <>
                      <span className="gm-node-art" aria-hidden="true"><Stepstone look={node.state} size={64} /></span>
                      {node.state === 'done' && (
                        <span className="gm-node-flag" aria-hidden="true">
                          <Flag size={78} variant={variant} seed={node.seed} picture={node.picture ?? gameAsset('prop-star')?.src} pictureSpot={cloth} />
                        </span>
                      )}
                    </>
                  )
                  const common = { className: 'pm-flag gm-node pc-touch', 'data-node-id': node.id, 'data-flag': node.state === 'now' ? 'current' : node.state === 'done' ? 'done' : 'ahead', 'data-node': node.state, 'data-done': node.state === 'done', 'data-picture': !!node.picture } as const
                  return (
                    <li key={node.id} className="pm-flag-spot gm-node-spot" data-current={node.state === 'now' || undefined} data-fresh={celebrate.bloom.includes(node.id) || undefined} style={at(s)}>
                      {node.state === 'now' && currentHref ? (
                        <a href={currentHref} {...common} onPointerDown={e => down(node, e.currentTarget)} className={`${common.className} pc-glint`} aria-current="step" aria-label={`${node.name} 지금 시작`} onClick={e => { e.preventDefault(); press(node, e.currentTarget) }}>{inner}</a>
                      ) : (
                        <button type="button" {...common} onPointerDown={e => down(node, e.currentTarget)} aria-current={node.state === 'now' ? 'step' : undefined} aria-label={node.state === 'done' ? `${node.name} 마친 깃발` : node.state === 'locked' ? `${node.name} 접힌 자리` : `${node.name} 자리`}
                          onClick={e => press(node, e.currentTarget)}>{inner}</button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ol>
      {now && canvas !== 'on' && <WalkingPip path={walk} size={110} onDone={late ? onWalked : undefined} />}
      <button type="button" className="pm-back gm-back pc-touch" aria-label="바다 지도로" data-control="to-sea" onClick={onBack} style={at([7, 88])}>
        <span className="pm-back-boat"><Boat size={110} /></span>
      </button>
      </div>
    </GameStage>
  )
}

/** 바다의 낱말 놀잇감(r6 §3) — 밤하늘의 달·별, 섬 사이 물에서 뛰는 물고기. 아래 쟁반의 카드 셋을 끌어 붙이는 손 놀이.
 *  그림은 판정 통과 원화(낱말 그림·별 소품)만 쓰고, 하나라도 없으면 놀잇감 전체를 놓지 않는다(평면 그림으로 대신하지 않는다). */
function SeaWords() {
  const star = gameAsset('prop-star')
  const moon = wordArt('moon', true)
  const fish = wordArt('fish', true)
  if (!star || !moon || !fish) return null
  const toys: WordToySpec[] = [
    { word: 'moon', art: moon, layer: 'word-moon', audio: '/kids/media/expansion/moon.wav', x: 89.5, y: 17, h: '11vmin', tag: 'left', motion: 'bob' },
    { word: 'star', art: star.src, layer: star.key, audio: '/kids/media/expansion/star.wav', x: 75, y: 13.5, h: '8vmin', tag: 'left', motion: 'bob' },
    { word: 'fish', art: fish, layer: 'word-fish', audio: '/kids/media/expansion/fish.wav', x: 41, y: 83, h: '10vmin', tag: 'right', motion: 'hop' },
  ]
  return <WordToys toys={toys} match={['moon', 'star', 'fish']} seed={5} />
}

/** 바다의 늘 움직임(3차 지시 §4) — 갈매기 둘(하늘을 가로지르며 날갯짓), 섬 1 모래톱의 게(집게 흔들기). 판정 통과 그림이 있을 때만(없으면 없음 · 대신 평면을 그리지 않는다). */
function SeaLife() {
  const gull = gameAsset('prop-gull')
  const crab = gameAsset('prop-crab')
  const s1 = SEA7_SLOTS[0]
  return (
    <div className="gm-sea-life" aria-hidden="true">
      {gull && [0, 1].map(i => (
        <span key={i} className="gm-gull" style={{ ['--gm-g' as string]: i }}>
          {/* 누르면 날개를 크게 털고 종이 펄럭 소리(지나가는 손님도 닿으면 반응한다) */}
          <img src={gull.src} alt="" draggable={false} data-game-layer={gull.key} data-reacts="wobble" onPointerDown={e => wobble(e.currentTarget, 'paper-flap')} />
        </span>
      ))}
      {crab && (
        <span className="gm-crab" style={{ left: `${s1.x + s1.r * 0.95}%`, top: `${s1.y + s1.r * 1.5 * 0.62}%` }}>
          <img src={crab.src} alt="" draggable={false} data-game-layer={crab.key} />
        </span>
      )}
    </div>
  )
}

/** 배 뒤 물보라 — 종이 구름 조각(판정 통과 map-cloud-a)을 작게 써서 거품으로. 늘 작게 일었다 사라진다. */
function BoatSpray() {
  const foam = gameAsset('map-cloud-a')
  if (!foam) return null
  return (
    <span className="gm-spray" aria-hidden="true">
      {[0, 1, 2].map(i => <img key={i} src={foam.src} alt="" draggable={false} data-game-layer={foam.key} style={{ ['--gm-s' as string]: i }} />)}
    </span>
  )
}
