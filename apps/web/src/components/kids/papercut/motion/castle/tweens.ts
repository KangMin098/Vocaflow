// apps/web/src/components/kids/papercut/motion/castle/tweens.ts
// 밖에서 넘긴 시계로만 도는 작은 움직임 묶음(core.ts 와 같은 원칙) — 검사가 한 칸씩 넘기고, 화면이 멈추면 같이 멈춘다.
export type Ease = (t: number) => number
export const EASE = {
  linear: (t: number) => t,
  inOut: (t: number) => t * t * (3 - 2 * t),
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t * t,
  back: (t: number) => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2 },
  bounce: (t: number) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) { t -= 1.5 / d; return n * t * t + 0.75 } if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + 0.9375 } t -= 2.625 / d; return n * t * t + 0.984375 },
} satisfies Record<string, Ease>

type Item = { t: number; dur: number; ease: Ease; on: (k: number) => void; done: () => void }

export class Tweens {
  private items: Item[] = []
  /** 움직임 줄이기: 옮김은 곧바로 끝 자리로(기다림은 그대로) */
  constructor(readonly reduced = false) {}
  /** dur 초 동안 0→1. 끝나면 풀린다. */
  run(dur: number, on: (k: number) => void, ease: Ease = EASE.inOut, delay = 0): Promise<void> {
    return new Promise(done => { this.items.push({ t: -delay, dur: this.reduced ? 0.001 : Math.max(dur, 0.001), ease, on, done }) })
  }
  wait(sec: number): Promise<void> {
    return new Promise(done => { this.items.push({ t: 0, dur: Math.max(sec, 0.001), ease: EASE.linear, on: () => undefined, done }) })
  }
  advance(dt: number): void {
    const now = this.items
    this.items = []
    const keep: Item[] = []
    for (const item of now) {
      item.t += dt
      if (item.t < 0) { keep.push(item); continue }
      const k = Math.min(1, item.t / item.dur)
      item.on(k >= 1 ? item.ease(1) : item.ease(k))
      if (k >= 1) item.done(); else keep.push(item)
    }
    this.items = [...keep, ...this.items]
  }
  /** 남은 움직임을 모두 끝 자리로 */
  finish(): void {
    for (let guard = 0; this.items.length && guard < 20; guard++) this.advance(1e6)
  }
  clear(): void { this.items = [] }
  get size(): number { return this.items.length }
}
