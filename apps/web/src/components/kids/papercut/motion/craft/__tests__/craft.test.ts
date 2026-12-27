import { afterEach, describe, expect, it } from 'vitest'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { isCloth } from '../cloth'
import { clearGround } from '../cut-picture'
import { craftNow, restCraft, restFor, setCraft } from '../craft-state'
import { CAST } from '../../grow/cast'
import { friendWords } from '../friends'
import { nounKind } from '../nouns'
import { lineOf, readSay, slotOf } from '../say'
import { canGo, pieceLine, rowsOf, settled, tapPiece, tapWord, trayOf, wordLine } from '../tray'

const upTo = (island: number) => CURRICULUM_UNITS.filter(u => u.island <= island).flatMap(u => u.newWords), known = new Set(upTo(6).map(w => w.toLowerCase())), read = (t: string, f: string[] = ['penguin']) => readSay(t, known, new Set(f))
afterEach(() => { restCraft([]); setCraft('', { words: [], pictureOf: () => null }) })
describe('말 → 모습', () => {
  it('낱말 하나도, 구도, 문장도 읽는다', () => {
    expect(read('red').look.color).toBe('red'); expect(read('a red hat').look.things).toEqual([{ word: 'hat', color: 'red', at: 'on-head' }])
    expect(read('I have a big red bag on my back.').look.things).toEqual([{ word: 'bag', size: 'big', color: 'red', at: 'on-back' }])
  })
  it('자리 말 하나만 바꾸면 자리만 바뀐다', () => { const at = (p: string) => read(`a hat ${p}`).look.things[0].at; expect([at('on my head'), at('under my head'), at('in my hand'), at('under my arm')]).toEqual(['on-head', 'under-head', 'in-hand', 'under-arm']) })
  it('두 문장: 자리가 다르면 함께, 같으면 나중 것', () => { expect(read('I have a hat. I have a fish in my hand.').look.things.map(t => t.word)).toEqual(['hat', 'fish']); expect(read('I have a fish in my hand. I have a book under my arm.').look.things.map(t => t.word)).toEqual(['book']) })
  it('배우지 않은 말과 읽지 못한 말은 바꾸지 않고 알려 준다', () => { const few = new Set(['red', 'cat']); expect(readSay('a red dinosaur', few)).toEqual({ look: { things: [] }, lost: ['a red dinosaur'] }); expect(read('hello funny').lost).toHaveLength(1); expect(read('on my head').lost).toHaveLength(1) })
  it('만난 친구만 함께 간다', () => { expect(read('I go with the penguin.').look.friend).toBe('penguin'); expect(read('I go with the owl.').look.friend).toBeUndefined(); expect(friendWords(0)).toEqual([]); expect(friendWords(5)).toContain('penguin'); expect(friendWords(5)).not.toContain('owl') })
})
describe('조각으로 짓기', () => {
  const tap = (...ts: [string, string][]) => ts.reduce((p, [kind, word]) => tapPiece(p, { kind, word } as never), {})
  it('낱말 하나 판: 자리마다 하나, 다시 누르면 벗는다', () => { expect(tapWord(['red'], 'blue')).toEqual(['blue']); expect(tapWord(['red', 'hat'], 'cap')).toEqual(['red', 'cap']); expect(tapWord(['red', 'hat'], 'hat')).toEqual(['red']); expect(wordLine(['red', 'hat'])).toBe('red. hat.') })
  it('말의 차례는 틀이 지킨다', () => {
    expect(lineOf(tap(['noun', 'hat'], ['color', 'red'], ['size', 'big']), true)).toBe('I have a big red hat.'); expect(lineOf(tap(['noun', 'egg']), true)).toBe('I have an egg.'); expect(lineOf(tap(['noun', 'milk']), true)).toBe('I have milk.')
    expect(lineOf(tap(['noun', 'hat'], ['place', 'arm'], ['friend', 'penguin']), true)).toMatch(/^I have a hat (on|in|under) my arm\. I go with the penguin\.$/)
  })
  it('자리 말은 이름씨가 있어야 붙고, 갈 수 없는 자리는 비운다', () => { expect(tap(['prep', 'on'])).toEqual({}); expect(canGo('under', 'back')).toBe(false); expect(tap(['noun', 'hat'], ['prep', 'on'], ['place', 'back'], ['prep', 'under'])).toEqual({ noun: 'hat', prep: 'under' }); expect(settled({ noun: 'hat', prep: 'on' }).prep).toBeUndefined() })
  it('지은 말을 다시 열면 같은 조각이고, 읽으면 하나도 버려지지 않는다', () => {
    const rows = [{ noun: 'hat', color: 'red', prep: 'on', place: 'head', friend: 'penguin' }, { noun: 'fish', size: 'big', prep: 'in', place: 'hand' }] as const, line = pieceLine(rows); expect(rowsOf(line, 2)).toEqual(rows); expect(read(line).lost).toEqual([])
  })
  it('어느 섬에서든 내놓는 조각은 배운 낱말뿐이고, 모두 정말 읽힌다', () => {
    for (const n of [1, 2, 3, 4, 5, 6]) {
      const words = upTo(n), set = new Set(words.map(w => w.toLowerCase())), t = trayOf(words, n, () => true)
      for (const w of [...t.colors, ...t.sizes, ...t.nouns, ...t.preps, ...t.places]) expect(set.has(w), `${n} ${w}`).toBe(true)
      for (const w of t.nouns) { const r = readSay(lineOf({ noun: w }, true), set); expect(r.lost, `${n} ${w}`).toEqual([]); expect(r.look.things[0].word).toBe(w); expect(nounKind(w)).toBeTruthy() }
    }
    expect(trayOf([], 0, () => true).nouns).toEqual([])
  })
})
describe('뜻을 가리지 않는다', () => {
  it('뜻 장면에서는 든 것을 내려놓고, 배우는 낱말과 겹치는 것도 내려놓는다', () => {
    setCraft('I have a red hat. I have a fish in my hand. red.', { words: [...known], pictureOf: w => `/x/${w}.webp` }); restCraft(restFor('do', 'run')); expect(craftNow().look.things.map(t => slotOf(t.at))).toEqual(['head'])
    restCraft(restFor('item', 'hat')); expect(craftNow().look.things).toEqual([]); restCraft(restFor('color', 'blue')); expect(craftNow().look.color).toBeUndefined(); restCraft([]); expect(craftNow().look.things).toHaveLength(2)
  })
})
describe('천의 색', () => {
  it('윗옷의 색은 천이고, 살갗은 천이 아니다', () => { for (const [w, c] of Object.entries(CAST)) { const [r, g, b] = c.top; expect(isCloth(r, g, b, c.top), w).toBe(true); expect(isCloth(r * 0.7, g * 0.7, b * 0.7, c.top), `${w} 그늘`).toBe(true) } expect(isCloth(250, 148, 160, [247, 176, 22])).toBe(false) })
})
describe('낱말 그림 오리기', () => {
  const card = (ground: number[], hole = false) => { const W = 40, q = new Uint8ClampedArray(W * W * 4); for (let i = 0; i < W * W; i++) { const x = i % W, y = (i / W) | 0, inside = x > 10 && x < 30 && y > 10 && y < 30, eye = hole && x > 18 && x < 22 && y > 18 && y < 22, c = inside && !eye ? [200, 40, 40] : ground; q.set([...c.slice(0, 3), c[3] ?? 255], i * 4) } return { q, at: (x: number, y: number) => q[(y * W + x) * 4 + 3], W } }
  it('칠해진 바탕은 걷고, 물건 안의 같은 색은 남긴다', () => { const c = card([252, 250, 246], true); expect(clearGround(c.q, c.W, c.W)).toBe(true); expect(c.at(2, 2)).toBe(0); expect(c.at(15, 15)).toBe(255); expect(c.at(20, 20)).toBe(255) })
  it('이미 투명한 그림은 건드리지 않는다', () => { const c = card([0, 0, 0, 0]); expect(clearGround(c.q, c.W, c.W)).toBe(false) })
})
