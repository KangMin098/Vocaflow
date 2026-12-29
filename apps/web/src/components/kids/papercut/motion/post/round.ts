// apps/web/src/components/kids/papercut/motion/post/round.ts
import { choiceSeed, seededOrder } from '@/lib/play-content/choice-order'

const recipients = ['him', 'them'] as const
const verbs = ['give', 'show'] as const
type Recipient = typeof recipients[number]
type Verb = typeof verbs[number]
export type Item = 'letter' | 'box'
export type Target = `post.${Verb}.${Recipient}`
type Axis = 'recipient' | 'verb'
export type Ask = {
  say: string
  goal: Target
  contrast: Target
  tests: [Verb | Recipient]
  item: Item
}
export type Attempt = {
  ask: Ask; picked: Target; firstTry: boolean; heardFull: false; hinted: boolean
}
export type View = {
  item: Item; axis: Axis; choices: Target[]; hint: number | null
}
export const limit = 12
export function parse(target: Target): { verb: Verb; who: Recipient } {
  const [, verb, who, extra] = target.split('.')
  if (!target.startsWith('post.') || extra !== undefined ||
    (verb !== 'give' && verb !== 'show') || (who !== 'him' && who !== 'them')) throw Error('Invalid post target')
  return { verb, who }
}
function line(item: Item, axis: Axis, v: Verb, who: Recipient) {
  const action = v === 'give' ? 'Give' : 'Show'
  return axis === 'recipient' ? `${action} the ${item} to ${who}.` : `${action} ${who} the ${item}.`
}
export function dimension(ask: Ask): Axis {
  const a = parse(ask.goal), b = parse(ask.contrast)
  const axis = a.verb === b.verb ? 'recipient' : 'verb'
  if ((a.verb === b.verb) === (a.who === b.who) ||
    ask.tests.length !== 1 || ask.tests[0] !== (axis === 'verb' ? a.verb : a.who) ||
    ask.say !== line(ask.item, axis, a.verb, a.who)) throw Error('Only one post contrast is allowed')
  return axis
}

export function postAsk(item: Item, axis: Axis, v: Verb, who: Recipient): Ask {
  const other = axis === 'verb' ? (v === 'give' ? 'show' : 'give') : v
  const recipient = axis === 'recipient' ? (who === 'him' ? 'them' : 'him') : who
  return { item, say: line(item, axis, v, who), goal: `post.${v}.${who}`,
    contrast: `post.${other}.${recipient}`, tests: [axis === 'verb' ? v : who] }
}

// 섬 4의 5유닛 이후. 받는 친구 둘, 할 일 둘. 어느 쪽을 물을지와 보기 위치는 독립이다.
export function prompts(id: string): Ask[] {
  return (['letter', 'box', 'box', 'letter'] as const).map((item, i) => {
    const seed = choiceSeed(id, i)
    return postAsk(item, i % 2 ? 'verb' : 'recipient',
      seededOrder(verbs, seed + '/action')[0], seededOrder(recipients, seed + '/who')[0])
  })
}

export class PostRound {
  private index = 0
  private misses = 0
  private moves = 0
  private pending?: Attempt
  private readonly asks: Ask[]
  constructor(private readonly id: string) { this.asks = prompts(id) }
  get ask() { return this.asks[this.index] }
  get done() { return this.moves >= limit || (this.index === this.asks.length - 1 && this.pending?.picked === this.ask.goal) }
  view(): View {
    const { goal, contrast, item } = this.ask
    const axis = dimension(this.ask)
    const fixed = [goal, contrast].sort()
    const choices = this.misses >= 3 ? [goal] : seededOrder(fixed, choiceSeed(this.id + '/slot/' + this.index, this.misses))
    return { choices, item, axis, hint: this.misses >= 2 ? choices.indexOf(goal) : null }
  }
  pick(i: number): Attempt | null {
    if (this.done || this.pending) return null
    const picked = this.view().choices[i]
    if (!picked) return null
    this.moves++
    this.pending = { ask: this.ask, picked, firstTry: this.misses === 0, heardFull: false, hinted: this.misses >= 2 }
    return this.pending
  }
  advance() {
    if (!this.pending || this.done) return
    if (this.pending.picked === this.ask.goal) { this.index++; this.misses = 0 }
    else this.misses++
    this.pending = undefined
  }
}
