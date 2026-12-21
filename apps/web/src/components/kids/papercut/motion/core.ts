// apps/web/src/components/kids/papercut/motion/core.ts
// 모션 기반(정본 PLAY_GAME_MOTION_DESIGN §2.2·§8.2) — 그리는 도구(Pixi·DOM)와 상관없는 순수 계산.
// 시계는 언제나 밖에서 넘긴다(검사가 한 칸씩 넘긴다). Date.now()·performance.now() 를 여기서 부르지 않는다.

/* ── 스프링: 값마다 강성·감쇠. 시간 고정 이징을 쓰지 않는다. ── */
export type SpringConfig = { stiffness: number; damping: number; mass?: number }
/** play-motion.css 의 스프링 감각과 맞춘 값 */
export const SPRINGS = {
  press: { stiffness: 700, damping: 30 },
  pop: { stiffness: 420, damping: 14 },
  sway: { stiffness: 120, damping: 8 },
  follow: { stiffness: 170, damping: 26 },
  camera: { stiffness: 90, damping: 20 },
} satisfies Record<string, SpringConfig>

export class Spring {
  value: number
  velocity = 0
  target: number
  constructor(value: number, public config: SpringConfig = SPRINGS.follow) { this.value = value; this.target = value }
  set(target: number): this { this.target = target; return this }
  /** 값을 바로 옮긴다(움직임 줄이기) */
  snap(value = this.target): this { this.value = value; this.target = value; this.velocity = 0; return this }
  /** dt 초만큼 진행. 큰 dt 는 작은 칸으로 나눠 안정하게. */
  step(dt: number): number {
    const { stiffness, damping, mass = 1 } = this.config
    let left = Math.min(Math.max(dt, 0), 0.1)
    while (left > 0) {
      const h = Math.min(left, 1 / 240)
      const force = -stiffness * (this.value - this.target) - damping * this.velocity
      this.velocity += (force / mass) * h
      this.value += this.velocity * h
      left -= h
    }
    return this.value
  }
  get resting(): boolean { return Math.abs(this.value - this.target) < 1e-3 && Math.abs(this.velocity) < 1e-3 }
  /** 순간 충격(누름의 찌그러짐 뒤 튐) */
  kick(velocity: number): this { this.velocity += velocity; return this }
}

/* ── 길 따라가기: 재어 둔 길(점 목록, % 좌표) 위의 거리 t(0~1) → 점과 방향 ── */
export type Pt = { x: number; y: number }
export class PathFollower {
  readonly lengths: number[]
  readonly total: number
  constructor(readonly points: Pt[]) {
    if (points.length < 2) throw new Error('path needs two points')
    let acc = 0
    this.lengths = [0]
    for (let i = 1; i < points.length; i++) { acc += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y); this.lengths.push(acc) }
    this.total = acc
  }
  /** 0~1 → 점, 방향(라디안) */
  at(t: number): Pt & { angle: number } {
    const d = Math.min(Math.max(t, 0), 1) * this.total
    let i = 1
    while (i < this.lengths.length - 1 && this.lengths[i] < d) i++
    const a = this.points[i - 1], b = this.points[i]
    const seg = this.lengths[i] - this.lengths[i - 1] || 1
    const u = (d - this.lengths[i - 1]) / seg
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, angle: Math.atan2(b.y - a.y, b.x - a.x) }
  }
  /** 점에서 길까지의 가장 가까운 거리와 그 자리의 t */
  nearest(p: Pt): { distance: number; t: number } {
    let best = { distance: Infinity, t: 0 }
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1], b = this.points[i]
      const dx = b.x - a.x, dy = b.y - a.y
      const len2 = dx * dx + dy * dy || 1
      const u = Math.min(Math.max(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0), 1)
      const distance = Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y)
      if (distance < best.distance) best = { distance, t: (this.lengths[i - 1] + Math.sqrt(len2) * u) / this.total }
    }
    return best
  }
  /** t0~t1 사이를 n 등분한 점(자리 놓기) */
  evenly(t0: number, t1: number, n: number): Pt[] {
    return Array.from({ length: n }, (_, i) => { const p = this.at(t0 + ((t1 - t0) * (i + 0.5)) / n); return { x: p.x, y: p.y } })
  }
}

