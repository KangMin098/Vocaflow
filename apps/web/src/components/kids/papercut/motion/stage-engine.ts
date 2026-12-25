// apps/web/src/components/kids/papercut/motion/stage-engine.ts
// r14 그리기 층 하나 — 종이 화면 뿌리(PapercutRoot)가 Pixi 앱과 WebGL 맥락을 한 번만 만들고, 홈·바다·섬은 같은 캔버스에서 장면(Container)만 갈아 끼운다.
// - 화면을 옮겨도 맥락을 버리지 않는다(loseContext·app.destroy 없음). 캔버스 요소만 지금 장면의 자리(host)로 옮겨 붙인다 — 옮겨 붙여도 맥락은 그대로다.
// - 한 캔버스는 한 자리에만 그린다. 다른 장면이 캔버스를 가져가면, 아직 화면에 남은 앞 장면(당기는 동안 뒤에 보이는 바다)은
//   지금 그림을 2D 캔버스 한 장(still)으로 옮겨 제자리에 둔다(앞 장면은 이미 멈춰 있다).
// - 섬 그림은 바다에서 한가할 때 미리 받아(Assets.load) 프레임마다 한 장씩 GPU 에 올린다(preloadTextures).
// - 전환(바다→섬 당기기) 동안 이 층의 미룰 수 있는 일(장면 정리·미리 올리기·숨긴 장면 짓기)은 전환이 끝난 뒤로 미룬다(afterTransition).
// 확인한 문서(2026-12-25): https://pixijs.download/v8.24.0/docs/app.Application.html.md · rendering.TextureSystem(initSource)
import type { Application, Container } from 'pixi.js'
import { registerSnapshot } from '../game-art/hold'

export type Pixi = typeof import('pixi.js')
export type Engine = { PIXI: Pixi; app: Application }

/** 측정용 — 만든 WebGL 맥락 수 · 잃은 수 · 캔버스를 넘긴 횟수 · 미리 올린 그림 수(값만, 비밀 없음) */
export type EngineStats = { contexts: number; lost: number; claims: number; preloaded: number; deferred: number }
declare global { interface Window { __pcEngine?: EngineStats } }

const stats = (): EngineStats => {
  if (typeof window === 'undefined') return { contexts: 0, lost: 0, claims: 0, preloaded: 0, deferred: 0 }
  return (window.__pcEngine ??= { contexts: 0, lost: 0, claims: 0, preloaded: 0, deferred: 0 })
}

type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
/** 한가한 틈(없으면 바로 다음 작업) */
export function idle(cb: () => void, timeout: number): void {
  const w = window as IdleWindow
  if (w.requestIdleCallback) w.requestIdleCallback(cb, { timeout }); else window.setTimeout(cb, 0)
}

/* ── 전환 동안 미루기 ─────────────────────────────────────────────── */
let transitionUntil = 0
const waiting: (() => void)[] = []
let flushTimer: number | undefined
/** 지금부터 ms 동안은 전환 중 — 이 층의 미룰 수 있는 일은 그 뒤로(겹치는 전환은 늦은 끝으로) */
export function beginTransition(ms: number): void {
  if (typeof window === 'undefined') return
  transitionUntil = Math.max(transitionUntil, performance.now() + ms)
  window.clearTimeout(flushTimer)
  flushTimer = window.setTimeout(flush, Math.max(0, transitionUntil - performance.now()))
}
export function inTransition(): boolean {
  return typeof window !== 'undefined' && performance.now() < transitionUntil
}
function flush(): void {
  if (inTransition()) { flushTimer = window.setTimeout(flush, transitionUntil - performance.now()); return }
  // 한 번에 다 돌리지 않는다 — 한가한 틈마다 하나씩
  const next = waiting.shift()
  if (!next) return
  idle(() => { next(); if (waiting.length) flush() }, 800)
}
/** 전환 중이면 끝난 뒤(한가한 틈) 하나씩, 아니면 곧바로 */
export function afterTransition(fn: () => void): void {
  if (!inTransition()) { fn(); return }
  stats().deferred++
  waiting.push(fn)
}

