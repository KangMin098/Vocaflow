// apps/web/src/components/kids/papercut/motion/chain-reaction/chain.ts
import { seeded } from '../core'
import { PracticeRound, checkAsk, shuffle, type Ask } from '../sentence-train/round'
import { clamp } from '../sentence-train/motion'

export const colours = ['red', 'green', 'blue'] as const
type Colour = typeof colours[number]
const order = ['First', 'Next', 'Last']
const paths = colours.flatMap(a => colours.filter(b => b !== a).map(b =>
  [a, b, colours.find(c => c !== a && c !== b)!].join('|')))

export function chainAsk(goal: string, seed: number): Ask {
  const single = colours.some(c => c === goal)
  if (!single && !paths.includes(goal)) throw Error('Unknown marble order')
  const words = goal.split('|')
  const random = seeded(Math.imul(seed, 2246822519))
  // Reading order is independent of both the event order and the physical rack.
  const say = single ? goal + '!' : shuffle(words.map((c,i) => order[i] + ', ' + c + '.'), random).join(' ')
  return { say, goal, tests: single ? [goal] : ['first','next','last'], clip: null,
    contrast: (single ? colours : paths).filter(path => path !== goal) }
}
export function chainRound(input: Ask, seed: number) {
  const expected = chainAsk(input.goal, seed)
  const others = checkAsk(input, expected)
  if (others.length !== expected.contrast.length) throw Error('Incomplete marble set')
  return new PracticeRound(expected, colours, seed)
}
export function marbleColour(word: string) {
  return ({red: 0xe34535, green: 0x268259, blue: 0x3269bc})[word as Colour]
}

// Ball drops onto the incline, drives the escapement, then rolls into the next stop.
export function marble(index: number, age: number, reduced: boolean) {
  const t = reduced ? 1 : clamp(age / 0.94)
  const drop = clamp(t / 0.23)
  const run = clamp((t - 0.23) / 0.77)
  const end = 1002 - 106 * index
  const x = 214 + (end - 214) * run ** 1.48
  const hit = Math.sin(Math.PI * clamp((x - 467) / 130))
  const drive = clamp((x - 467) / 130)
  return { x, y: 184 + drop ** 2 * 78 + (x - 214) * 0.18 - 7 * Math.sin(Math.PI * clamp((t - 0.23) / 0.13)),
    spin: (x - 214) / 48, hit, drive }
}