/* ── 연출 시간표(JSON) + 재생기: 시계는 밖에서 ── */
export type Cue = { at: number; id: string; dur?: number; sound?: string; data?: Record<string, unknown> }
export type Timeline = { id: string; length: number; skippable: boolean; cues: Cue[] }
export type TimelineEvent = { type: 'cue'; cue: Cue } | { type: 'end'; skipped: boolean }

export class TimelinePlayer {
  private t = 0
  private fired = 0
  private done = false
  constructor(readonly timeline: Timeline, private emit: (event: TimelineEvent) => void) {
    const sorted = [...timeline.cues].sort((a, b) => a.at - b.at)
    this.timeline = { ...timeline, cues: sorted }
  }
  get time(): number { return this.t }
  get finished(): boolean { return this.done }
  /** dt 초만큼 시계를 넘긴다 */
  advance(dt: number): void {
    if (this.done) return
    this.t += Math.max(dt, 0)
    const cues = this.timeline.cues
    while (this.fired < cues.length && cues[this.fired].at <= this.t) this.emit({ type: 'cue', cue: cues[this.fired++] })
    if (this.t >= this.timeline.length) { this.done = true; this.emit({ type: 'end', skipped: false }) }
  }
  /** 누르면 끝 — 남은 큐 중 「끝 상태」(id 가 'final:' 로 시작)만 바로 내고 끝낸다 */
  skip(): void {
    if (this.done || !this.timeline.skippable) return
    for (const cue of this.timeline.cues.slice(this.fired)) if (cue.id.startsWith('final:')) this.emit({ type: 'cue', cue })
    this.fired = this.timeline.cues.length
    this.done = true
    this.emit({ type: 'end', skipped: true })
  }
}

/* ── 프레임 지킴이: 떨어지면 입자 → 그물 → 시차 순으로 끈다 ── */
export type Feature = 'particles' | 'mesh' | 'parallax'
export const SHED_ORDER: Feature[] = ['particles', 'mesh', 'parallax']
export class FrameGovernor {
  private window: number[] = []
  private recent: number[] = []
  private lowFor = 0
  readonly off = new Set<Feature>()
  // 기본값: 측정 기준(평균 55 · 최저 45)보다 먼저 움직이도록 지난 1초가 50 밑에 0.6초 머물면 하나를 끈다 — 짧게 튀는 저하도 잡는다.
  constructor(private readonly opts: { minFps: number; holdSeconds: number; sample: number } = { minFps: 50, holdSeconds: 0.6, sample: 60 }) {}
  /** 한 프레임의 길이(초)를 넣는다. 지난 1초 평균이 기준 밑으로 holdSeconds 넘게 머물면 다음 기능을 끄고 돌려준다. */
  frame(dt: number): Feature | null {
    if (dt <= 0) return null
    this.window.push(dt)
    if (this.window.length > this.opts.sample) this.window.shift()
    this.recent.push(dt)
    let span = this.recent.reduce((a, b) => a + b, 0)
    while (span > 1 && this.recent.length > 1) span -= this.recent.shift()!
    const fps = this.recent.length / span
    this.lowFor = span >= 0.5 && fps < this.opts.minFps ? this.lowFor + dt : 0
    if (this.lowFor >= this.opts.holdSeconds) {
      this.lowFor = 0
      this.recent = []
      const next = SHED_ORDER.find(f => !this.off.has(f))
      if (next) { this.off.add(next); return next }
    }
    return null
  }
  get averageFps(): number { return this.window.length ? this.window.length / this.window.reduce((a, b) => a + b, 0) : 0 }
}

/* ── 들을 때는 조용히: 영어 소리가 나는 동안 배경 움직임 크기와 효과음 크기 ── */
export const LISTENING = { motionScale: 0.5, sfxVolume: 0.4 } as const
export function ambientScale(listening: boolean, reduced: boolean): number {
  if (reduced) return 0
  return listening ? LISTENING.motionScale : 1
}

/* ── 보상 장면 길이 상한 ── */
export const REWARD_LIMIT_S = 2.5
export const ISLAND_OPEN_LIMIT_S = 6
export const SKIP_WITHIN_S = 0.15 // 3차 §5: 건너뛰기 ≤150ms

/* ── 작은 결정적 잡음(시드) — 늘 움직임의 위상이 물건마다 다르게 ── */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000 }
}
