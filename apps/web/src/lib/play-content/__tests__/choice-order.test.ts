// apps/web/src/lib/play-content/__tests__/choice-order.test.ts
import { describe, expect, it } from 'vitest'
import type { KidsActivity } from '@/components/kids/contracts'
import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { choiceSeed, isOrderedKind, nextChoiceAttempt, ORDERED_KINDS, orderActivityChoices, seededOrder, shuffleChoices, soundCompareSides } from '@/lib/play-content/choice-order'

type Item = { id: string; kind: string; n: number; slots: number[] }

/** 정답 자리(보기 안의 위치) — 시뮬레이터(art-src/game/r16-probe/sim-ordered.py)와 같은 셈. */
function slots(a: KidsActivity): Item | null {
  switch (a.kind) {
    case 'listen': case 'listen-find': case 'listen-move': { const c = a.choices.map(w => w.word); return { id: a.id, kind: a.kind, n: c.length, slots: [c.indexOf(a.target.word)] } }
    case 'listen-order': { const c = a.choices.map(w => w.word); return { id: a.id, kind: a.kind, n: c.length, slots: a.sequence.map(w => c.indexOf(w.word)) } }
    case 'listen-color': { const c = a.palette.map(p => p.id); return { id: a.id, kind: a.kind, n: c.length, slots: [c.indexOf(a.answer)] } }
    case 'sound-compare': { const c = a.sides ?? ['same', 'different']; return { id: a.id, kind: a.kind, n: 2, slots: [c.indexOf(a.pair[0].word === a.pair[1].word ? 'same' : 'different')] } }
    default: return null
  }
}

const islandActivities = (build: () => { courses: { activities: KidsActivity[] }[] }) => build().courses.flatMap(c => c.activities).filter(a => isOrderedKind(a.kind))
const ONE = islandActivities(buildIslandOne)
const TWO = islandActivities(buildLetterIsland)

function memoryStorage() {
  const map = new Map<string, string>()
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v) } }
}

