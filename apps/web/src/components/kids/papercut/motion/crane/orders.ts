// apps/web/src/components/kids/papercut/motion/crane/orders.ts
export const cargoPairs = { size: ['big', 'small'], colour: ['red', 'blue'], count: ['one', 'two'] } as const
export type CargoKind = keyof typeof cargoPairs
export type Word = typeof cargoPairs[CargoKind][number]
export type Order = {
  say: Word
  clip: string
  goal: Word
  contrast: Word
  tests: [Word]
}
export type Attempt = {
  ask: Order
  picked: Word
  firstTry: boolean
  heardFull: boolean
  hinted: boolean
}

export function orders(random = Math.random, first?: CargoKind): Order[] {
  const deck = Object.values(cargoPairs)
  for (let i = deck.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1))
    const swap = deck[i]
    deck[i] = deck[j]
    deck[j] = swap
  }
  if (first) deck.unshift(...deck.splice(deck.indexOf(cargoPairs[first]), 1))
  return deck.map(pair => {
    const i = random() < .5 ? 0 : 1
    const goal = pair[i]
    return { say: goal, clip: 'word/' + goal, goal, contrast: pair[1 - i], tests: [goal] }
  })
}

// 목표와 무관하게 자리를 뽑고, 두 번 틀리기 전에는 그리는 쪽에 정답을 넘기지 않는다.
export function options(ask: Order, misses: number, random = Math.random) {
  const words = [ask.goal, ask.contrast].sort()
  if (random() < .5) words.reverse()
  return words.map(word => ({
    word, hint: misses >= 2 && word === ask.goal, enabled: misses < 3 || word === ask.goal,
  }))
}

export function attempt(ask: Order, picked: Word, misses: number, heardFull: boolean): Attempt | null {
  if (!heardFull || (picked !== ask.goal && (picked !== ask.contrast || misses >= 3))) return null
  return { ask, picked, firstTry: misses === 0, heardFull, hinted: misses >= 2 }
}

export function independentHit(a: Attempt) {
  return a.firstTry && a.heardFull && !a.hinted && a.picked === a.ask.goal
}

