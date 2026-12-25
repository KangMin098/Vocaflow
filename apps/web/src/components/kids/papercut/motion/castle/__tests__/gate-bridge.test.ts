import { describe, expect, it } from 'vitest'
import { GateRound, KINDS, PAIRS, SPEECH_END_MS, type AskView, type Slot } from '../gate-logic'
import { CASTLE_PARTS, STAGE_CATALOG } from '../parts'
import { PART_USES, SequencePlayer, validateSequence, type Sequence, type Step } from '../sequence'
import sequences from '../castle-sequences.json'
import { Tweens } from '../tweens'

const SEQ = sequences as Record<string, Sequence>
type Child = (v: AskView, memory: Slot[]) => Slot
/** 말을 듣지 않는 가상 아이: 보이는 것(AskView)만으로 고른다. 첫 시도 넷이 모두 맞은 비율 */
function passRate(child: Child, rounds = 20000): number {
  let pass = 0
  for (let seed = 1; seed <= rounds; seed++) {
    const r = new GateRound(seed), memory: Slot[] = []
    while (!r.done) {
      const s = child(r.view()!, memory); memory.push(s)
      if (!r.pick(s, true).right) break
    }
    if (r.allFirstTry()) pass++
  }
  return pass / rounds
}

describe('성문 다리 — 말이 열쇠인가', () => {
  it('장면에 넘기는 값에 맞는 쪽이 들어 있지 않다', () => {
    for (let seed = 1; seed < 50; seed++) expect(Object.keys(new GateRound(seed).view()!).sort()).toEqual(['index', 'kind', 'options'])
  })
  let coin = 7
  const children: Record<string, Child> = {
    '동전 던지기': () => { coin = (coin * 48271) % 2147483647; return coin % 2 ? 1 : 0 },
    '늘 왼쪽': () => 0,
    '늘 오른쪽': () => 1,
    '번갈아': (_, m) => (m.length % 2) as Slot,
    '눈에 띄는 쪽(up·red·big·run)': v => v.options.findIndex(o => ['up', 'red', 'big', 'run'].includes(o)) as Slot,
    '조용한 쪽(down·blue·small·sit)': v => v.options.findIndex(o => ['down', 'blue', 'small', 'sit'].includes(o)) as Slot,
  }
  for (const [name, child] of Object.entries(children)) {
    it(`말을 모르는 아이(${name})의 통과는 우연 수준(1/16)을 넘지 않는다`, () => {
      const rate = passRate(child)
      expect(rate).toBeGreaterThan(0.0625 - 0.008)
      expect(rate).toBeLessThan(0.0625 + 0.008)
    })
  }
  it('말을 아는 아이는 언제나 통과한다', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const r = new GateRound(seed)
      while (!r.done) r.pick(r.view()!.options.indexOf(r.say()!) as Slot, true)
      expect(r.allFirstTry()).toBe(true)
      expect(new Set(r.answers.map(a => a.kind))).toEqual(new Set(KINDS))
    }
  })
  it('다시 고르면 첫 시도가 아니고, 두 번 다르게 고른 뒤에만 도움이 붙는다', () => {
    const r = new GateRound(3)
    const good = r.view()!.options.indexOf(r.say()!) as Slot, bad = (1 - good) as Slot
    expect(r.hint()).toBeNull()
    expect(r.pick(bad, true)).toMatchObject({ right: false, firstTry: true, hinted: false })
    expect(r.hint()).toBeNull()
    expect(r.view()!.options.indexOf(r.say()!)).toBe(bad) // 자리가 바뀌었다
    expect(r.pick(good, true)).toMatchObject({ right: false, firstTry: false })
    expect(r.hint()).toBe(good)
    expect(r.pick(good, true)).toMatchObject({ right: true, firstTry: false, hinted: true })
    expect(r.view()!.index).toBe(1)
  })
  it('어떻게 골라도 한 자리에서 네 번을 넘기지 않는다(갇히지 않음)', () => {
    const stubborn: ((v: AskView, n: number, r: GateRound) => Slot)[] = [() => 0, () => 1, (_, n) => (n % 2) as Slot, (_, n) => (1 - (n % 2)) as Slot, (v, _n, r) => (1 - v.options.indexOf(r.say()!)) as Slot]
    for (const child of stubborn) for (let seed = 1; seed <= 300; seed++) {
      const r = new GateRound(seed); let n = 0
      while (!r.done) { const v = r.view()!; r.pick(v.only ?? child(v, n, r), true); n++; expect(n).toBeLessThanOrEqual(16) }
    }
  })
  it('여덟 말 모두 끝나는 때가 적혀 있다', () => { expect(Object.keys(SPEECH_END_MS).sort()).toEqual(Object.values(PAIRS).flat().sort()) })
})

describe('부품과 시간표', () => {
  it('부품은 열둘이고 쓰는 자리가 저마다 셋 이상이다', () => {
    expect(Object.keys(CASTLE_PARTS)).toHaveLength(12)
    for (const [name, p] of Object.entries(CASTLE_PARTS)) {
      expect(new Set(p.uses).size, name).toBeGreaterThanOrEqual(3)
      for (const u of p.uses) expect(PART_USES).toContain(u)
    }
  })
  it('시간표는 있는 부품의 있는 동작만, 6초 안에서 부른다', () => { for (const s of Object.values(SEQ)) expect(validateSequence(s, STAGE_CATALOG)).toEqual([]) })
  it('없는 부품·동작·긴 시간표를 잡아낸다', () => {
    expect(validateSequence({ seq: 'x', ms: 7000, skippable: true, steps: [{ at: 0, part: 'castle.moat', move: 'open' }, { at: 0, part: 'castle.gate', move: 'fly' }] }, STAGE_CATALOG)).toHaveLength(3)
  })
  it('결과 연출의 말 넷은 겹치지 않는다', () => {
    const at = SEQ['castle-wakes'].steps.filter(s => s.say).map(s => s.at)
    expect(at).toHaveLength(4)
    for (let i = 1; i < 4; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(Math.max(...Object.values(SPEECH_END_MS)))
  })
  it('말하는 동안(그 밖의) 새 움직임을 시작하지 않는다', () => {
    const steps = SEQ['castle-wakes'].steps
    for (const s of steps.filter(x => x.say)) expect(steps.filter(x => x !== s && x.at > s.at && x.at < s.at + 850)).toEqual([])
  })
  it('밖에서 넘긴 시계로 차례대로, 건너뛰면 남은 것을 끝 모습으로 한 번씩만', () => {
    const log: [Step, boolean][] = []; let end: boolean | null = null
    const p = new SequencePlayer(SEQ['castle-wakes'], (s, i) => log.push([s, i]), sk => { end = sk })
    p.advance(0.8)
    expect(log.map(([s]) => `${s.part}.${s.move}`)).toEqual(['pip.run', 'sky.dusk', 'castle.gate.open'])
    expect(p.skip()).toBe(true)
    expect(log).toHaveLength(SEQ['castle-wakes'].steps.length)
    expect(log.slice(3).every(([, i]) => i)).toBe(true)
    expect(end).toBe(true)
    expect(p.skip()).toBe(false)
  })
})

describe('움직임 묶음', () => {
  it('시계를 넘긴 만큼만 가고, 줄이기에서는 옮김이 바로 끝난다', async () => {
    const t = new Tweens(); let v = 0
    void t.run(1, k => { v = k }, x => x); t.advance(0.25); expect(v).toBeCloseTo(0.25)
    const r = new Tweens(true); let w = 0
    void r.run(1, k => { w = k }); r.advance(0.016); expect(w).toBe(1)
  })
})
