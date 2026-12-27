// apps/web/src/components/kids/papercut/motion/castle-room/__tests__/castle.test.ts
import { expect, it } from 'vitest'
import { CastleRound, limit, questions, validate } from '../round'
import { hit, origin, stage, target, tray } from '../layout'

it('원래 네 문장을 보존하고 거울 옆, 뒤, 상자 사이와 선반을 다룬다', () => {
  const collect = (mode: 'toys' | 'furniture') => [...new Set(Array.from({ length: 64 }, (_, i) => questions(mode, String(i))).flat().map(q => q.goal))].sort()
  expect(collect('toys')).toEqual(['box.behind', 'box.in', 'box.on', 'box.under'])
  const more = questions('furniture', 'a')
  expect(more).toHaveLength(5)
  expect(collect('furniture')).toEqual(['boxes.behind', 'boxes.between', 'mirror.behind', 'mirror.beside', 'shelf.on', 'shelf.under'])
  expect(more.some(q => q.goal.startsWith('shelf.'))).toBe(true)
})
it('문장과 가구를 고정하고 위치 하나만 바꾼다', () => {
  const ask = questions('toys', 'a')[0]
  for (const contrast of [[], [ask.goal], ['shelf.on'], ['box.between'], ['box.under', 'box.under']] as const) {
    expect(() => validate({ ...ask, contrast })).toThrow()
  }
  expect(() => validate({ ...ask, say: 'Put the lamp on the shelf.' })).toThrow()
})
it('모든 가구의 직접 놓기와 아래 보기 누르기가 같은 답이며 내려놓기 취소는 무효다', () => {
  for (const mode of ['toys', 'furniture'] as const) {
    const r = new CastleRound(mode, 'room')
    for (let n = 0; n < (mode === 'toys' ? 4 : 5); n++) {
      const v = r.layout()
      expect(hit(v, origin)).toBe(-1)
      v.choices.forEach((p, i) => {
        const pos = target(v.furniture, p)
        expect(hit(v, { x: stage.x + pos.x, y: stage.y + pos.y })).toBe(i)
        expect(hit(v, tray(v.choices.length, i))).toBe(i)
        expect(hit(v, { x: stage.x - pos.x, y: stage.y + pos.y })).toBe(i)
      })
      expect(r.pick(-1)).toBeNull()
      expect(r.pick(v.choices.indexOf(r.ask.tests[0]))).toMatchObject({ heardFull: false, firstTry: true, hinted: false })
      expect(r.pick(0)).toBeNull()
      r.advance()
    }
    expect(r.done).toBe(true)
  }
})
it('같은 문장을 다시 풀고 두 번 뒤 도움, 세 번 뒤 한 보기, 열두 번에 종료', () => {
  const r = new CastleRound('furniture', 'retry')
  for (let i = 0; i < limit; i++) {
    const n = i % 4, v = r.layout(), ask = r.ask
    expect(v.hint === null).toBe(n < 2)
    expect(v.choices.length).toBe(n === 3 ? 1 : 2)
    expect(r.pick(n === 3 ? 0 : v.choices.findIndex(p => p !== ask.tests[0]))?.firstTry).toBe(n === 0)
    r.advance()
    if (n < 3) expect(r.ask).toBe(ask)
  }
  expect(r.done).toBe(true)
  expect(r.pick(0)).toBeNull()
})
it('고정 위치만 고르는 첫 선택은 각각 네 보기와 두 보기의 우연 수준이다', () => {
  for (const mode of ['toys', 'furniture'] as const) {
    let left = 0, total = 0
    for (let seed = 0; seed < 3000; seed++) {
      const r = new CastleRound(mode, 'game/' + seed)
      while (!r.done) {
        const at = r.layout().choices.indexOf(r.ask.tests[0])
        if (!at) left++
        total++
        r.pick(at)
        r.advance()
      }
    }
    console.info(mode, left, total)
    expect(Math.abs(left / total - (mode === 'toys' ? .25 : .5))).toBeLessThan(.02)
  }
})
