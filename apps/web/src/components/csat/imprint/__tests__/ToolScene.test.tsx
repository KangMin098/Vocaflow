// @vitest-environment happy-dom
// 네 도구 장면 — 손을 움직이기 전에는 걸음 글자가 없고, 그림을 못 받으면 뿌리 아이콘이 자리를 지킨다. 받은 뒤에는 끝까지 가고 돌려 볼 수 있다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ToolStage } from '../ToolScene'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLElement, root: Root
let load = true
const q = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const run = async (n: number) => { for (let i = 0; i < n; i++) await act(async () => { vi.advanceTimersByTime(60) }) }
beforeEach(() => {
  load = true
  vi.useFakeTimers()
  vi.stubGlobal('Image', class { onload: (() => void) | null = null; set src(_: string) { if (load) setTimeout(() => this.onload?.(), 0) } })
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals() })

it('열리기 전에는 멈춰 있고, 열리면 끝까지 움직이며, 걸음을 누르면 그 걸음만 다시 보인다', async () => {
  act(() => root.render(<ToolStage root="R3" open={false} />)); await run(5)
  expect(q('tool-stage')!.dataset.frame).toBe('0')
  expect(q('tool-step-1')).toBeNull()
  act(() => root.render(<ToolStage root="R3" open />)); await run(60)
  expect(q('tool-stage')!.dataset.frame).toBe('47')
  act(() => q('tool-step-1')!.click())
  expect(q('tool-stage')!.dataset.frame).toBe('0')
  await run(40)
  expect(q('tool-stage')!.dataset.frame).toBe('16')
  expect(q('tool-step-1')!.getAttribute('aria-current')).toBe('step')
})
it('그림을 못 받아도 걸음 글자는 있고, 돌리기 막대는 내지 않는다', async () => {
  load = false
  act(() => root.render(<ToolStage root="R1" open />)); await run(5)
  expect(q('root-glyph-R1')).not.toBeNull()
  expect(q('tool-step-3')!.textContent).toContain('선지를 고른다')
  expect(q('tool-scrub')).toBeNull()
})