/* ── 엔진(앱 · 맥락 하나) ─────────────────────────────────────────── */
let engine: Promise<Engine> | null = null
let live: Engine | null = null
let users = 0

/** 엔진을 쓴다(없으면 만든다). 반환한 함수로 놓는다 — 쓰는 곳이 없어도 맥락은 지우지 않는다(같은 페이지에서 다시 쓰면 그대로). */
export function acquireEngine(): Promise<Engine> {
  users++
  if (!engine) engine = create().catch(error => { engine = null; throw error })
  return engine
}
export function releaseEngine(): void {
  users = Math.max(0, users - 1)
  // 쓰는 장면이 없으면 그리기만 멈춘다(맥락·캔버스는 남긴다 — 화면을 옮겨도 맥락을 버리지 않는다)
  if (users === 0 && live) { live.app.ticker.stop(); running = false }
}

async function create(): Promise<Engine> {
  const PIXI = await import('pixi.js')
  if (!PIXI.isWebGLSupported()) throw new Error('webgl-unsupported')
  const app = new PIXI.Application()
  await app.init({
    preference: ['webgl'] as unknown as 'webgl',
    backgroundAlpha: 0,
    antialias: false, // 종이 그림은 가장자리 계단이 거의 안 보이고, 끄면 물 셰이더 단계가 가벼워진다
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    width: Math.max(1, window.innerWidth),
    height: Math.max(1, window.innerHeight),
    autoStart: false,
    // 장면 층은 누름을 받지 않는다(누름은 같은 자리 DOM 단추) — 문서 전체 pointermove 히트 테스트를 끈다(측정 ×4: 누를 때 17ms)
    eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
  })
  stats().contexts++
  app.canvas.setAttribute('aria-hidden', 'true')
  app.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none'
  app.canvas.addEventListener('webglcontextlost', () => { stats().lost++ })
  // 장면 붙잡기(game-art/hold.ts): 떠날 때 지금 그림을 한 번 그려 2D 캔버스로 옮긴다(WebGL 버퍼는 그린 직후에만 읽힌다)
  registerSnapshot(app.canvas, () => copyNow(app))
  app.ticker.add(ticker => frame(ticker.deltaMS))
  installRunWatch()
  live = { PIXI, app }
  return live
}

/** 엔진이 이미 있으면 그것(없으면 null) — 기다리지 않는다 */
export function engineNow(): Engine | null { return live }

function copyNow(app: Application): HTMLCanvasElement | null {
  try {
    app.render()
    const copy = document.createElement('canvas')
    copy.width = app.canvas.width; copy.height = app.canvas.height
    copy.getContext('2d')?.drawImage(app.canvas, 0, 0)
    return copy
  } catch { return null }
}

/* ── 장면 자리 ────────────────────────────────────────────────────── */
export type Slot = {
  name: string
  host: HTMLElement
  root: Container
  /** 장면이 준비됐다(짓기 끝) */
  built: boolean
  paused: boolean
  /** 한 프레임(dt 초) — 장면 시계는 자리가 갖는다 */
  frame: (dtMs: number) => void
  resize: (w: number, h: number) => void
  /** 앞 장면이 캔버스를 넘겨준 뒤 남긴 그림 */
  still: HTMLCanvasElement | null
}
let active: Slot | null = null
let running = false

/** 지금 캔버스를 가진 장면 */
export function activeSlot(): Slot | null { return active }

function sizeOf(el: HTMLElement) { return { w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) } }

