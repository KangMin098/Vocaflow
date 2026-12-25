// apps/web/src/components/kids/papercut/motion/PixiStage.tsx
// 장면 층(정본 §2.1·§8.2) — 한 장면(Container)을 그리기 층(stage-engine: Pixi 앱 · WebGL 맥락 하나)에 끼운다. 누름과 글은 DOM(부모가 그린다).
// r14: 장면마다 앱·맥락을 만들고 부수던 것(init · loseContext)을 없앴다 — 화면을 옮기면 같은 캔버스가 새 자리로 옮겨 가고 장면만 바뀐다.
// - WebGL 이 없으면 엔진이 던진다 → onFallback(임시 SVG 화면 그대로).
// - 화면이 가려지면(visibilitychange·화면 밖) 그리기를 멈춘다. 10초 누름 없으면 30fps, 2분이면 멈춤(§2.4 배터리) — 엔진이 지금 장면 하나만 돌린다.
// - 프레임이 떨어지면 입자 → 그물 → 시차 순으로 끈다(FrameGovernor).
// - 떠날 때 장면 그릇을 부수고, 다른 장면이 쓰지 않는 텍스처를 내린다(전환이 끝난 뒤 한가한 틈에).
'use client'
import { useEffect, useRef, type CSSProperties } from 'react'
import type { Application, Container } from 'pixi.js'
import { FrameGovernor, type Feature } from './core'
import { acquireEngine, afterTransition, apply, capNow, claim, drop, forgetUploaded, idle, isPinned, redraw, releaseEngine, warmOffscreen, type Pixi, type Slot } from './stage-engine'

export type SceneContext = {
  PIXI: Pixi
  app: Application
  root: Container
  /** 장면이 그려질 자리(캔버스가 붙는 DOM) — 캔버스는 장면 사이를 옮겨 다니므로 위치 찾기는 이것으로 */
  host: HTMLElement
  /** 캔버스 크기(CSS px) */
  size: () => { w: number; h: number }
  reduced: boolean
}

export type SceneHandle = {
  /** 장면이 받은 텍스처 주소(떠날 때 내린다) */
  urls: string[]
  /** 한 프레임: dt 초, now 초(밖에서 넘긴 시계) */
  tick: (dt: number, now: number) => void
  resize?: (w: number, h: number) => void
  shed?: (feature: Feature) => void
  destroy?: () => void
  /** 늘 움직이는 것의 이름(측정) */
  ambient?: string[]
  /** 지금 배경 움직임 크기(1 평소 · 0.5 듣는 중 · 0 줄이기)와 입자 수(측정) */
  probe?: () => { ambientScale: number; particles: number }
}

/** 측정용 — 검사 도구가 읽는다(값만, 비밀 없음) */
export type MotionStats = { renderer: string; frames: number; dts: number[]; shed: Feature[]; running: boolean; fpsCap: number; textures: number; initMs: number; ambient: string[]; ambientScale: number; particles: number; pressAt: number[] }
declare global { interface Window { __pcMotion?: Record<string, MotionStats> } }

/** 장면들이 지금 쓰고 있는 텍스처 주소 → 쓰는 장면 수(늦춘 정리가 새 장면의 그림을 내리지 않게) */
const liveUrls = new Map<string, number>()
/** 장면 정리를 미루는 시간 — 화면 넘김 움직임(바다→섬 0.72초)이 끝난 뒤 */
const TEARDOWN_DELAY_MS = 900
const TEARDOWN_IDLE_MAX_MS = 4000
/** 지금 짓고 있는 장면 수 — 짓는 동안 받은 그림은 아직 liveUrls 에 없으므로 그동안은 그림을 내리지 않는다 */
let building = 0

/** 서 있는 장면 층(장면 상자 → 곧바로 멈추기). React 갱신을 기다리지 않고 멈출 때 쓴다(바다→섬 당기기 시작 프레임). */
const stages = new Map<HTMLElement, () => void>()
/** root 안의 장면 층을 이 프레임에 멈춘다 — 다음 React 갱신이 paused 를 넘기기 전까지 그대로 멈춰 있다 */
export function pauseStagesIn(root: Element | null): void {
  if (!root) return
  for (const [host, stop] of stages) if (root.contains(host)) stop()
}
/** 멈춘 채 한 장만 다시 그리는 함수(장면 상자 → 그리기) */
const redrawers = new Map<HTMLElement, () => void>()
/**
 * root 안의 장면 층이 캔버스를 가져가 멈춘 채 이 프레임에 한 장 그린다 — 바다 뒤에 숨겨 세운 섬은 캔버스 없이 서 있다가
 * 당기기 시작 프레임에 캔버스를 넘겨받는다(바다는 지금 그림을 한 장 남긴다 · stage-engine claim).
 */
