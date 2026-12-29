// apps/web/src/components/kids/papercut/__tests__/course-press.test.ts
// @vitest-environment happy-dom
import { expect, it } from 'vitest'
import { watchCoursePress } from '../course-press'

it('clears only the active choice on release, cancellation, blur and unmount', () => {
  const root = document.createElement('div')
  root.innerHTML = '<div class="gb-root"><button class="gb-hit"></button></div><main aria-label="Crane orders"><button data-side="0"></button></main><button class="gb-hit"></button>'
  document.body.append(root)
  const [gate, crane, unrelated] = root.querySelectorAll('button')
  const dispose = watchCoursePress(root)
  const down = (button: HTMLButtonElement) => button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerId: 1, button: 0 }))
  try {
    down(unrelated)
    expect(unrelated.dataset.coursePressed).toBeUndefined()
    gate.disabled = true
    down(gate)
    expect(gate.dataset.coursePressed).toBeUndefined()
    gate.disabled = false
    down(gate)
    expect(gate.dataset.coursePressed).toBe('true')
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2 }))
    expect(gate.dataset.coursePressed).toBe('true')
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }))
    expect(gate.dataset.coursePressed).toBeUndefined()
    down(crane)
    expect(crane.dataset.coursePressed).toBe('true')
    window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 }))
    expect(crane.dataset.coursePressed).toBeUndefined()
    down(crane)
    window.dispatchEvent(new Event('blur'))
    expect(crane.dataset.coursePressed).toBeUndefined()
    down(gate)
    dispose()
    down(crane)
    expect(root.querySelector('[data-course-pressed]')).toBeNull()
  } finally {
    dispose()
    root.remove()
  }
})
