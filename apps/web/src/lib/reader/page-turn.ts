// apps/web/src/lib/reader/page-turn.ts
export type PageTurnDirection = 'previous' | 'next'
export const PAPER_TURN_MS = 680
export const PAPER_RIFFLE_MS = 190

/** Bound total travel time while preserving a visible sequence for long jumps. */
export function pageTurnTiming(distance: number, reduced: boolean) {
  const leaves = reduced ? 1 : Math.min(6, Math.max(1, Math.abs(Math.trunc(distance))))
  return { leaves, duration: reduced ? 160 : leaves === 1 ? PAPER_TURN_MS : PAPER_RIFFLE_MS }
}

export function reducedPageMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reducedMotion === 'on'
}

let paperAudio: HTMLAudioElement | undefined
export function playPaperSound(muted: boolean) {
  if (muted || reducedPageMotion() || window.speechSynthesis?.speaking ||
    [...document.querySelectorAll<HTMLMediaElement>('audio,video')].some(media => !media.paused && !media.muted)) return
  paperAudio ??= new Audio('/sounds/paper-turn.wav')
  // A pending or playing turn is never cut off and restarted by another click.
  if (!paperAudio.paused) return
  paperAudio.volume = 0.22
  void paperAudio.play().catch(() => { /* Autoplay denial stays silent; no delayed retry. */ })
}