describe('choice order (R16)', () => {
  it('gives a fixed-position guesser chance-level passage on five independent shuffled questions', () => {
    const positions: number[] = []
    for (const first of [0, 1 / 3, 2 / 3]) for (const second of [0, 1 / 2]) {
      const draws = [first, second]
      positions.push(shuffleChoices(['answer', 'other-a', 'other-b'], () => draws.shift()!).indexOf('answer'))
    }
    expect(positions.filter(position => position === 0)).toHaveLength(2)
    let trials = 0, passed = 0
    function enumerate(round: number, correct: number) {
      if (round === 5) { trials++; if (correct >= 4) passed++; return }
      for (const position of positions) enumerate(round + 1, correct + Number(position === 0))
    }
    enumerate(0, 0)
    expect(trials).toBe(6 ** 5)
    expect(passed / trials).toBeCloseTo(11 / 243, 10)
  })
  it('is deterministic for the same activity id and attempt, and changes with the attempt', () => {
    const items = ['a', 'b', 'c', 'd']
    expect(seededOrder(items, choiceSeed('x', 0))).toEqual(seededOrder(items, choiceSeed('x', 0)))
    const seen = new Set(Array.from({ length: 30 }, (_, attempt) => seededOrder(items, choiceSeed('x', attempt)).join('')))
    expect(seen.size).toBeGreaterThan(5)
    expect(items).toEqual(['a', 'b', 'c', 'd'])
  })

  it('keeps every choice and the answer, only the order moves', () => {
    for (const a of [...ONE, ...TWO]) {
      const shown = orderActivityChoices(a, 3)
      expect(shown.id).toBe(a.id)
      expect(shown.kind).toBe(a.kind)
      if ('choices' in a && 'choices' in shown) expect([...shown.choices].map(c => JSON.stringify(c)).sort()).toEqual([...a.choices].map(c => JSON.stringify(c)).sort())
      if (a.kind === 'listen-color' && shown.kind === 'listen-color') { expect(shown.answer).toBe(a.answer); expect([...shown.palette.map(p => p.id)].sort()).toEqual([...a.palette.map(p => p.id)].sort()) }
      if (a.kind === 'listen-order' && shown.kind === 'listen-order') expect(shown.sequence).toEqual(a.sequence)
      if (a.kind === 'sound-compare' && shown.kind === 'sound-compare') { expect(shown.pair).toEqual(a.pair); expect([...shown.sides!].sort()).toEqual(['different', 'same']) }
      const before = slots(a)!, after = slots(shown)!
      expect(after.slots.every(s => s >= 0 && s < after.n)).toBe(true)
      expect(after.n).toBe(before.n)
    }
  })

  it('leaves the published activity and other kinds untouched', () => {
    const a = ONE.find(x => x.kind === 'listen')!
    const copy = JSON.stringify(a)
    orderActivityChoices(a, 1)
    expect(JSON.stringify(a)).toBe(copy)
    const other = { id: 'r1', kind: 'repeat', target: { word: 'cat', ko: '고양이', image: '/x.webp', audio: '/x.wav' }, instruction: 'x', instructionAudio: '/i.wav' } as unknown as KidsActivity
    expect(orderActivityChoices(other, 5)).toBe(other)
  })

  it('covers the six listening kinds named on board 3', () => {
    expect([...ORDERED_KINDS].sort()).toEqual(['listen', 'listen-color', 'listen-find', 'listen-move', 'listen-order', 'sound-compare'])
    expect(new Set(ONE.map(a => a.kind))).toEqual(new Set(ORDERED_KINDS))
  })

  it('a child who knows no words passes at chance ±5%p (four strategies, island 1 and 2, mean over attempts)', () => {
    const ATTEMPTS = 300
    for (const acts of [ONE, TWO]) {
      for (const kind of ORDERED_KINDS) {
        const list = acts.filter(a => a.kind === kind)
        if (list.length < 20) continue // listen-color 3문항 — 시뮬레이터가 1,000회로 잰다
        const k = slots(list[0])!.slots.length
        const tap = (start: number, n: number) => Array.from({ length: k }, (_, j) => (start + j) % n)
        const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i])
        const chance = list.reduce((sum, a) => { const s = slots(a)!; let p = 1; for (let j = 0; j < k; j++) p *= 1 / (s.n - j); return sum + p }, 0) / list.length
        let fixed = 0, rotate = 0, last = 0, retake = 0
        let prevRun: Item[] | null = null
        for (let t = 0; t < ATTEMPTS; t++) {
          const run = list.map(a => slots(orderActivityChoices(a, t))!)
          fixed += run.filter(s => same(s.slots, tap(0, s.n))).length / run.length
          rotate += run.filter((s, i) => same(s.slots, tap(i, s.n))).length / run.length
          last += run.slice(1).filter((s, i) => same(s.slots, run[i].slots)).length / (run.length - 1)
          if (prevRun) retake += run.filter((s, i) => same(s.slots, prevRun![i].slots)).length / run.length
          prevRun = run
        }
        for (const [name, rate] of [['fixed', fixed / ATTEMPTS], ['rotate', rotate / ATTEMPTS], ['last', last / ATTEMPTS], ['retake', retake / (ATTEMPTS - 1)]] as const) {
          expect(Math.abs(rate - chance), `${kind} ${name} ${rate.toFixed(3)} vs ${chance.toFixed(3)}`).toBeLessThanOrEqual(0.05)
        }
      }
    }
  })

  it('before the fix island 1 listen-find was always the first slot (guard against the cause coming back unnoticed)', () => {
    const find = ONE.filter(a => a.kind === 'listen-find')
    expect(find.every(a => slots(a)!.slots[0] === 0)).toBe(true)
    const shown = find.map(a => slots(orderActivityChoices(a, 0))!.slots[0])
    expect(new Set(shown).size).toBe(3)
  })

  it('sides are a pair of same/different', () => {
    expect([...soundCompareSides('a#0')].sort()).toEqual(['different', 'same'])
  })

  it('attempt counter goes up per opening and survives a broken storage', () => {
    const storage = memoryStorage()
    expect(nextChoiceAttempt(storage, 'a1')).toBe(0)
    expect(nextChoiceAttempt(storage, 'a1')).toBe(1)
    expect(nextChoiceAttempt(storage, 'a2')).toBe(0)
    expect(nextChoiceAttempt(null, 'a1')).toBe(0)
    expect(nextChoiceAttempt({ getItem: () => '{bad', setItem: () => { throw new Error('full') } }, 'a1')).toBe(0)
  })
})
