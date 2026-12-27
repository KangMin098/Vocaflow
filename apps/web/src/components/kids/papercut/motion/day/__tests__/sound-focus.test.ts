// apps/web/src/components/kids/papercut/motion/day/__tests__/sound-focus.test.ts
import { expect, it } from 'vitest'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { gateOffered } from '@/lib/play-content/motion-places'
import { GateRound, PAIRS, type Slot } from '../../castle/gate-logic'
import { Round } from '../../crane/round'
import { cargoPairs } from '../../crane/orders'
import { courseGame, reviewWords } from '../course-game'

const island = buildIslandOne()
const day = (id: string) => island.courses.find(c => c.id === id)!

it('먼저 익힌 대조만 복습하고, 책과 오답 보기만으로 새 놀이를 열지 않는다', () => {
  const completed: string[] = []
  const learned = new Set<string>()
  const games = { Bridge: 0, Harbor: 0 }
  for (const c of island.courses) {
    const active = new Set(c.activities.flatMap(a => {
      if ('target' in a) return [a.target.word]
      if ('sequence' in a) return a.sequence.map(w => w.word)
      return []
    }))
    for (const w of active) learned.add(w)
    const gate = gateOffered(island.units, completed, c.id)
    const before = reviewWords(island.courses.slice(0, completed.length))
    const game = courseGame(c, gate, before)
    expect(game, c.id).toEqual(courseGame(c, gate))
    completed.push(c.id)
    if (!game) continue
    if (game.kind !== 'Bridge' && game.kind !== 'Harbor') throw Error(c.id)
    games[game.kind]++
    const pairs = game.kind === 'Bridge' ? PAIRS : cargoPairs
    for (const w of Object.values(pairs).flat()) expect(learned.has(w), c.id + w).toBe(true)
    const focus = game.kind === 'Bridge' ? PAIRS[game.firstKind!] : cargoPairs[game.firstKind]
    expect(focus.some(w => active.has(w)), c.id).toBe(true)
  }
  expect(games).toEqual({ Bridge: 12, Harbor: 9 })
  for (const id of ['count-picnic-day-3', 'color-room-day-4', 'feet-go-day-1', 'everyday-review-day-2']) {
    expect(courseGame(day(id), true)).toBeNull()
  }
  const c = day('count-picnic-day-1')
  expect(courseGame({ ...c, activities: c.activities.filter(a => a.kind === 'book') }, true)).toBeNull()
  expect(courseGame(c, false)).toBeNull()
})

it('완료한 수업에서 빠진 대조를 추측하지 않고, 오늘 익힌 말은 합쳐서 판단한다', () => {
  const size = day('big-small-day-5')
  const count = day('count-picnic-day-1')
  const prior = reviewWords([day('move-together-day-1'), day('move-together-day-4'), day('sky-things-v0-05'), day('big-small-day-2')])
  expect(new Set(prior)).toEqual(new Set(['up', 'down', 'run', 'sit', 'red', 'blue', 'small']))
  expect(courseGame(size, true, prior)?.kind).toBe('Bridge')
  for (const word of prior) expect(courseGame(size, true, prior.filter(w => w !== word))).toBeNull()
  expect(courseGame(count, true, [])).toBeNull()
  expect(courseGame(count, true, prior)).toBeNull()
  expect(courseGame(count, true, [...prior, ...reviewWords([size])])?.kind).toBe('Harbor')
  expect(reviewWords([{ ...size, activities: size.activities.filter(a => a.kind === 'book') }])).toEqual([])
})

it.each([
  ['big-small-day-5', 'size'], ['feet-go-day-3', 'action'], ['opposite-play-day-1', 'height'],
  ['count-picnic-day-1', 'count'], ['color-room-day-2', 'colour'],
])('%s 첫 대조는 수업과 일치하고 자리와 정답은 각각 새로 뽑는다', (id, focus) => {
  const game = courseGame(day(id), true)
  if (!game || (game.kind !== 'Bridge' && game.kind !== 'Harbor')) throw Error(id)
  expect(game.firstKind).toBe(focus)
  const counts = new Map<string, number>()
  let state = 3471
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  let leftWins = 0
  for (let seed = 1; seed <= 10000; seed++) {
    let key: string
    if (game.kind === 'Bridge') {
      const round = new GateRound(seed, game.firstKind)
      const v = round.view()!
      if (v.kind !== focus) throw Error(id)
      key = round.say() + '/' + v.options.indexOf(round.say()!)
      while (!round.done && round.pick(0, true).right) { /* 첫 오답에서 중단 */ }
      if (round.allFirstTry()) leftWins++
    } else {
      const r = new Round(random, game.firstKind)
      if (!cargoPairs[game.firstKind].some(w => w === r.ask.say)) throw Error(id)
      key = r.ask.say + '/' + r.choices.findIndex(c => c.word === r.ask.say)
      let allRight = true
      for (let i = 0; i < 4; i++) {
        r.heardEnd()
        if (r.choose(0)?.bay == null) { allRight = false; break }
      }
      if (allRight) leftWins++
    }
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  expect(counts.size).toBe(4)
  for (const n of counts.values()) expect(Math.abs(n / 10000 - .25)).toBeLessThan(.02)
  expect(Math.abs(leftWins / 10000 - 1 / 16)).toBeLessThan(.01)
})

it('오답을 내면 같은 대조로 다시 듣고 처음 고른 기록을 보존한다', () => {
  const bridge = new GateRound(42, 'size')
  const target = bridge.say()!
  const wrong = bridge.view()!.options.findIndex(word => word !== target) as Slot
  expect(bridge.pick(wrong, true)).toMatchObject({ firstTry: true, right: false })
  expect(bridge.say()).toBe(target)
  expect(bridge.pick(bridge.view()!.options.indexOf(target) as Slot, true)).toMatchObject({ firstTry: false, right: true })
  const harbor = new Round(() => .7, 'count')
  expect(harbor.choose(0)).toBeNull()
  harbor.heardEnd()
  const goal = harbor.ask.goal
  expect(harbor.choose(harbor.choices.findIndex(c => c.word !== goal))?.bay).toBeNull()
  expect(harbor.ask.goal).toBe(goal)
  expect(harbor.choose(0)).toBeNull()
  harbor.heardEnd()
  expect(harbor.choose(harbor.choices.findIndex(c => c.word === goal))?.result.firstTry).toBe(false)
})
