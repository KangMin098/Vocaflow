// apps/web/src/components/kids/papercut/motion/day/__tests__/choice-memory.test.ts
import { expect, it } from 'vitest'
import { CastleRound } from '../../castle-room/round'
import { MarketRound } from '../../market-scale/round'

// 영어를 보지 않고 같은 가구·상품에서 이미 맞힌 위치·수량을 피한다.
// 틀리면 같은 물음을 다시 푼다. 도움받은 답은 다음 물음의 기억에만 포함한다.
it.each([['toys', .25], ['furniture', .5], ['fruit', .5], ['beans', 1 / 3]] as const)(
  '%s: 이전 정답을 소거해도 첫 선택은 우연 수준이다', (mode, chance) => {
    let total = 0, right = 0
    for (let seed = 0; seed < 3000; seed++) {
      const id = 'audit-' + seed
      const game = mode === 'fruit' || mode === 'beans' ? new MarketRound(mode, id) : new CastleRound(mode, id)
      const history = new Map<string, Set<unknown>>()
      const tried = new Set<unknown>()
      for (let i = 0; i < 12 && !game.done; i++) {
        const show = game.layout()
        const key = 'kind' in show ? show.kind : show.furniture
        const seen = history.get(key) ?? new Set<unknown>()
        history.set(key, seen)
        let slot = show.choices.findIndex(v => !tried.has(v) && !seen.has(v))
        if (slot < 0) slot = show.choices.findIndex(v => !tried.has(v))
        const result = game.pick(slot)
        if (!result) throw Error('missing response')
        const correct = result.ask.goal === result.picked
        if (result.firstTry) { total++; if (correct) right++ }
        if (correct) { seen.add(show.choices[slot]); tried.clear() }
        else tried.add(show.choices[slot])
        game.advance()
      }
      if (!game.done) throw Error('over 12 moves')
    }
    console.info(mode, right, total)
    expect(Math.abs(right / total - chance)).toBeLessThan(.02)
  })