export function redrawStagesIn(root: Element | null): void {
  if (!root) return
  for (const [host, draw] of redrawers) if (root.contains(host)) draw()
}

export function PixiStage({ name, build, reduced, onReady, onFallback, onDrawn, className, style, paused = false, lazy = false }: {
  name: string
  /** 잠깐 그리기를 멈춘다(마지막 그림은 그대로 남는다) — 바다→섬 당기는 동안 뒤에 남은 바다 물결처럼 보이는 동안 다시 그릴 까닭이 없는 때.
   *  멈춘 채 세운 장면은 캔버스를 가져가지 않는다(숨겨 세운 섬 — 화면에 내지 않고 한 장 그려 GPU 에 올려 둔다). */
  paused?: boolean
  /** 돌면서 세울 때도 장면 짓기를 한가한 틈에 한다(r10 — 바다에서 막 들어온 섬: 핍이 걷는 프레임 사이에 끼지 않게) */
  lazy?: boolean
  build: (ctx: SceneContext) => Promise<SceneHandle>
  reduced: boolean
  onReady?: () => void
  onFallback?: (reason: string) => void
  /** 돌기 시작한(처음·멈춤이 풀린) 뒤 두 프레임을 실제로 그렸다 — 그 전에는 화면의 캔버스가 비어 있을 수 있다 */
  onDrawn?: () => void
  className?: string
  style?: CSSProperties
}) {
  const host = useRef<HTMLDivElement>(null)
  const buildRef = useRef(build)
  buildRef.current = build
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  const lazyRef = useRef(lazy)
  lazyRef.current = lazy
  const slotRef = useRef<Slot | null>(null)
  // 돌기 시작한 뒤 남은 프레임 수(0 = 알렸음)
  const drawnWait = useRef(2)
  useEffect(() => {
    const slot = slotRef.current
    if (!paused) drawnWait.current = 2
    if (!slot) return
    slot.paused = paused
    // 멈춤이 풀리면 캔버스를 가져와 돈다(당기기 끝 · 섬 안으로)
    if (!paused && slot.built) claim(slot)
    apply()
  }, [paused])
  const cb = useRef({ onReady, onFallback, onDrawn })
  cb.current = { onReady, onFallback, onDrawn }

  useEffect(() => {
    const el = host.current
    if (!el) return
    let cancelled = false
    let held: string[] = []
    let handle: SceneHandle | null = null
    let PIXI: Pixi | null = null
    let root: Container | null = null
    let slot: Slot | null = null
    const t0 = performance.now()
    const stats: MotionStats = { renderer: 'none', frames: 0, dts: [], shed: [], running: false, fpsCap: 60, textures: 0, initMs: 0, ambient: [], ambientScale: 1, particles: 0, pressAt: [] }
    window.__pcMotion = { ...(window.__pcMotion ?? {}), [name]: stats }

    // 멈춘 채 세우는 장면(숨겨 데우는 섬)·늦게 세우는 장면은 짓기를 한가한 틈에 한다(배가 당겨 가는 프레임 사이에 끼지 않게). 전환 중이면 끝난 뒤.
    const gate = (timeout: number) => new Promise<void>(res => {
      if (!pausedRef.current && !lazyRef.current) { res(); return }
      afterTransition(() => idle(res, timeout))
    })
    // 엔진은 이 효과가 쥐고 정리에서 한 번 놓는다(맥락은 놓아도 남는다)
    const enginePromise = acquireEngine()
    ;(async () => {
      try {
        const engine = await enginePromise
        if (cancelled) return
        PIXI = engine.PIXI
        const { app } = engine
        stats.renderer = app.renderer.name
        await gate(600)
        if (cancelled) return
        root = new PIXI.Container()
        const size = () => ({ w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) })
        building++
        try { handle = await buildRef.current({ PIXI, app, root, host: el, size, reduced }) } finally { building-- }
        // 짓는 사이 떠났으면 장면이 만든 것(generateTexture 등)을 여기서 부순다 — 맥락을 버리지 않으므로 그대로 두면 쌓인다
        if (cancelled) { handle.destroy?.(); handle = null; return }
        held = [...handle.urls]
        for (const u of held) liveUrls.set(u, (liveUrls.get(u) ?? 0) + 1)
        stats.textures = handle.urls.length
        stats.ambient = handle.ambient ?? []
        stats.initMs = Math.round(performance.now() - t0)

        const governor = new FrameGovernor()
        let clock = 0
        const h = handle
        slot = {
          name, host: el, root, built: true, paused: pausedRef.current, still: null,
          resize: (w, hh) => h.resize?.(w, hh),
          frame: dtMs => {
            const dt = Math.min(dtMs / 1000, 0.1)
            clock += dt
            stats.frames++
            stats.running = true
            stats.fpsCap = capNow()
            if (drawnWait.current > 0 && --drawnWait.current === 0) cb.current.onDrawn?.()
            stats.dts.push(dtMs)
            if (stats.dts.length > 600) stats.dts.shift()
            if (stats.fpsCap >= 60) {
              const shed = governor.frame(dt)
              if (shed) { stats.shed.push(shed); h.shed?.(shed) }
            }
            h.tick(dt, clock)
            const probe = h.probe?.()
            if (probe) { stats.ambientScale = probe.ambientScale; stats.particles = probe.particles }
          },
        }
        slotRef.current = slot
        const s = slot
        const ro = new ResizeObserver(() => { const z = size(); if (el.contains(app.canvas)) app.renderer.resize(z.w, z.h); h.resize?.(z.w, z.h) })
        ro.observe(el)
        stages.set(el, () => { pausedRef.current = true; s.paused = true; stats.running = false; apply() })
        redrawers.set(el, () => redraw(s))
        cleanupExtra = () => { ro.disconnect(); stages.delete(el); redrawers.delete(el) }
        if (!s.paused) claim(s)
        // 멈춘 채 세웠으면(숨겨 데운 섬) 캔버스를 가져가지 않고 화면 밖에 한 장 그려 텍스처·셰이더를 GPU 에 올려 둔다 — 풀릴 때 첫 프레임이 가볍다
        else afterTransition(() => idle(() => { if (!cancelled) warmOffscreen(s) }, 1200))
        cb.current.onReady?.()
      } catch (error) {
        if (cancelled) return
        stats.renderer = 'fallback'
        cb.current.onFallback?.(String((error as Error)?.message ?? error))
      }
    })()
    let cleanupExtra: (() => void) | null = null

    return () => {
      cancelled = true
      cleanupExtra?.()
      slotRef.current = null
      if (slot) drop(slot)
      handle?.destroy?.()
      for (const u of held) liveUrls.set(u, Math.max(0, (liveUrls.get(u) ?? 1) - 1))
      stats.running = false
      stats.textures = 0
      const deadRoot = root
      const urls = held
      const P = PIXI
      // 그리기는 곧바로 멈추고(캔버스를 뗌), 장면 그릇 부수기·텍스처 내리기는 전환이 끝난 뒤 한가한 틈에 — 맥락은 지우지 않는다
      let tries = 0
      const teardown = () => {
        // 다른 장면이 짓는 중이면(같은 그림을 받고 있을 수 있다) 끝난 뒤에 — 최대 10번 미룬다
        if (building > 0 && tries++ < 10) { window.setTimeout(() => idle(teardown, TEARDOWN_IDLE_MAX_MS), 500); return }
        deadRoot?.destroy({ children: true, texture: false, textureSource: false })
        if (P && urls.length) {
          const cached = urls.filter(u => (liveUrls.get(u) ?? 0) === 0 && !isPinned(u) && P.Assets.cache.has(u))
          if (cached.length) { forgetUploaded(cached); void P.Assets.unload(cached).catch(() => undefined) }
        }
      }
      if (deadRoot || urls.length) window.setTimeout(() => afterTransition(() => idle(teardown, TEARDOWN_IDLE_MAX_MS)), TEARDOWN_DELAY_MS)
      releaseEngine()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, reduced])

  return <div ref={host} className={className} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...style }} data-pixi-host={name} />
}
