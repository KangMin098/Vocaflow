// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { placeHoldStill } from '../hold-still'

const ctx = (canvas: () => HTMLCanvasElement) => ({ PIXI: { Rectangle: class { constructor(public x: number, public y: number, public width: number, public height: number) {} } }, app: { renderer: { resolution: 2, extract: { canvas: vi.fn(canvas) } } }, root: {}, host: document.createElement('div'), size: () => ({ w: 800, h: 500 }) }) as never as Parameters<typeof placeHoldStill>[0]
describe('기다리는 장면의 첫 그림', () => {
  it('화면 크기로 한 장 깔고, 걷으면 없어진다', () => { const c = ctx(() => document.createElement('canvas')) as ReturnType<typeof ctx> & { host: HTMLElement }, off = placeHoldStill(c); expect(c.host.querySelectorAll('[data-hold-still]').length).toBe(1); expect((c.app.renderer.extract.canvas as never as ReturnType<typeof vi.fn>).mock.calls[0][0].frame).toMatchObject({ width: 800, height: 500 }); off(); expect(c.host.children.length).toBe(0) })
  it('못 뜨면 아무것도 깔지 않고 던지지도 않는다', () => { const c = ctx(() => { throw new Error('no gl') }) as ReturnType<typeof ctx> & { host: HTMLElement }; const off = placeHoldStill(c); expect(c.host.children.length).toBe(0); expect(() => off()).not.toThrow() })
})
