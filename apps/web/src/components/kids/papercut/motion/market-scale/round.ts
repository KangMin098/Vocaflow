// apps/web/src/components/kids/papercut/motion/market-scale/round.ts
import { choiceSeed, seededOrder } from '@/lib/play-content/choice-order'

export type Mode = 'fruit' | 'beans'
export type Produce = 'pear' | 'strawberry' | 'bean'
const words = { 2: 'two', 4: 'more', 11: 'eleven', 12: 'twelve', 13: 'thirteen' } as const
export type Count = keyof typeof words
export const plural = { pear: 'pears', strawberry: 'strawberries', bean: 'beans' }
export const amounts = (kind: Produce): Count[] => kind === 'bean' ? [11, 12, 13] : [2, 4]
export const initial = (kind: Produce) => kind === 'bean' ? 10 : 3
export const label = (n: Count) => n === 4 ? 'four' : words[n]
export type Layout = { kind: Produce; choices: Count[]; hint: number | null }
type Ask = { say: string; goal: string; contrast: string | string[]; tests: [typeof words[Count]] }
export type Attempt = { ask: Ask; picked: string; firstTry: boolean; hinted: boolean; heardFull: false }
export const target = (kind: Produce, n: Count) => kind === 'bean' ? 'scale.bean=' + n :
  'scale.' + kind + (n > initial(kind) ? '+1' : '-1')

function order(kind: Produce, n: Count) {
  const choices = amounts(kind)
  if (!choices.includes(n)) throw Error('Invalid market order')
  const word = words[n]
  const contrast = choices.filter(v => v !== n).map(v => target(kind, v))
  const ask: Ask = {
    say: kind === 'bean' ? word[0].toUpperCase() + word.slice(1) + ' beans, please.' :
      'I want ' + word + ' ' + plural[kind] + '.',
    goal: target(kind, n), contrast: contrast.length === 1 ? contrast[0] : contrast, tests: [word],
  }
  return { kind, n, ask }
}

export class MarketRound {
  private readonly orders: ReturnType<typeof order>[]
  private index = 0
  private moves = 0
  private misses = 0
  private pending?: Attempt

  constructor(readonly mode: Mode, private readonly id: string) {
    // 상품 차례와 수량을 따로 뽑는다. 앞서 성공한 수량도 다시 나올 수 있다.
    const kinds: Produce[] = mode === 'beans' ? ['bean', 'bean', 'bean'] : ['pear', 'strawberry', 'pear', 'strawberry']
    this.orders = seededOrder(kinds, id + '/produce').map((kind, i) =>
      order(kind, seededOrder(amounts(kind), choiceSeed(id + '/amount', i))[0]))
  }
  get ask() { return this.orders[this.index].ask }
  get done() {
    return this.moves >= 12 || (this.index === this.orders.length - 1 && this.pending?.picked === this.ask.goal)
  }
  //  같은 물건, 같은 시작 수량. 도움 전에는 저울과 바구니에 목표 수를 보내지 않는다.
  layout(): Layout {
    const { kind, n } = this.orders[this.index]
    const choices = this.misses >= 3 ? [n] :
      seededOrder(amounts(kind), choiceSeed(this.id + '/tray/' + this.index, this.misses))
    return { kind, choices, hint: this.misses >= 2 ? choices.indexOf(n) : null }
  }
  pick(slot: number) {
    if (this.done || this.pending || !Number.isInteger(slot)) return null
    const { kind, choices } = this.layout()
    const n = choices[slot]
    if (!n) return null
    this.moves++
    this.pending = { ask: this.ask, picked: target(kind, n), firstTry: this.misses === 0,
      heardFull: false, hinted: this.misses >= 2 }
    return this.pending
  }
  advance() {
    if (!this.pending || this.done) return
    if (this.pending.picked === this.ask.goal) { this.index++; this.misses = 0 }
    else this.misses++
    this.pending = undefined
  }
}
