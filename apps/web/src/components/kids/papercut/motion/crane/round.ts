// apps/web/src/components/kids/papercut/motion/crane/round.ts
import { attempt, options, orders, type Attempt, type CargoKind, type Order, type Word } from './orders'

export type Destination = number | 'escort'
export const MAX_MOVES = 12
const ORDERS_PER_CART = 3

export class Round {
  private deck: Order[]
  private misses = 0
  private moves = 0
  private heard = 0
  cargo: Word[] = []
  choices: ReturnType<typeof options>

  constructor(private readonly random = Math.random, first?: CargoKind) {
    this.deck = this.draw(undefined, first)
    this.choices = options(this.ask, 0, random)
  }
  private draw(last?: Word, first?: CargoKind) {
    const deck = orders(this.random, first)
    if (last && [deck[0].say, deck[0].contrast].includes(last)) deck.reverse()
    // 같은 짐을 따라 고를 수 없게 새로 뽑는다. 직전 짐과는 다른 대조를 쓴다.
    const previous = deck[ORDERS_PER_CART - 1].goal
    const escort = orders(this.random).find(q => q.goal !== previous && q.contrast !== previous)!
    return [...deck, escort]
  }
  get escort() { return this.cargo.length === ORDERS_PER_CART && this.deck.length > 0 }
  get readyToSail() { return this.deck.length === 0 || this.done }
  get ask() { return this.deck[0] }
  get replay() { return this.heard === 1 && !this.done }
  get done() {
    // 남은 조작으로 수레 한 대를 채울 수 있을 때만 새 주문을 받는다.
    return this.moves >= MAX_MOVES || (this.deck.length === 0 && MAX_MOVES - this.moves < ORDERS_PER_CART)
  }

  heardEnd() { this.heard++ }

  choose(slot: number): { result: Attempt; bay: Destination | null; confirm: boolean } | null {
    const option = this.choices[slot]
    if (this.done || !this.ask || !option?.enabled) return null
    const result = attempt(this.ask, option.word, this.misses, this.heard > 0)
    if (!result) return null
    const confirm = this.heard < 2
    this.heard = 0
    this.moves++
    if (result.picked !== result.ask.goal) {
      this.misses++
      this.choices = options(this.ask, this.misses, this.random)
      return { result, bay: null, confirm: false }
    }
    const bay = this.escort ? 'escort' : this.cargo.push(result.picked) - 1
    this.deck.shift()
    this.misses = 0
    this.choices = this.ask ? options(this.ask, 0, this.random) : []
    return { result, bay, confirm }
  }

  nextCart() {
    if (this.done || this.deck.length) return false
    const last = this.cargo[this.cargo.length - 1]
    this.cargo = []
    this.deck = this.draw(last)
    this.choices = options(this.ask, 0, this.random)
    return true
  }
}

