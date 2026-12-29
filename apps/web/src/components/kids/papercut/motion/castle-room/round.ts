// apps/web/src/components/kids/papercut/motion/castle-room/round.ts
import { choiceSeed, seededOrder } from '@/lib/play-content/choice-order'
import { PLACES, ROOM_ASKS, roomChoices, type Place } from '../room/room-round'

export const arrangements = {
  box: { item: 'ball', places: PLACES },
  shelf: { item: 'lamp', places: ['on', 'under'] },
  mirror: { item: 'bowl', places: ['behind', 'beside'] },
  boxes: { item: 'ball', places: ['behind', 'between'] },
} as const
export type Furniture = keyof typeof arrangements
export type Relation = Place | 'between' | 'beside'
export type Mode = 'toys' | 'furniture'
type Target = `${Furniture}.${Relation}`
export type Ask = { say: string; goal: Target; contrast: Target | readonly Target[]; tests: readonly [Relation] }
export type BoxLesson = readonly ['in', 'on'] | readonly ['in', 'on', 'under']
export type Attempt = { ask: Ask; picked: Target; firstTry: boolean; hinted: boolean; heardFull: boolean }
export type Layout = { furniture: Furniture; choices: Relation[]; hint: number | null }
export const limit = 12

function make(f: Furniture, place: Relation): Ask {
  const { item, places } = arrangements[f]
  const other = places.filter(p => p !== place).map(p => `${f}.${p}` as const)
  return { say: `Put the ${item} ${place} the ${f}.`, goal: `${f}.${place}`,
    contrast: other.length === 1 ? other[0] : other, tests: [place] }
}

// 원래 방의 네 문장을 보존한다. 다른 가구를 대조로 섞거나 문장의 물건을 바꿀 수 없다.
export function validate(ask: Ask) {
  const f = ask.goal.split('.')[0] as Furniture
  const contrasts = typeof ask.contrast === 'string' ? [ask.contrast] : ask.contrast
  const targets = [ask.goal, ...contrasts]
  if (!Object.hasOwn(arrangements, f) || !contrasts.length || new Set(targets).size !== targets.length ||
    ask.tests.length !== 1 || ask.goal !== `${f}.${ask.tests[0]}` || (ask.say !== make(f, ask.tests[0]).say &&
      !(f === 'box' && ask.say === 'The ball is ' + ask.tests[0] + ' the box.'))) {
    throw Error('Invalid castle room prompt')
  }
  const choices = targets.map(target => {
    const place = arrangements[f].places.find(p => target === `${f}.${p}`)
    if (!place) throw Error('Invalid castle room contrast')
    return place
  })
  return { furniture: f, choices }
}

export function questions(mode: Mode, id: string): Ask[] {
  if (mode === 'toys') {
    for (const ask of ROOM_ASKS) roomChoices(ask)
    return PLACES.map((_, i) => seededOrder(ROOM_ASKS, choiceSeed(id + '/place', i))[0])
  }
  const furniture: Furniture[] = ['shelf', 'mirror', 'mirror', 'boxes', 'boxes']
  return seededOrder(furniture, id + '/furniture').map((f, i) =>
    make(f, seededOrder<Relation>(arrangements[f].places, choiceSeed(id + '/place', i))[0]))
}

export class CastleRound {
  private readonly asks: Ask[]
  private index = 0
  private misses = 0
  private moves = 0
  private pending?: Attempt
  constructor(readonly mode: Mode, private readonly id: string, private readonly lesson?: BoxLesson) {
    this.asks = lesson ? lesson.map((_, i) => {
      const place = seededOrder(lesson, choiceSeed(id + '/place', i))[0]
      return { say: 'The ball is ' + place + ' the box.', goal: `box.${place}` as const,
        contrast: lesson.filter(p => p !== place).map(p => `box.${p}` as const), tests: [place] as const }
    }) : questions(mode, id)
  }
  get ask() { return this.asks[this.index] }
  get done() {
    return this.moves >= limit || (this.index === this.asks.length - 1 && this.pending?.picked === this.ask.goal)
  }
  layout(): Layout {
    const { furniture, choices } = validate(this.ask)
    const goal = this.ask.tests[0]
    const positions = this.misses >= 3 ? [goal] : seededOrder(choices.sort(), choiceSeed(this.id + '/slot/' + this.index, this.misses))
    return { furniture, choices: positions, hint: this.misses >= 2 ? positions.indexOf(goal) : null }
  }
  pick(slot: number, heardFull = false) {
    if ((this.lesson && !heardFull) || this.done || this.pending) return null
    const { furniture, choices } = this.layout()
    const place = choices[slot]
    if (!place) return null
    this.moves++
    this.pending = { ask: this.ask, picked: `${furniture}.${place}`, firstTry: !this.misses,
      hinted: this.misses >= 2, heardFull: !!this.lesson && heardFull }
    return this.pending
  }
  advance() {
    if (!this.pending || this.done) return
    if (this.pending.picked === this.ask.goal) { this.index++; this.misses = 0 }
    else this.misses++
    this.pending = undefined
  }
}
