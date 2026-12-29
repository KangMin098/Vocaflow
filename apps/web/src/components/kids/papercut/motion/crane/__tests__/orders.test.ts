// apps/web/src/components/kids/papercut/motion/crane/__tests__/orders.test.ts
import { describe, expect, it } from 'vitest'

import { cargo } from '../cargo'
import { independentHit, options, orders, type Word } from '../orders'
import { MAX_MOVES, Round } from '../round'

function block(word: Word) {
  const load = cargo(word)
  return { count: load.offsets.length, size: load.size, color: load.art }
}

function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

describe('크레인 주문', () => {
  it('한 수레에 세 대조를 하나씩, 그림 속 차이는 한 가지씩', () => {
    const deck = orders()
    const changed = deck.map(ask => {
      const a = block(ask.goal), b = block(ask.contrast)
      expect(ask.tests).toEqual([ask.say])
      expect(ask.clip).toBe('word/' + ask.say)
      expect(options(ask, 0, () => .4)).toEqual(options({
        ...ask, goal: ask.contrast, contrast: ask.goal,
      }, 0, () => .4))
      return (Object.keys(a) as (keyof typeof a)[]).filter(k => a[k] !== b[k])
    })
    expect(changed.sort()).toEqual([['color'], ['count'], ['size']])
  })
  it('듣기 전과 연속 누름은 무효, 다시 듣기는 한 번, 첫 응답만 근거', () => {
    const r = new Round()
    const hit = () => r.choices.findIndex(c => c.word === r.ask.goal)
    expect(r.choose(hit())).toBeNull()
    r.heardEnd()
    expect(r.replay).toBe(true)
    r.heardEnd()
    expect(r.replay).toBe(false)
    expect(independentHit(r.choose(hit())!.result)).toBe(true)
    expect(r.choose(hit())).toBeNull()
    r.heardEnd()
    expect(independentHit(r.choose(1 - hit())!.result)).toBe(false)
    expect(r.choices.some(c => c.hint)).toBe(false)
    r.heardEnd()
    expect(independentHit(r.choose(hit())!.result)).toBe(false)
  })
  it('두 번 틀리면 도움, 세 번이면 한 자리, 넷째는 연습. 열두 번에서 끝', () => {
    const r = new Round()
    for (let i = 0; i < MAX_MOVES; i++) {
      const good = r.choices.findIndex(c => c.word === r.ask.goal)
      expect(r.choices[good].hint).toBe(i % 4 >= 2)
      r.heardEnd()
      if (i % 4 === 3) expect(r.choose(1 - good)).toBeNull()
      const a = r.choose(i % 4 === 3 ? good : 1 - good)!
      expect(independentHit(a.result)).toBe(false)
      expect(a.result.hinted).toBe(i % 4 >= 2)
    }
    expect(r.done).toBe(true)
    expect(r.nextCart()).toBe(false)
  })
  it('한 번 다시 고르면 세 번째 큰 배까지 채우고 남은 조작 없이 끝난다', () => {
    const r = new Round()
    r.heardEnd()
    r.choose(r.choices.findIndex(c => c.word !== r.ask.goal))
    for (let i = 0; i < 11; i++) {
      r.heardEnd()
      r.choose(r.choices.findIndex(c => c.word === r.ask.goal))
      if (i % 4 === 3) expect(r.nextCart()).toBe(true)
    }
    expect(r.cargo).toHaveLength(3)
    expect(r.readyToSail).toBe(true)
    expect(r.nextCart()).toBe(false)
    expect(r.done).toBe(true)
  })
  it('첫 시도 전부 정답이면 큰 배와 작은 배 세 쌍을 보내고 끝난다', () => {
    const r = new Round()
    for (let i = 0; i < 12; i++) {
      r.heardEnd()
      const a = r.choose(r.choices.findIndex(c => c.word === r.ask.goal))!
      expect(a.bay).toBe(i % 4 === 3 ? 'escort' : i % 4)
      expect(r.readyToSail).toBe(i % 4 === 3)
      if (i % 4 === 3) {
        const last = r.cargo[2]
        expect(r.nextCart()).toBe(i < 11)
        if (i < 11) expect(r.choices.map(c => c.word)).not.toContain(last)
      }
    }
    expect(r.done).toBe(true)
    expect(r.choose(0)).toBeNull()
  })
  it('가능한 정오답 순서마다 첫 시도·도움·복습 짐을 분리하고 열두 번 안에 끝낸다', () => {
    const outcomes = new Set<string>()
    let empty = 0, partial = 0
    for (let mask = 0; mask < 2 ** MAX_MOVES; mask++) {
      const r = new Round(generator(mask + 1))
      const loaded: Word[] = []
      let misses = 0, path = ''
      for (let move = 0; move < MAX_MOVES; move++) {
        const correct = Boolean(mask & (1 << move))
        const slot = r.choices.findIndex(c => (c.word === r.ask.goal) === correct)
        const word = r.choices[slot].word
        r.heardEnd()
        if (misses === 3 && !correct) {
          expect(r.choose(slot)).toBeNull()
          break
        }
        const { result, bay } = r.choose(slot)!
        path += correct ? '1' : '0'
        expect(result.firstTry).toBe(misses === 0)
        expect(result.hinted).toBe(misses >= 2)
        expect(independentHit(result)).toBe(correct && misses === 0)
        const escort = loaded.length === 3
        expect(bay).toBe(correct ? (escort ? 'escort' : loaded.length) : null)
        if (correct && !escort) loaded.push(word)
        expect(r.readyToSail).toBe(r.done || (escort && correct))
        expect(r.cargo).toEqual(loaded)
        misses = correct ? 0 : misses + 1
        if (r.done) {
          expect(r.nextCart()).toBe(false)
          expect(r.choose(0)).toBeNull()
          if (!outcomes.has(path)) {
            if (!loaded.length) empty++
            else if (loaded.length < 3) partial++
            outcomes.add(path)
          }
          break
        }
        if (correct && escort) {
          expect(r.nextCart()).toBe(true)
          loaded.length = 0
        }
        expect(move + 1).toBeLessThan(MAX_MOVES)
      }
    }
    // 3회 연속 오답 뒤에는 한 보기, 작은 배까지 고른 뒤 남은 시도가 3회 미만이면 종료.
    expect({ paths: outcomes.size, empty, partial }).toEqual({ paths: 2472, empty: 48, partial: 1070 })
  })
  it('작은 배에서 녹음·다시 듣기·세 번의 오답도 짐을 추가하거나 출항시키지 않는다', () => {
    const r = new Round(generator(2026))
    const hit = () => r.choices.findIndex(c => c.word === r.ask.goal)
    for (let i = 0; i < 3; i++) {
      r.heardEnd()
      r.choose(hit())
    }
    const loaded = [...r.cargo], ask = r.ask
    for (let i = 0; i < 4; i++) {
      expect(r.escort).toBe(true)
      expect(r.ask).toEqual(ask)
      expect(r.readyToSail).toBe(false)
      expect(r.nextCart()).toBe(false)
      expect(r.choose(hit())).toBeNull()
      expect(r.choices[hit()].hint).toBe(i >= 2)
      r.heardEnd()
      expect(r.replay).toBe(true)
      r.heardEnd()
      expect(r.replay).toBe(false)
      const miss = r.choose(1 - hit())
      if (i < 3) {
        expect(miss?.bay).toBeNull()
        expect(miss?.result.firstTry).toBe(i === 0)
      } else {
        expect(miss).toBeNull()
        const pick = r.choose(hit())!
        expect(pick.bay).toBe('escort')
        expect(independentHit(pick.result)).toBe(false)
        expect(pick.confirm).toBe(false)
      }
      expect(r.cargo).toEqual(loaded)
    }
    expect(r.readyToSail).toBe(true)
    expect(r.nextCart()).toBe(true)
    expect(r.escort).toBe(false)
    expect(r.cargo).toEqual([])
  })
  it('작은 배는 큰 배 따라가기·반대로 고르기·한쪽 고정으로 풀 수 없다', () => {
    const random = generator(4857)
    const n = 20000
    const hits = [0, 0, 0, 0]
    const targets = new Set<Word>()
    for (let i = 0; i < n; i++) {
      const r = new Round(random)
      for (let j = 0; j < 3; j++) {
        r.heardEnd()
        r.choose(r.choices.findIndex(c => c.word === r.ask.goal))
      }
      const pair = r.choices.map(c => c.word)
      const match = pair.findIndex(word => r.cargo.includes(word))
      if (match === -1 || pair.includes(r.cargo[2]) || !r.escort) throw new Error('Unexpected contrast')
      targets.add(r.ask.goal)
      const picks = [match, 1 - match, 0, 1]
      picks.forEach((slot, j) => { if (pair[slot] === r.ask.goal) hits[j]++ })
    }
    console.info('작은 배 따라가기 / 반대 / 왼쪽 / 오른쪽', hits)
    expect(targets.size).toBe(6)
    hits.forEach(value => expect(Math.abs(value / n - .5)).toBeLessThan(.015))
  })
  it('듣지 않는 네 전략의 첫 선택과 수레 전체 정답률은 각각 1/2, 1/8 수준', () => {
    const random = generator(3167)
    const n = 20000
    const conspicuous: Word[] = ['big', 'red', 'two']
    const hits = [0, 0, 0, 0], all = [...hits]
    for (let i = 0; i < n; i++) {
      const score = [0, 0, 0, 0]
      for (const ask of orders(random)) {
        const pair = options(ask, 0, random)
        const picks = [0, 1, pair.findIndex(c => conspicuous.includes(c.word)), Math.floor(random() * 2)]
        picks.forEach((slot, j) => { if (pair[slot].word === ask.goal) score[j]++ })
      }
      score.forEach((s, j) => { hits[j] += s; if (s === 3) all[j]++ })
    }
    console.info('첫 선택 / 세 문제 모두', hits, all)
    hits.forEach(h => expect(Math.abs(h / (n * 3) - .5)).toBeLessThan(.01))
    all.forEach(h => expect(Math.abs(h / n - .125)).toBeLessThan(.01))
  })
})

