// apps/web/src/components/kids/papercut/motion/castle/gate-logic.ts
// 「성문 다리」 놀이 규칙 — 그리는 도구를 모른다. 네 번 듣고 네 번 고른다. 첫 시도만 근거로 남긴다(N5).
// 설계: docs/vocaflow-2.0/PLAY_MOTION_FACTORY_DESIGN.md §7.1 · 규칙 N1(대조) N4(다 듣고 나서) N5(첫 시도)
import { seeded } from '../core'

export const KINDS = ['height', 'colour', 'size', 'action'] as const
export type AskKind = (typeof KINDS)[number]
export type Say = 'up' | 'down' | 'red' | 'blue' | 'big' | 'small' | 'run' | 'sit'
export const PAIRS: Record<AskKind, readonly [Say, Say]> = { height: ['up', 'down'], colour: ['red', 'blue'], size: ['big', 'small'], action: ['run', 'sit'] }

/** 녹음에서 말이 끝나는 때(ms) — 2026-12-25 에 -38dB 기준으로 잰 값. 뒤의 빈 소리(0.8초쯤)를 기다리지 않게. */
export const SPEECH_END_MS: Record<Say, number> = { up: 480, down: 680, red: 560, blue: 550, big: 600, small: 850, run: 690, sit: 680 }

export type Slot = 0 | 1
/** 장면에 넘기는 것 — 어느 쪽이 맞는지는 들어 있지 않다 */
export type AskView = { index: number; kind: AskKind; options: readonly [Say, Say]; /** 세 번 다르게 고른 뒤: 이것만 남는다(아무도 갇히지 않게) */ only?: Slot }
type Ask = Omit<AskView, 'only'> & { goal: Slot }
export type Answer = { ask: Say; kind: AskKind; picked: Say; right: boolean; firstTry: boolean; heardFull: boolean; hinted: boolean }

function shuffled<T>(xs: readonly T[], rnd: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

export class GateRound {
  private readonly asks: Ask[]
  private at = 0
  private tries = 0
  readonly answers: Answer[] = []
  constructor(seed: number, first?: AskKind) {
    const rnd = seeded(seed * 2654435761)
    for (let i = 0; i < 8; i++) rnd()
    const kinds = shuffled(KINDS, rnd)
    if (first) kinds.unshift(...kinds.splice(kinds.indexOf(first), 1))
    this.asks = kinds.map((kind, index) => {
      const pair = PAIRS[kind]
      const options = (rnd() < 0.5 ? [pair[0], pair[1]] : [pair[1], pair[0]]) as [Say, Say]
      return { index, kind, options, goal: rnd() < 0.5 ? 0 : 1 }
    })
  }
  get done(): boolean { return this.at >= this.asks.length }
  get total(): number { return this.asks.length }
  /** 지금 자리(맞는 쪽은 빼고) */
  view(): AskView | null { const a = this.asks[this.at]; return a ? { index: a.index, kind: a.kind, options: a.options, ...(this.tries >= 3 ? { only: a.goal } : {}) } : null }
  /** 소리로만 알려 준다 */
  say(): Say | null { const a = this.asks[this.at]; return a ? a.options[a.goal] : null }
  /** 두 번 다르게 고른 뒤에만 도움(맞는 쪽이 살짝 빛남) */
  hint(): Slot | null { const a = this.asks[this.at]; return a && this.tries >= 2 ? a.goal : null }
  pick(slot: Slot, heardFull: boolean): Answer {
    const a = this.asks[this.at]
    if (!a) throw new Error('round is over')
    const right = slot === a.goal
    const answer: Answer = { ask: a.options[a.goal], kind: a.kind, picked: a.options[slot], right, firstTry: this.tries === 0, heardFull, hinted: this.tries >= 2 }
    this.answers.push(answer)
    if (right) { this.at++; this.tries = 0 }
    else { this.tries++; a.options = [a.options[1], a.options[0]]; a.goal = (1 - a.goal) as Slot } // 자리를 바꿔 다시 — 같은 자리만 누르는 아이가 갇히지 않고, 소거로 풀리지도 않게
    return answer
  }
  /** 들은 차례대로(맞힌 뒤 결과 연출에서 다시 들려준다) */
  heard(): Say[] { return this.asks.map(a => a.options[a.goal]) }
  /** 말만으로 네 번 모두 첫 시도에 맞혔나 */
  allFirstTry(): boolean { return this.done && this.answers.filter(x => x.firstTry && x.right).length === this.asks.length }
}