/** 이 장면이 캔버스를 가진다 — 앞 장면이 아직 화면에 있으면 그 그림을 still 로 남긴다. 한 장 그린다. */
export function claim(slot: Slot): void {
  const e = live
  if (!e || !slot.built) return
  const { app } = e
  if (active === slot) {
    claimToken++ // 기다리던 넘겨주기가 있으면 그친다(지금 장면이 다시 가져감)
    if (app.canvas.parentNode !== slot.host) slot.host.appendChild(app.canvas)
    return
  }
  const prev = active
  // r15: 앞 장면이 보이는 채 넘겨주면 그 그림을 GPU 쪽에서 떠 둔다(createImageBitmap → bitmaprenderer — WebGL→2D drawImage 동기 읽기 없음).
  //      뜬 그림이 준비될 때까지 캔버스는 앞 자리에 그대로 둔다(멈춘 캔버스는 마지막 그림을 계속 보인다) — 빈 프레임 없음.
  if (prev && prev.host.isConnected && app.canvas.parentNode === prev.host && typeof createImageBitmap === 'function') {
    const token = ++claimToken
    try {
      app.render()
      const pending = createImageBitmap(app.canvas)
      void pending.then(bmp => {
        if (token !== claimToken || active !== prev) { bmp.close(); return }
        const copy = document.createElement('canvas')
        copy.width = bmp.width; copy.height = bmp.height
        const ctx = copy.getContext('bitmaprenderer')
        if (ctx) ctx.transferFromImageBitmap(bmp); else { copy.getContext('2d')?.drawImage(bmp, 0, 0); bmp.close() }
        placeStill(prev, copy, app)
        finishClaim(slot, prev)
      }, () => { if (token === claimToken && active === prev) finishClaim(slot, prev) })
      return
    } catch { /* 아래 동기 길 */ }
  }
  if (prev && prev.host.isConnected && app.canvas.parentNode === prev.host) {
    const copy = copyNow(app)
    if (copy) placeStill(prev, copy, app)
  }
  finishClaim(slot, prev)
}

/** 뜬 그림을 앞 장면 자리에 남긴다 */
function placeStill(prev: Slot, copy: HTMLCanvasElement, app: Application): void {
  copy.setAttribute('aria-hidden', 'true')
  copy.dataset.pixiStill = prev.name
  copy.style.cssText = app.canvas.style.cssText
  prev.host.appendChild(copy)
  prev.still?.remove()
  prev.still = copy
}

/** 넘겨받기 차례(나중 claim 이 앞 것을 이긴다) */
let claimToken = 0

function finishClaim(slot: Slot, prev: Slot | null): void {
  const e = live
  if (!e || !slot.built) return
  const { app } = e
  if (prev) app.stage.removeChild(prev.root)
  stats().claims++
  active = slot
  app.stage.addChild(slot.root)
  const { w, h } = sizeOf(slot.host)
  // renderer.screen 은 CSS px(resolution 을 다시 나누지 않는다 — DPR 2 에서 장면마다 백버퍼를 다시 만들던 것)
  if (app.renderer.screen.width !== w || app.renderer.screen.height !== h) {
    app.renderer.resize(w, h)
    slot.resize(w, h)
  }
  slot.host.appendChild(app.canvas)
  slot.still?.remove()
  slot.still = null
  app.canvas.dataset.pixiScene = slot.name
  watchHost(slot.host)
  try { app.render() } catch { /* 다음 그리기에서 */ }
  apply()
}

/** 장면을 떼어 낸다(그 장면이 사라짐) — 캔버스를 가졌으면 그리기를 멈추고 캔버스를 뗀다. 맥락은 그대로. */
export function drop(slot: Slot): void {
  if (active === slot) claimToken++
  slot.still?.remove()
  slot.still = null
  const e = live
  if (!e) return
  if (active === slot) {
    e.app.stage.removeChild(slot.root)
    if (e.app.canvas.parentNode === slot.host) e.app.canvas.remove()
    active = null
    apply()
  }
}

/** 지금 장면을 멈춘 채 한 장 다시 그린다(이미 캔버스를 가진 장면만) */
export function redraw(slot: Slot): void {
  if (!live) return
  if (active !== slot) { claim(slot); return }
  try { live.app.render() } catch { /* 다음 그리기에서 */ }
}

/** 화면에 내지 않고 한 장 그려 텍스처·셰이더를 GPU 에 올려 둔다(숨겨 세운 장면) */
export function warmOffscreen(slot: Slot): void {
  const e = live
  if (!e || !slot.built) return
  try {
    const rt = e.PIXI.RenderTexture.create({ width: 64, height: 64 })
    e.app.renderer.render({ container: slot.root, target: rt })
    rt.destroy(true)
  } catch { /* 처음 보일 때 올린다 */ }
}

