// apps/web/src/components/kids/papercut/motion/rail/round.ts
export const verbs = ['push', 'stop', 'turn'] as const
export type Verb = typeof verbs[number]
export type RailAttempt = {
  ask: { say: Verb; goal: Verb; contrast: Verb[]; tests: [Verb] }
  picked: Verb; firstTry: boolean; hinted: boolean; heardFull: false
}
export const limit = 12
export const slots = [318, 768, 1218]
export function order(random: () => number): Verb[] {
  const choices = [...verbs]
  for (let i = choices.length - 1; i > 0; i--) {
    const other = Math.floor(random() * (i + 1))
    const saved = choices[i]
    choices[i] = choices[other]
    choices[other] = saved
  }
  return choices
}

// §9 녹음 전용 파일이 없는 동안 글자 견본의 조작만 관찰한다.
export class RailRound {
  choices: Verb[]
  target: Verb
  moves = 0
  misses = 0
  private pending?: RailAttempt
  constructor(private readonly random = Math.random) {
    this.choices = order(random)
    this.target = verbs[Math.floor(random() * verbs.length)]
  }
  get done() { return this.moves >= limit }
  enabled(verb: Verb) {
    return !this.pending && !this.done && this.choices.includes(verb) && (this.misses < 3 || this.target === verb)
  }
  choose(picked: Verb): RailAttempt | null {
    if (!this.enabled(picked)) return null
    const goal = this.target
    this.moves++
    this.pending = {
      ask: { say: goal, goal, contrast: verbs.filter(v => v !== goal), tests: [goal] },
      picked, firstTry: !this.misses, hinted: this.misses >= 2, heardFull: false,
    }
    return this.pending
  }
  advance() {
    if (!this.pending || this.done) return
    if (this.pending.picked === this.target) {
      this.misses = 0
      this.target = verbs[Math.floor(this.random() * verbs.length)]
    } else this.misses++
    this.pending = undefined
    this.choices = order(this.random)
  }
}

export type Point = { x: number; y: number }
export function travel(verb: Verb, start: Point, end: Point): number {
  const dx = end.x - start.x, dy = end.y - start.y
  if (verb === 'push') return Math.min(1, Math.max(0, dx / 145))
  if (verb === 'stop') return Math.min(1, Math.max(0, dy / 50))
  // 축에서 시작하면 원호의 방향을 알 수 없어 가로 끌기도 허용한다.
  if (Math.hypot(start.x, start.y) < 32) return Math.min(1, Math.abs(dx) / 100)
  if (Math.hypot(end.x, end.y) < 24) return 0
  const angle = Math.atan2(start.x * end.y - start.y * end.x, start.x * end.x + start.y * end.y)
  return Math.max(-1, Math.min(1, angle / (Math.PI / 2)))
}
