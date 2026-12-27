// apps/web/src/components/kids/papercut/motion/sentence-train/round.ts
import { seeded } from '../core'

export type Ask = {
  say: string
  clip: null
  goal: string
  contrast: string | readonly string[]
  tests: readonly string[]
}
export type Attempt = {
  ask: string
  picked: string
  firstTry: boolean
  heardFull: false
  hinted: boolean
  right: boolean
  practice: true
}

export function shuffle<T>(values: readonly T[], random: () => number) {
  const copy = [...values]
  for (let i = copy.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// A closed reading rehearsal. No clip or listening result can be injected.
export function checkAsk(input: Ask, expected: Ask) {
  const others = typeof input.contrast === 'string' ? [input.contrast] : input.contrast
  const allowed = typeof expected.contrast === 'string' ? [expected.contrast] : expected.contrast
  if (input.clip !== null || input.goal !== expected.goal || input.say !== expected.say ||
      !Array.isArray(input.tests) || input.tests.length !== expected.tests.length ||
      !expected.tests.every((word, i) => word === input.tests[i]) ||
      !Array.isArray(others) || !others.length || new Set([input.goal, ...others]).size !== others.length + 1 ||
      !Array.from(others).every(word => allowed.includes(word))) throw Error('Invalid practice contrast')
  return others
}

export class PracticeRound {
  private readonly random
  private readonly history: Attempt[] = []
  private readonly goal: string
  private choices: string[]
  private selected: string[] = []
  private assisted = false
  readonly prompt: string
  readonly count: number

  constructor(ask: Ask, pieces: readonly string[], seed: number) {
    this.goal = ask.goal
    this.prompt = ask.say
    this.count = this.goal.split('|').length
    this.random = seeded(Math.imul(seed, 2654435761))
    for (let i = 0; i < 8; i++) this.random()
    this.choices = shuffle(pieces, this.random)
  }

  get answers() { return this.history.slice() }
  view() {
    const last = this.history.at(-1)
    const complete = this.selected.length === this.count
    return {
      prompt: this.prompt, choices: this.choices.slice(), picked: this.selected.slice(),
      result: complete ? last : undefined,
      hint: this.assisted && !complete ? this.goal.split('|')[this.selected.length] : undefined,
      canHelp: !complete && this.history.length >= 2 && !this.selected.length,
    }
  }
  help() { if (this.view().canHelp) this.assisted = true }
  pick(piece: string) {
    if (this.assisted && piece !== this.goal.split('|')[this.selected.length]) return false
    if (!this.choices.includes(piece) || this.selected.includes(piece) || this.selected.length === this.count) return false
    this.selected.push(piece)
    if (this.selected.length === this.count) {
      const picked = this.selected.join('|')
      this.history.push(Object.freeze({
        ask: this.prompt, picked, firstTry: !this.history.length, heardFull: false,
        hinted: this.assisted, right: picked === this.goal, practice: true,
      }))
    }
    return true
  }
  retry() {
    if (!this.view().result || this.view().result?.right) return
    this.choices = shuffle(this.choices, this.random)
    this.selected = []
  }
}

const clues = { in: 'Inside.', on: 'At the top.', under: 'Below.' }
export type Relation = keyof typeof clues
const line = (key: string) => 'the ball|is ' + key + '|the box'
export function stationAsk(key: Relation): Ask {
  if (!Object.hasOwn(clues, key)) throw Error('Unknown relation')
  return {
    say: 'Where is the ball? ' + clues[key], clip: null, goal: line(key),
    contrast: Object.keys(clues).filter(k => k !== key).map(line), tests: [key],
  }
}

export function trainRound(input: Ask, seed: number) {
  const expected = stationAsk(input.tests[0] as Relation)
  const others = checkAsk(input, expected)
  // Always shuffle from the same lexical order, independent of the goal.
  const pieces = [...expected.goal.split('|'), ...others.map(s => s.split('|')[1])].sort()
  return new PracticeRound(expected, pieces, seed)
}
