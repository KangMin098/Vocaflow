// apps/web/src/lib/explainer-video/timeline.ts
// 설명 영상 재생기의 순수 계산 — 장면 찾기 · 자막 채우기 · 키 해석 · 준비 여부. DB·시계·DOM 을 읽지 않는다.

import type { ExplainerInput, ExplainerSlots, Storyboard, StoryboardScene } from './types'

export const MIN_SECONDS = 40
export const MAX_SECONDS = 60

export function totalSeconds(sb: Storyboard): number {
  return sb.scenes.reduce((n, s) => n + s.seconds, 0)
}

/** 장면 시작 시각(초) */
export function sceneStart(sb: Storyboard, index: number): number {
  let t = 0
  for (let i = 0; i < index && i < sb.scenes.length; i++) t += sb.scenes[i]!.seconds
  return t
}

/** 시각 t 의 장면과 장면 안 진행도 p(0~1). 끝(t ≥ 전체)은 마지막 장면 p=1. */
export function sceneAt(sb: Storyboard, t: number): { index: number; p: number } {
  const n = sb.scenes.length
  if (n === 0) return { index: 0, p: 1 }
  let start = 0
  const time = Math.max(0, t)
  for (let i = 0; i < n; i++) {
    const d = sb.scenes[i]!.seconds
    if (time < start + d) return { index: i, p: d > 0 ? (time - start) / d : 1 }
    start += d
  }
  return { index: n - 1, p: 1 }
}

const SLOT = /\{([a-zA-Z][a-zA-Z0-9]*)\}/g

export function slotNames(template: string): string[] {
  return [...template.matchAll(SLOT)].map((m) => m[1]!)
}

/** 자막 채우기 — 슬롯이 하나라도 비면 fallback(없으면 null: 그 장면 자막을 내지 않는다) */
export function fillCaption(scene: StoryboardScene, slots: ExplainerSlots): string | null {
  const names = slotNames(scene.caption)
  if (names.some((k) => typeof slots[k] !== 'number' || !Number.isFinite(slots[k]!))) return scene.fallback ?? null
  return scene.caption.replace(SLOT, (_, k: string) => slots[k]!.toLocaleString('ko-KR'))
}

/** 편을 그릴 수 있는가 — `requires` 를 채우지 못하면 자리 자체를 두지 않는다 */
export function isReady(sb: Storyboard, input: ExplainerInput): boolean {
  for (const r of sb.requires ?? []) {
    if (r === 'excerpt' && !input.excerpt) return false
    if (r === 'rungs' && input.rungs.length === 0) return false
  }
  return true
}

export type KeyAction = 'toggle' | 'prev' | 'next' | 'start' | 'end'

/** 재생기 키 — Space·K 재생/일시정지 · ←/→ 장면 · Home/End */
export function keyAction(key: string): KeyAction | null {
  switch (key) {
    case ' ':
    case 'Spacebar':
    case 'k':
    case 'K':
      return 'toggle'
    case 'ArrowLeft':
      return 'prev'
    case 'ArrowRight':
      return 'next'
    case 'Home':
      return 'start'
    case 'End':
      return 'end'
    default:
      return null
  }
}

export function mmss(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
