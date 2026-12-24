// apps/web/src/components/kids/papercut/motion/__tests__/stage-pool.test.ts
// @vitest-environment happy-dom
// 장면 층 미리 세우기 — 한 번 세워 한 번만 넘겨주고, WebGL 이 없으면 아무것도 두지 않는다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const made: { inited: number; rendered: number; destroyed: number }[] = []
let webgl = true
vi.mock('pixi.js', () => ({
  isWebGLSupported: () => webgl,
  Application: class {
    s = { inited: 0, rendered: 0, destroyed: 0 }
    constructor() { made.push(this.s) }
    async init() { this.s.inited++ }
    render() { this.s.rendered++ }
    destroy() { this.s.destroyed++ }
  },
}))

beforeEach(() => { made.length = 0; webgl = true; vi.resetModules() })
afterEach(() => { vi.useRealTimers() })

describe('stage-pool', () => {
  it('미리 세운 앱을 한 번만 넘겨준다(초기화·첫 그리기는 미리 끝남)', async () => {
    const { prewarmStage, takeStage } = await import('../stage-pool')
    const a = await prewarmStage('island1')
    expect(a).not.toBeNull()
    expect(made).toHaveLength(1)
    expect(made[0]).toMatchObject({ inited: 1, rendered: 1, destroyed: 0 })
    // 다시 불러도 새로 세우지 않는다
    await prewarmStage('island1')
    expect(made).toHaveLength(1)
    expect(await takeStage('island1')).toBe(a)
    expect(await takeStage('island1')).toBeNull()
  })

  it('세우는 중에 넘겨받으면 끝날 때까지 기다려 받는다', async () => {
    const { prewarmStage, takeStage } = await import('../stage-pool')
    const p = prewarmStage('island1')
    const app = await takeStage('island1')
    expect(app).toBe(await p)
  })

  it('WebGL 이 없으면 두지 않는다(새로 세우는 길로)', async () => {
    webgl = false
    const { prewarmStage, takeStage } = await import('../stage-pool')
    expect(await prewarmStage('island1')).toBeNull()
    expect(await takeStage('island1')).toBeNull()
    expect(window.__pcPool?.island1?.state).toBe('failed')
  })

  it('세우지 않은 이름은 null', async () => {
    const { takeStage } = await import('../stage-pool')
    expect(await takeStage('sea')).toBeNull()
  })

  it('오래 넘겨받지 않으면 부숴 WebGL 문맥을 돌려준다', async () => {
    vi.useFakeTimers()
    const { prewarmStage, takeStage } = await import('../stage-pool')
    await prewarmStage('island1')
    vi.advanceTimersByTime(5 * 60_000 + 1)
    expect(made[0].destroyed).toBe(1)
    expect(await takeStage('island1')).toBeNull()
  })
})
