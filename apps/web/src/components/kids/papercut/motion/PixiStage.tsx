// apps/web/src/components/kids/papercut/motion/PixiStage.tsx
// 장면 층(정본 §2.1·§8.2) — PixiJS(pixi.js 8.23.0, WebGL만) 캔버스 하나. 누름과 글은 DOM(부모가 그린다).
// 확인한 문서(2026-12-21): https://pixijs.com/8.x/guides/components/application · https://pixijs.download/v8.24.0/docs/app.Application.html.md
//   · filters https://pixijs.download/v8.24.0/docs/filters.html.md · GC https://pixijs.download/v8.24.0/docs/core-concepts-6.html.md
// - preference: ['webgl'] 는 허용 목록 → WebGL 이 없으면 init 이 던진다 → onFallback(임시 SVG 화면 그대로).
// - 화면이 가려지면(visibilitychange·화면 밖) 그리기를 멈춘다. 10초 누름 없으면 30fps, 2분이면 멈춤(§2.4 배터리).
// - 프레임이 떨어지면 입자 → 그물 → 시차 순으로 끈다(FrameGovernor).
// - 떠날 때 장면이 쓴 텍스처를 내리고(Assets.unload) 앱을 부순다.
'use client'
import { registerSnapshot } from '../game-art/hold'
import { useEffect, useRef, type CSSProperties } from 'react'
import type { Application, Container } from 'pixi.js'
import { FrameGovernor, type Feature } from './core'
import { enterStage, sharpest } from './cuts'

type Pixi = typeof import('pixi.js')