/* ── 그리기 돌기: 가려짐 · 화면 밖 · 오래 누름 없음 · 멈춤 ─────────── */
const IDLE_30FPS_MS = 10_000
const IDLE_STOP_MS = 120_000
let visible = true
let onScreen = true
let lastInput = 0
let fpsCap = 60
let io: IntersectionObserver | null = null
let watched: HTMLElement | null = null

function installRunWatch(): void {
  visible = !document.hidden
  lastInput = performance.now()
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; apply() })
  const onInput = () => { lastInput = performance.now(); apply() }
  window.addEventListener('pointerdown', onInput, { passive: true })
  window.addEventListener('keydown', onInput)
  window.setInterval(apply, 2000)
  io = new IntersectionObserver(entries => { onScreen = entries.some(x => x.isIntersecting); apply() })
}
function watchHost(el: HTMLElement): void {
  if (!io || watched === el) return
  if (watched) io.unobserve(watched)
  watched = el
  onScreen = true
  io.observe(el)
}

/** 지금 장면이 돌아야 하는지 다시 본다 */
export function apply(): void {
  const e = live
  if (!e) return
  const idleMs = performance.now() - lastInput
  const run = !!active && active.built && !active.paused && users > 0 && visible && onScreen && idleMs < IDLE_STOP_MS
  const cap = idleMs > IDLE_30FPS_MS ? 30 : 60
  if (cap !== fpsCap) { fpsCap = cap; e.app.ticker.maxFPS = cap === 60 ? 0 : cap }
  if (run && !running) { e.app.start(); running = true }
  if (!run && running) { e.app.stop(); running = false }
}
export function capNow(): number { return fpsCap }

function frame(dtMs: number): void {
  active?.frame(dtMs)
}

/* ── 그림 미리 올리기(프레임마다 한 장) ───────────────────────────── */
const uploaded = new Set<string>()
/** 미리 올리기로 받은 그림 — 떠난 장면의 늦춘 정리가 내리지 않는다(곧 올 섬이 쓴다) */
const pinned = new Set<string>()
/** 정리가 내려도 되는 그림인가(미리 받아 둔 것은 아니다) */
export function isPinned(url: string): boolean { return pinned.has(url) }
/** 그림을 받아 두고(Assets 캐시) 프레임마다 한 장씩 GPU 에 올린다. 전환 중이면 끝난 뒤에. 재실행 안전(올린 것은 건너뜀). */
export function preloadTextures(urls: readonly string[]): void {
  for (const u of urls) if (u) pinned.add(u)
  const want = [...new Set(urls.filter(Boolean))].filter(u => !uploaded.has(u))
  if (!want.length) return
  void acquireEngine().then(async ({ PIXI, app }) => {
    try {
      await PIXI.Assets.load(want)
      for (const u of want) {
        // 프레임을 받은 그 순간에도 전환이 아니어야 올린다(판정과 프레임 사이에 전환이 시작될 수 있다)
        for (;;) { await new Promise<void>(r => afterTransition(() => requestAnimationFrame(() => r()))); if (!inTransition()) break }
        if (uploaded.has(u) || !PIXI.Assets.cache.has(u)) continue
        const src = PIXI.Assets.get(u)?.source
        const texSys = (app.renderer as unknown as { texture?: { initSource?: (s: unknown) => void } }).texture
        if (!src || (src as { destroyed?: boolean }).destroyed || !texSys?.initSource) continue
        texSys.initSource(src)
        uploaded.add(u)
        stats().preloaded++
      }
    } catch { /* 장면을 지을 때 받는다 */ } finally { releaseEngine() }
  }, () => undefined)
}
/** 장면이 내린 그림은 다시 올려야 한다 */
export function forgetUploaded(urls: readonly string[]): void { for (const u of urls) uploaded.delete(u) }
