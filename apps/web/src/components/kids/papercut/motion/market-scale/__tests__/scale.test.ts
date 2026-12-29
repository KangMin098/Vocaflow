// apps/web/src/components/kids/papercut/motion/market-scale/__tests__/scale.test.ts
import { expect, it } from 'vitest'
import { MarketRound, initial, type Mode } from '../round'

const end = { more: 4, two: 2, eleven: 11, twelve: 12, thirteen: 13 } as const
function answer(r: MarketRound) { return r.layout().choices.indexOf(end[r.ask.tests[0]]) }

it('같은 과일 세 개에서 한 개를 더 담거나 덜어 낸다. want는 문맥으로만 쓴다', () => {
  const r = new MarketRound('fruit', 'stall')
  const goals = []
  for (let i = 0; i < 4; i++) {
    const { kind, choices, hint } = r.layout()
    expect(initial(kind)).toBe(3)
    expect(hint).toBeNull()
    expect(choices.sort()).toEqual([2, 4])
    const add = r.ask.say.startsWith('I want more ')
    expect(r.ask.tests).toEqual([add ? 'more' : 'two'])
    expect(r.ask.contrast).toBe('scale.' + kind + (add ? '-1' : '+1'))
    goals.push(r.pick(answer(r))?.picked)
    r.advance()
  }
  expect(goals.filter(g => g?.startsWith('scale.pear'))).toHaveLength(2)
  expect(r.done).toBe(true)
})
it('콩은 열 개에서 시작하며 마지막 줄을 빼고 그림이 같다', () => {
  const r = new MarketRound('beans', 'count')
  const seen = []
  for (let i = 0; i < 3; i++) {
    const { kind, choices } = r.layout()
    expect(initial(kind)).toBe(10)
    expect(choices.sort()).toEqual([11, 12, 13])
    const n = end[r.ask.tests[0]]
    expect(r.ask.contrast).toEqual([11, 12, 13].filter(k => k !== n).map(k => 'scale.bean=' + k))
    seen.push(r.ask.say)
    expect(r.pick(answer(r))?.picked).toBe('scale.bean=' + n)
    r.advance()
  }
  expect(seen.every(s => /^(Eleven|Twelve|Thirteen) beans, please\.$/.test(s))).toBe(true)
  expect(r.done).toBe(true)
})
it('잘못 놓기와 중복 입력은 무효다. 도움과 첫 선택을 구분하고 듣기로 세지 않는다', () => {
  const r = new MarketRound('fruit', 'try')
  const ask = r.ask
  for (let i = 0; i < 4; i++) {
    expect(r.ask).toBe(ask)
    expect(r.pick(-1)).toBeNull()
    expect(r.layout().hint).toBe(i < 2 ? null : answer(r))
    expect(r.layout().choices.length).toBe(i < 3 ? 2 : 1)
    expect(r.pick(i < 3 ? 1 - answer(r) : 0)).toMatchObject({ firstTry: !i, hinted: i >= 2, heardFull: false })
    expect(r.pick(0)).toBeNull()
    r.advance()
  }
  expect(r.ask).not.toBe(ask)
})
it('도움 뒤에도 한 판 열두 번에서 끝난다', () => {
  const r = new MarketRound('fruit', 'limit')
  for (let i = 0; i < 12; i++) {
    expect(r.pick(r.layout().choices.length === 1 ? 0 : 1 - answer(r))).toBeTruthy()
    r.advance()
  }
  expect(r.done).toBe(true)
  expect(r.pick(0)).toBeNull()
})
it('자리를 고정하거나 항상 가장 많은 쪽을 택해도 첫 선택은 우연 수준이다', () => {
  for (const mode of ['fruit', 'beans'] as Mode[]) {
    let left = 0, most = 0, total = 0
    for (let i = 0; i < 3000; i++) {
      const r = new MarketRound(mode, 'scale/' + i)
      while (!r.done) {
        const { choices } = r.layout()
        const index = answer(r)
        if (index === 0) left++
        if (choices[index] === Math.max(...choices)) most++
        if (++total > 12000 || !r.pick(index)) throw Error('Invalid answer')
        r.advance()
      }
    }
    console.log(mode, { left, most, total })
    const chance = mode === 'fruit' ? .5 : 1 / 3
    expect(Math.abs(left / total - chance)).toBeLessThan(.02)
    expect(Math.abs(most / total - chance)).toBeLessThan(.02)
  }
})