export type SceneContext = {
  PIXI: Pixi
  app: Application
  root: Container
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

/** 화면의 가로 · 세로를 각각 9할 넘게 덮는 보이는 그림의 수 */
function wideLayers(app: Application): number {
  const { width, height } = app.screen; let n = 0
  const walk = (c: Container) => { if (!c.visible || c.alpha <= 0) return; const kids = c.children as Container[]; if (kids?.length) kids.forEach(walk); else { const b = c.getBounds(); if (Math.min(b.maxX, width) - Math.max(b.minX, 0) >= width * 0.9 && Math.min(b.maxY, height) - Math.max(b.minY, 0) >= height * 0.9) n++ } }
  try { walk(app.stage) } catch { return -1 }
  return n
}
/** 그림 장치에 올라 있는 그림을 펼친 크기로 센다(가로 × 세로 × 4바이트, 작은 단계 그림이 있으면 1.33배) */
function artMegabytes(app: Application): number {
  try { const held = (app.renderer as unknown as { texture?: { managedTextures?: readonly ({ pixelWidth: number; pixelHeight: number; mipLevelCount?: number } | null)[] } }).texture?.managedTextures; return held ? held.reduce((n, s) => !s || !(s.pixelWidth * s.pixelHeight > 0) ? n : n + s.pixelWidth * s.pixelHeight * 4 * ((s.mipLevelCount ?? 1) > 1 ? 1.33 : 1), 0) / 1048576 : -1 } catch { return -1 }
}
/** 측정용 — 검사 도구가 읽는다(값만, 비밀 없음) */
export type MotionStats = { renderer: string; frames: number; dts: number[]; shed: Feature[]; running: boolean; fpsCap: number; textures: number; initMs: number; ambient: string[]; ambientScale: number; particles: number; pressAt: number[]; /** 지금 화면을 거의 다 덮는 그림이 몇 겹인가(부를 때 센다). 정지 배경이 합쳐졌으면 한둘이다 */ wide?: () => number; /** 그림 장치에 올라 있는 그림의 크기(MB). 펼친 크기의 셈이라 실제와 조금 다르다 */ art?: () => number }
declare global { interface Window { __pcMotion?: Record<string, MotionStats> } }

const IDLE_30FPS_MS = 10_000
const IDLE_STOP_MS = 120_000

/** 장면들이 지금 쓰고 있는 텍스처 주소 → 쓰는 장면 수(늦춘 정리가 새 장면의 그림을 내리지 않게) */
const liveUrls = new Map<string, number>()
/** 장면 정리를 미루는 시간 — 화면 넘김 움직임(바다→섬 0.72초)이 끝난 뒤 */
const TEARDOWN_DELAY_MS = 900
const TEARDOWN_IDLE_MAX_MS = 4000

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
 * root 안의 장면 층을 멈춘 채 이 프레임에 한 장 그린다 — 화면 밖에 숨겨 데운 장면 층은 그 사이 그림을 잃어(투명) 보일 때 비었다
 * (r5 후속 녹화: 바다→섬 당기기 동안 크림 바탕에 깃발만). 당기기 시작 프레임에 부른다.
 */
export function redrawStagesIn(root: Element | null): void {
  if (!root) return
  for (const [host, draw] of redrawers) if (root.contains(host)) draw()
}

/** 장면이 청하는 그림의 주소를 모두 센다. 장면이 urls 에 빠뜨린 것도 쓰는 동안 내려가지 않는다 */
function watched(PIXI: Pixi, hold: (urls: readonly string[]) => void): Pixi {
  const load = (u: unknown, ...rest: unknown[]) => { hold((Array.isArray(u) ? u : [u]).filter((x): x is string => typeof x === 'string')); return (PIXI.Assets.load as (...a: unknown[]) => unknown)(u, ...rest) }
  const get = (u: unknown) => { const v = (PIXI.Assets.get as (a: unknown) => unknown)(u); if (v && typeof u === 'string') hold([u]); return v } // 이미 받아 둔 것을 집어 쓰는 장면도 센다
  const Assets = new Proxy(PIXI.Assets, { get: (t, k) => { if (k === 'load') return load; if (k === 'get') return get; const v = Reflect.get(t, k, t) as unknown; return typeof v === 'function' ? v.bind(t) : v } })
  return { ...PIXI, Assets }
}

export function PixiStage({ name, build, reduced, onReady, onFallback, onDrawn, className, style, paused = false, lazy = false }: {
  name: string
  /** 잠깐 그리기를 멈춘다(마지막 그림은 그대로 남는다) — 바다→섬 당기는 동안 뒤에 남은 바다 물결처럼 보이는 동안 다시 그릴 까닭이 없는 때 */
  paused?: boolean
  /** 돌면서 세울 때도 큰 한 덩어리 일(WebGL 준비 · 장면 짓기)을 한가한 틈에 한다(r10 — 바다에서 막 들어온 섬: 핍이 걷는 프레임 사이에 끼지 않게) */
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
  const applyRef = useRef<(() => void) | null>(null)
  // 돌기 시작한 뒤 남은 프레임 수(0 = 알렸음)
  const drawnWait = useRef(2)
  useEffect(() => { if (!paused) drawnWait.current = 2; applyRef.current?.() }, [paused])
  const cb = useRef({ onReady, onFallback, onDrawn })
  cb.current = { onReady, onFallback, onDrawn }

  useEffect(() => {
    const el = host.current
    if (!el) return
    let cancelled = false
    const held: string[] = []
    // 청한 순간부터 센다. 다 지은 뒤에 세면 그 사이에 앞 장면의 정리가 같은 그림을 내려 새 장면이 던진다
    const hold = (urls: readonly string[]) => { if (!cancelled) for (const u of urls) if (!held.includes(u)) { held.push(u); liveUrls.set(u, (liveUrls.get(u) ?? 0) + 1) } }
    let app: Application | null = null
    let handle: SceneHandle | null = null
    let PIXI: Pixi | null = null
    const cleanups: (() => void)[] = []
    const t0 = performance.now()
    const stats: MotionStats = { renderer: 'none', frames: 0, dts: [], shed: [], running: false, fpsCap: 60, textures: 0, initMs: 0, ambient: [], ambientScale: 1, particles: 0, pressAt: [] }
    window.__pcMotion = { ...(window.__pcMotion ?? {}), [name]: stats }

    // r9: 멈춘 채 세우는 장면 층(숨겨 데우는 섬)은 큰 한 덩어리 일(WebGL 준비 · 장면 짓기)을 한가한 틈에 한다 — 배가 당겨 가는 프레임
    //   사이에 끼어 67~233ms 프레임을 냈다(r8 모션 채점 차가운 길). 늦어도 timeout 뒤에는 한다.
    const gate = (timeout: number) => new Promise<void>(res => {
      if (!pausedRef.current && !lazyRef.current) { res(); return }
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
      if (w.requestIdleCallback) w.requestIdleCallback(() => res(), { timeout }); else window.setTimeout(res, 0)
    })
    ;(async () => {
      try {
        PIXI = await import('pixi.js')
        if (cancelled) return
        if (!PIXI.isWebGLSupported()) throw new Error('webgl-unsupported')
        await gate(600)
        if (cancelled) return
        app = new PIXI.Application()
        await app.init({
          preference: ['webgl'] as unknown as 'webgl',
          backgroundAlpha: 0,
          antialias: false, // 종이 그림은 가장자리 계단이 거의 안 보이고, 끄면 물 셰이더 단계가 가벼워진다
          autoDensity: true,
          resolution: Math.min(window.devicePixelRatio || 1, sharpest(name)),
          resizeTo: el,
          autoStart: false,
          // 장면 층은 누름을 받지 않는다(누름은 같은 자리 DOM 단추) — Pixi 이벤트 체계의 문서 전체 pointermove 히트 테스트를 끈다(측정 ×4: 누를 때 17ms)
          eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
        })
        if (cancelled) { app.destroy(true, { children: true }); app = null; return }
        app.canvas.setAttribute('aria-hidden', 'true')
        const stage = app; stats.wide = () => wideLayers(stage); stats.art = () => artMegabytes(stage)
        app.canvas.dataset.pixiScene = name
        app.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none'
        el.appendChild(app.canvas)
        // 장면 붙잡기(game-art/hold.ts): 떠날 때 지금 그림을 한 번 그려 곧바로 2D 캔버스로 옮긴다(WebGL 버퍼는 그린 직후에만 읽힌다)
        {
          const live = app
          cleanups.push(registerSnapshot(live.canvas, () => {
            try {
              live.render()
              const copy = document.createElement('canvas')
              copy.width = live.canvas.width; copy.height = live.canvas.height
              copy.getContext('2d')?.drawImage(live.canvas, 0, 0)
              return copy
            } catch { return null }
          }))
        }
        stats.renderer = app.renderer.name
        const size = () => ({ w: el.clientWidth, h: el.clientHeight })
        await gate(600)
        if (cancelled) { app.destroy(true, { children: true }); app = null; return }
        enterStage(name)
        handle = await buildRef.current({ PIXI: watched(PIXI, hold), app, root: app.stage, size, reduced })
        if (cancelled) return
        hold(handle.urls)
        stats.textures = handle.urls.length
        stats.ambient = handle.ambient ?? []
        stats.initMs = Math.round(performance.now() - t0)

        const governor = new FrameGovernor()
        let clock = 0
        app.ticker.add(ticker => {
          const dt = Math.min(ticker.deltaMS / 1000, 0.1)
          clock += dt
          stats.frames++
          if (drawnWait.current > 0 && --drawnWait.current === 0) cb.current.onDrawn?.()
          stats.dts.push(ticker.deltaMS)
          if (stats.dts.length > 600) stats.dts.shift()
          if (stats.fpsCap >= 60) {
            const shed = governor.frame(dt)
            if (shed) { stats.shed.push(shed); handle?.shed?.(shed) }
          }
          handle?.tick(dt, clock)
          const probe = handle?.probe?.()
          if (probe) { stats.ambientScale = probe.ambientScale; stats.particles = probe.particles }
        })
        const ro = new ResizeObserver(() => { const s = size(); handle?.resize?.(s.w, s.h) })
        ro.observe(el)
        cleanups.push(() => ro.disconnect())

        // 그리기 멈춤/다시: 가려짐 · 화면 밖 · 오래 누름 없음
        let visible = !document.hidden
        let onScreen = true
        let lastInput = performance.now()
        const apply = () => {
          if (!app) return
          const idle = performance.now() - lastInput
          const run = visible && onScreen && idle < IDLE_STOP_MS && !pausedRef.current
          const cap = idle > IDLE_30FPS_MS ? 30 : 60
          if (cap !== stats.fpsCap) { stats.fpsCap = cap; app.ticker.maxFPS = cap === 60 ? 0 : cap }
          if (run && !stats.running) { app.start(); stats.running = true }
          if (!run && stats.running) { app.stop(); stats.running = false }
        }
        applyRef.current = apply
        cleanups.push(() => { applyRef.current = null })
        stages.set(el, () => { pausedRef.current = true; apply() })
        cleanups.push(() => { stages.delete(el) })
        redrawers.set(el, () => { try { app?.render() } catch { /* 다음 그리기에서 */ } })
        cleanups.push(() => { redrawers.delete(el) })
        const onVis = () => { visible = !document.hidden; apply() }
        const onInput = () => { lastInput = performance.now(); apply() }
        document.addEventListener('visibilitychange', onVis)
        window.addEventListener('pointerdown', onInput, { passive: true })
        window.addEventListener('keydown', onInput)
        const io = new IntersectionObserver(entries => { onScreen = entries.some(e => e.isIntersecting); apply() })
        io.observe(el)
        const idleTimer = window.setInterval(apply, 2000)
        cleanups.push(() => {
          document.removeEventListener('visibilitychange', onVis)
          window.removeEventListener('pointerdown', onInput)
          window.removeEventListener('keydown', onInput)
          io.disconnect()
          window.clearInterval(idleTimer)
        })
        apply()
        // 멈춘 채 세워졌으면(r5 §5 미리 데우기) 첫 그림 한 장만 그려 텍스처·셰이더를 GPU 에 올려 둔다 — 풀릴 때 첫 프레임이 가볍다
        if (!stats.running) { try { app.render() } catch { /* 다음 그리기에서 */ } }
        cb.current.onReady?.()
      } catch (error) {
        if (cancelled) return
        stats.renderer = 'fallback'
        cb.current.onFallback?.(String((error as Error)?.message ?? error))
      }
    })()

    return () => {
      cancelled = true
      for (const c of cleanups) c()
      app?.ticker?.stop() // 먼저 멈춘다: 장면이 제 그림을 버린 뒤 한 장 더 그리면 던진다
      handle?.destroy?.()
      for (const u of held) liveUrls.set(u, Math.max(0, (liveUrls.get(u) ?? 1) - 1))
      // 그리기는 곧바로 멈추고, 무거운 정리(WebGL 해제·텍스처 내리기)는 화면 넘김 움직임이 끝난 뒤로 미룬다
      // (측정: 바다→섬 당기기 첫 프레임에서 정리하면 한 프레임 66~117ms). 그 사이 새 장면이 같은 그림을 쓰면 내리지 않는다.
      const dead = app
      app = null
      dead?.ticker?.stop()
      if (dead) (dead as unknown as { resizeTo: null }).resizeTo = null // 정리를 기다리는 사이 창 크기가 바뀌면 한 장 더 그린다: 그 귀를 뗀다
      const urls = held
      const teardown = () => {
        // 첫 인자를 true 로 주면 Pixi 가 전역 자원(모든 장면이 함께 쓰는 묶음 그리기 풀)까지 비워, 아직 살아 있는 다른 장면 층
        // (바다 뒤에 데워 둔 섬 — r5 §5)이 다음 그리기에서 던지고 멈춘다(측정: 섬 들어간 뒤 40프레임에서 멈춤 · 크기 바꾸면 잘린 그림).
        dead?.destroy({ removeView: true }, { children: true, texture: false, textureSource: false })
        // 텍스처 내리기 — 받아 둔 것 중 지금 살아 있는 장면이 쓰지 않는 것만(받지 않은 주소를 내리면 Assets 가 던진다)
        if (PIXI && urls.length) {
          const cached = urls.filter(u => (liveUrls.get(u) ?? 0) === 0 && PIXI!.Assets.cache.has(u))
          if (cached.length) void PIXI.Assets.unload(cached).catch(() => undefined)
        }
      }
      // r13: 늦춘 뒤에도 한가한 틈을 기다린다 — 차가운 길(×4)에서 0.9초 뒤 바로 정리하면 섬 장면 짓기·텍스처 올리기와 겹쳐
      //   WebGL 문맥 해제(loseContext)만 30~54ms 한 프레임을 냈다(r13 프로파일). 늦어도 TEARDOWN_IDLE_MAX_MS 안에는 정리한다.
      window.setTimeout(() => {
        const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
        if (w.requestIdleCallback) w.requestIdleCallback(teardown, { timeout: TEARDOWN_IDLE_MAX_MS }); else teardown()
      }, TEARDOWN_DELAY_MS)
      stats.running = false
      stats.textures = 0
    }
  }, [name, reduced])

  return <div ref={host} className={className} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...style }} data-pixi-host={name} />
}
