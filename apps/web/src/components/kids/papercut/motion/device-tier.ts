// apps/web/src/components/kids/papercut/motion/device-tier.ts
// 기기 움직임 단계(r13 — 느린 기기 차가운 길): 첫 장면이 서는 동안의 프레임으로 기기 빠르기를 재서 단계를 고른다.
// - 'normal': 바다 → 섬을 카메라가 당겨 들어간다(0.64초).
// - 'low'   : 당겨 들어가기 대신 짧은 겹쳐 나타남(0.26초) — 당기는 동안 섬 판을 세우는 일이 메인 스레드를 채워 느린 기기에서 끊겼다
//             (CPU×4 차가운 길: 홈에서 장면 층을 미리 세운 뒤에도 평균 46.8fps · 하위 5% 20).
// 재는 법: 페이지에서 처음 선 종이 화면의 첫 SAMPLE_MS 동안 rAF 사이 간격(그 화면을 세우고 그림을 푸는 일이 그대로 담긴다).
//   평균 fps 가 LOW_FPS 미만이거나 LONG_MS 를 넘는 프레임이 LONG_COUNT 개 이상이면 'low'. 페이지마다 한 번 재고, 결과는 <html data-motion-tier>.
// 시험·측정용 고정: ?play_motion_tier=low|normal (이 페이지만).
'use client'
import { experimentalOverridesAllowed } from '@/lib/play-device/experimental-overrides'

export type MotionTier = 'normal' | 'low'

export const SAMPLE_MS = 1500
export const LOW_FPS = 40
export const LONG_MS = 50
export const LONG_COUNT = 4

/** 바다 → 섬 넘어가는 시간 */
export const DIVE_NORMAL_MS = 640
export const DIVE_LOW_MS = 260

declare global { interface Window { __pcTier?: { tier: MotionTier; fps: number; long: number; frames: number; forced: boolean } } }

/** 프레임 간격들로 단계를 고른다(순수 함수 — 시험한다) */
export function tierOf(dts: readonly number[], spanMs = SAMPLE_MS): { tier: MotionTier; fps: number; long: number } {
  const fps = spanMs > 0 ? (dts.length * 1000) / spanMs : 60
  const long = dts.filter(d => d > LONG_MS).length
  return { tier: fps < LOW_FPS || long >= LONG_COUNT ? 'low' : 'normal', fps: Math.round(fps * 10) / 10, long }
}

let started = false

/** 지금 단계(아직 재는 중이거나 재지 않았으면 'normal') */
export function motionTier(): MotionTier {
  if (typeof document === 'undefined') return 'normal'
  return document.documentElement.dataset.motionTier === 'low' ? 'low' : 'normal'
}

/** 바다 → 섬 넘어가는 시간(단계에 따라) */
export function diveMs(): number {
  return motionTier() === 'low' ? DIVE_LOW_MS : DIVE_NORMAL_MS
}

/** 첫 장면이 설 때 한 번 부른다 — 그 뒤 SAMPLE_MS 동안 프레임을 재서 단계를 정한다 */
export function sampleMotionTier(): void {
  if (started || typeof window === 'undefined') return
  started = true
  const root = document.documentElement
  let forced: string | null = null
  // 운영에서는 주소로 단계를 고정하지 않는다(R64 검수 10) — 늘 잰다.
  if (experimentalOverridesAllowed()) { try { forced = new URLSearchParams(window.location.search).get('play_motion_tier') } catch { /* 주소 없음 */ } }
  if (forced === 'low' || forced === 'normal') {
    root.dataset.motionTier = forced
    window.__pcTier = { tier: forced, fps: 0, long: 0, frames: 0, forced: true }
    return
  }
  const dts: number[] = []
  let t0 = 0
  let last = 0
  const loop = (t: number) => {
    if (!t0) t0 = t
    else dts.push(t - last)
    last = t
    if (t - t0 < SAMPLE_MS) { requestAnimationFrame(loop); return }
    const r = tierOf(dts, t - t0)
    root.dataset.motionTier = r.tier
    window.__pcTier = { ...r, frames: dts.length, forced: false }
  }
  requestAnimationFrame(loop)
}
