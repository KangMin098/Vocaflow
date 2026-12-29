// apps/web/src/components/kids/papercut/motion/room/room-round.ts
import { seeded } from '../core'

export const PLACES = ['in', 'on', 'under', 'behind'] as const
export type Place = typeof PLACES[number]
type Target = `box.${Place}`
export type RoomAsk = {
  say: string
  goal: Target
  contrast: Target | readonly Target[]
  tests: readonly [Place]
}
export const ROOM_ASKS: RoomAsk[] = PLACES.map(place => ({
  say: `Put the ball ${place} the box.`,
  goal: `box.${place}`,
  contrast: PLACES.filter(x => x !== place).map(x => `box.${x}` as const),
  tests: [place],
}))

export function roomChoices(ask: RoomAsk): Place[] {
  const others = typeof ask.contrast === 'string' ? [ask.contrast] : ask.contrast
  const targets = [ask.goal, ...others]
  if (!others.length || new Set(targets).size !== targets.length ||
    ask.goal !== `box.${ask.tests[0]}` || ask.tests.length !== 1 ||
    ask.say !== `Put the ball ${ask.tests[0]} the box.`) throw new Error('Invalid room contrast')
  return targets.map(target => {
    const place = PLACES.find(x => target === `box.${x}`)
    if (!place) throw new Error('Unknown room target')
    return place
  })
}

function shuffle<T>(items: readonly T[], random: () => number) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

type Answer = { ask: string; picked: Target; firstTry: boolean; heardFull: boolean; hinted: boolean; right: boolean }
export class RoomRound {
  private readonly questions: { ask: RoomAsk; options: Place[] }[]
  private index = 0
  private misses = 0
  readonly answers: Answer[] = []
  constructor(seed: number, asks: readonly RoomAsk[] = ROOM_ASKS) {
    const rnd = seeded(Math.imul(seed, 2654435761))
    for (let i = 0; i < 8; i++) rnd()
    asks.forEach(roomChoices)
    this.questions = asks.map(() => {
      const ask = asks[Math.floor(rnd() * asks.length)]
      return { ask, options: shuffle(roomChoices(ask), rnd) }
    })
  }
  get done() { return this.answers.length >= 12 || this.index === this.questions.length }
  prompt() { return this.done ? null : this.questions[this.index]?.ask.say ?? null }
  view() {
    const q = this.questions[this.index]
    if (this.done || !q) return null
    const options = this.misses >= 3 ? [q.ask.tests[0]] : [...q.options]
    const hint = this.misses >= 2 ? options.indexOf(q.ask.tests[0]) : null
    return { index: this.index, options, hint }
  }
  pick(slot: number, heardFull: boolean) {
    const q = this.questions[this.index]
    const place = this.view()?.options[slot]
    if (!q || !place) throw new RangeError('No such room choice')
    const answer: Answer = {
      ask: q.ask.say, picked: `box.${place}`, right: place === q.ask.tests[0],
      firstTry: !this.misses, heardFull, hinted: this.misses >= 2,
    }
    this.answers.push(answer)
    if (answer.right) {
      this.index++
      this.misses = 0
    } else {
      this.misses++
      q.options.push(q.options.shift()!)
    }
    return answer
  }
}
