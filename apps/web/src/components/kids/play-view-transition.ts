// apps/web/src/components/kids/play-view-transition.ts
import { flushSync } from 'react-dom'

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown }

/** OS 설정이나 앱의 「움직임 줄이기」(data-reduced-motion=on)가 켜져 있는가 */
function reducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
      || document.documentElement.getAttribute('data-reduced-motion') === 'on'
  } catch { return false }
}

/**
 * 같은 화면 안에서 내용이 바뀔 때(성장 탭·지도의 섬 → 길) View Transitions 로 이어 붙인다.
 * 지원하지 않는 브라우저·움직임 줄이기·서버에서는 그 자리에서 바로 바꾼다 — 결과 상태는 같다.
 */
export function playTransition(update: () => void): void {
  const doc = typeof document === 'undefined' ? null : document as ViewTransitionDocument
  if (!doc || typeof doc.startViewTransition !== 'function' || reducedMotion()) { update(); return }
  try {
    doc.startViewTransition(() => { flushSync(update) })
  } catch {
    update()
  }
}
