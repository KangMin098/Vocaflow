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
  skill: Skill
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

export type Skill = 'order' | 'position' | 'sequence' | 'colour'

export class PracticeRound {
  private readonly random
  private readonly history: Attempt[] = []
  private readonly goal: string
  private choices: string[]
  private selected: string[] = []
  private assisted = false
  readonly prompt: string
  readonly count: number

  constructor(ask: Ask, pieces: readonly string[], seed: number, readonly skill: Skill) {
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
      skill: this.skill, prompt: this.prompt, choices: this.choices.slice(), picked: this.selected.slice(),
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
        skill: this.skill, ask: this.prompt, picked, firstTry: !this.history.length, heardFull: false,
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

export const relations = ['in', 'on'] as const
export type Relation = typeof relations[number]
export const sentence = (key: Relation) => 'The ball is ' + key + ' the box.'
// Vary both boundaries without changing the taught sentence or splitting words.
const cuts = [[1,3],[1,4],[2,4],[2,5],[3,4],[3,5]] as const
function cars(key: Relation, split: number) {
  const [a,b] = cuts[split]
  const words = sentence(key).slice(0,-1).toLowerCase().split(' ')
  return [words.slice(0,a), words.slice(a,b), words.slice(b)].map(part => part.join(' '))
}
export function stationAsk(key: Relation, skill: 'position' | 'order', split = 2): Ask {
  if (!relations.includes(key) || !Number.isInteger(split) || !cuts[split]) throw Error('Unknown cargo')
  const other = key === 'in' ? 'on' : 'in'
  if (skill === 'position') return { say: sentence(key), goal: key, contrast: other, clip: null, tests: [key] }
  if (skill !== 'order') throw Error('Unknown station task')
  // A scene ID is never printed as a model sentence. It identifies the order ticket in the trace.
  return { say: 'ball-' + key + '-box', goal: cars(key,split).join('|'), contrast: cars(other,split).join('|'),
    tests: [key], clip: null }
}
export function trainRound(input: Ask, seed: number) {
  const key = input.tests[0] as Relation
  const split = cuts.findIndex((_, i) => cars(key,i).join('|') === input.goal)
  const skill = split < 0 ? 'position' : 'order'
  const expected = stationAsk(key,skill,Math.max(split,0))
  const [other] = checkAsk(input,expected)
  const pieces = [...new Set((input.goal + '|' + other).split('|'))].sort()
  return new PracticeRound(expected,pieces,seed,skill)
}
export function drawTrain(skill: 'position' | 'order', random: () => number) {
  const key = relations[Math.floor(random()*relations.length)]
  const ask = stationAsk(key,skill,Math.floor(random()*cuts.length))
  return trainRound(ask,Math.floor(random()*0x100000000))
}
export function assembled(parts: readonly string[]) {
  return relations.find(key => parts.join(' ') === sentence(key).slice(0,-1).toLowerCase())
}
