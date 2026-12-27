// apps/web/src/components/kids/papercut/motion/post/__tests__/round.test.ts
import { it, expect } from 'vitest'
import { PHONICS_ISLAND_FREQUENT, phonicsIslandUnits } from '@/lib/play-content/phonics-island'
import { dimension, limit, postAsk, PostRound, prompts } from '../round'
import { destination, zone } from '../scene'

it('섬 3의 첫 유닛이 show와 him, them을 다룬다', () => {
  expect(phonicsIslandUnits()[0].newWords).toContain('show')
  expect(PHONICS_ISLAND_FREQUENT.get('i3-l11-u1')?.map(entry => entry.word)).toEqual(expect.arrayContaining(['him', 'them']))
})
it('게시판 16의 두 예처럼 받는 친구와 동작 중 한 자리만 바꾼다', () => {
  const who = postAsk('letter', 'recipient', 'give', 'him')
  const verb = postAsk('box', 'verb', 'show', 'them')
  expect(who).toMatchObject({ say: 'Give the letter to him.', contrast: 'post.give.them', tests: ['him'] })
  expect(verb).toMatchObject({ say: 'Show them the box.', contrast: 'post.give.them', tests: ['show'] })
  expect(prompts('unit').map(dimension)).toEqual(['recipient', 'verb', 'recipient', 'verb'])
  expect(() => dimension({ ...who, contrast: who.goal })).toThrow()
  expect(() => dimension({ ...who, contrast: 'post.show.them' })).toThrow()
  expect(() => dimension({ ...verb, tests: ['them'] })).toThrow()
  expect(() => dimension({ ...verb, item: 'letter' })).toThrow()
})
it('고정한 씨앗에서 자리가 유지되고 누른 곳과 내려놓은 곳이 같은 보기다', () => {
  const r = new PostRound('delivery')
  for (let i = 0; i < 4; i++) {
    const view = r.view()
    expect(view.hint).toBeNull()
    expect(r.view()).toEqual(view)
    expect(destination(view, 768, 861)).toBe(-1)
    for (const n of [0, 1]) {
      const { x, y } = zone(view, n)
      expect(destination(view, x, y)).toBe(n)
    }
    const a = r.pick(view.choices.indexOf(r.ask.goal))!
    expect(a.firstTry).toBe(true)
    expect(a.heardFull).toBe(false)
    expect(r.pick(0)).toBeNull()
    r.advance()
  }
  expect(r.done).toBe(true)
})
it('세 번 틀렸을 때 한 보기, 첫 선택만 별도 기록하고 12회에 종료한다', () => {
  const r = new PostRound('retry')
  for (let n = 0; n < limit; n++) {
    const v = r.view(), ask = r.ask, i = n % 4
    expect(v.choices).toHaveLength(i === 3 ? 1 : 2)
    expect(v.hint).toBe(i >= 2 ? v.choices.indexOf(ask.goal) : null)
    const picked = r.pick(i === 3 ? 0 : v.choices.indexOf(ask.contrast))!
    expect(picked.firstTry).toBe(i === 0)
    expect(picked.hinted).toBe(i >= 2)
    r.advance()
    if (i !== 3) expect(r.ask).toBe(ask)
  }
  expect(r.done).toBe(true)
  expect(r.pick(0)).toBeNull()
})
it('왼쪽 고정, 한 친구 고정, 건네기 고정은 모두 우연 수준이다', () => {
  const hits = [0, 0, 0, 0]
  for (let n = 0; n < 10000; n++) {
    const r = new PostRound('post/' + n)
    for (let i = 0; i < 4; i++) {
      const v = r.view()
      if (v.choices[0] === r.ask.goal) hits[i % 2]++
      if (r.ask.tests[0] === 'him') hits[2]++
      if (r.ask.tests[0] === 'give') hits[3]++
      r.pick(v.choices.indexOf(r.ask.goal))
      r.advance()
    }
  }
  console.info('왼쪽(받는 친구·동작) / him / give', hits)
  for (const hit of hits) expect(Math.abs(hit / 20000 - .5)).toBeLessThan(.016)
})
