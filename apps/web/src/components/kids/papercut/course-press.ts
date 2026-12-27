// apps/web/src/components/kids/papercut/course-press.ts
// Touch browsers can defer :active until release. Keep the game's native pointer capture.
export function watchCoursePress(root: HTMLElement) {
  let held: HTMLButtonElement | undefined
  let pointer: number | undefined
  const clear = () => {
    if (held) delete held.dataset.coursePressed
    held = undefined
    pointer = undefined
  }
  const down = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return
    const button = event.target.closest<HTMLButtonElement>('.gb-root button.gb-hit, main[aria-label="Crane orders"] button[data-side]')
    if (!button || button.disabled || !root.contains(button)) return
    clear()
    held = button
    pointer = event.pointerId
    button.dataset.coursePressed = 'true'
  }
  const release = (event: PointerEvent) => { if (pointer === event.pointerId) clear() }
  root.addEventListener('pointerdown', down, true)
  window.addEventListener('pointerup', release, true)
  window.addEventListener('pointercancel', release, true)
  window.addEventListener('blur', clear)
  return () => {
    clear()
    root.removeEventListener('pointerdown', down, true)
    window.removeEventListener('pointerup', release, true)
    window.removeEventListener('pointercancel', release, true)
    window.removeEventListener('blur', clear)
  }
}
