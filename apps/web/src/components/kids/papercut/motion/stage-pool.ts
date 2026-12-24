// apps/web/src/components/kids/papercut/motion/stage-pool.ts
// 장면 층 미리 세우기(r13 — 느린 기기 차가운 길 33.8fps): 섬 장면 층의 무거운 준비(pixi.js 모듈 · WebGL 앱 초기화 · 기본 셰이더)를
// 홈 화면에서 한가할 때 미리 해 두고, 바다에서 섬을 세울 때(PixiStage)는 그 앱을 넘겨받아 장면 짓기·텍스처 올리기만 한다.
// - 이름마다 하나만 둔다. 넘겨받으면 풀에서 빠진다(한 번 쓰고 끝 — 다 쓴 앱은 PixiStage 가 늘 하던 대로 부순다).
// - 넘겨받지 않은 채 오래 두면(MAX_IDLE_MS) 부숴 WebGL 문맥을 돌려준다.
// - WebGL 이 없거나 초기화가 던지면 아무것도 두지 않는다(PixiStage 가 늘 하던 대로 새로 세우다 대체 화면으로 간다).
'use client'
import type { Application } from 'pixi.js'

/** PixiStage 와 같은 앱 옵션(크기 맞추기 대상만 넘겨받을 때 붙인다) */
export const STAGE_INIT = {
  preference: ['webgl'] as unknown as 'webgl',
  backgroundAlpha: 0,
  antialias: false,
  autoDensity: true,
  autoStart: false,
  eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
} as const

const MAX_IDLE_MS = 5 * 60_000

type Entry = { app: Application | null; ready: Promise<Application | null>; timer: number }
const pool = new Map<string, Entry>()

declare global { interface Window { __pcPool?: Record<string, { state: 'warming' | 'ready' | 'taken' | 'failed' | 'expired'; ms: number }> } }
function note(name: string, state: 'warming' | 'ready' | 'taken' | 'failed' | 'expired', ms = 0) {
  if (typeof window === 'undefined') return
  window.__pcPool = { ...(window.__pcPool ?? {}), [name]: { state, ms: Math.round(ms) } }
}

/** 한가할 때 장면 층 앱을 미리 세워 둔다(이미 있으면 그대로). 끝나면 앱(실패면 null). */
export function prewarmStage(name: string): Promise<Application | null> {
  const have = pool.get(name)
  if (have) return have.ready
  if (typeof window === 'undefined') return Promise.resolve(null)
  const t0 = performance.now()
  note(name, 'warming')
  const entry: Entry = { app: null, ready: Promise.resolve(null), timer: 0 }
  entry.ready = (async () => {
    try {
      const PIXI = await import('pixi.js')
      if (!PIXI.isWebGLSupported()) throw new Error('webgl-unsupported')
      const app = new PIXI.Application()
      await app.init({ ...STAGE_INIT, width: 8, height: 8, resolution: Math.min(window.devicePixelRatio || 1, 2) })
      // 빈 무대를 한 번 그려 기본 셰이더·묶음 그리기 버퍼를 GPU 에 올려 둔다
      app.render()
      if (pool.get(name) !== entry) { app.destroy(true, { children: true }); return null }
      entry.app = app
      entry.timer = window.setTimeout(() => {
        if (pool.get(name) !== entry || !entry.app) return
        pool.delete(name)
        entry.app.destroy(true, { children: true })
        entry.app = null
        note(name, 'expired')
      }, MAX_IDLE_MS)
      note(name, 'ready', performance.now() - t0)
      return app
    } catch {
      if (pool.get(name) === entry) pool.delete(name)
      note(name, 'failed', performance.now() - t0)
      return null
    }
  })()
  pool.set(name, entry)
  return entry.ready
}

/** 미리 세운 앱을 넘겨받는다 — 다 섰으면 앱, 세우는 중이면 끝날 때까지 기다려 받는다, 없으면 null */
export async function takeStage(name: string): Promise<Application | null> {
  const entry = pool.get(name)
  if (!entry) return null
  const app = entry.app ?? (await entry.ready)
  if (pool.get(name) !== entry || !app) return null
  pool.delete(name)
  window.clearTimeout(entry.timer)
  entry.app = null
  note(name, 'taken')
  return app
}

/** 홈 화면 등이 한가할 때 부른다 — 첫 움직임이 지난 뒤(delay) 한가한 틈에 세운다. 돌려준 함수로 취소. */
export function prewarmStageWhenIdle(name: string, delayMs = 1200): () => void {
  if (typeof window === 'undefined') return () => undefined
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
  let idle = 0
  const lead = window.setTimeout(() => {
    const go = () => { void prewarmStage(name) }
    idle = w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 2500 }) : window.setTimeout(go, 0)
  }, delayMs)
  return () => {
    window.clearTimeout(lead)
    if (idle) { if (w.cancelIdleCallback) w.cancelIdleCallback(idle); else window.clearTimeout(idle) }
  }
}
