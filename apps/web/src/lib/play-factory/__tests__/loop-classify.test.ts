// apps/web/src/lib/play-factory/__tests__/loop-classify.test.ts
import { describe, expect, it } from 'vitest'

import { classifyBookLoop, matchesLoopFilter, parsePlayLoop, repeatedFrame } from '../loop-classify'

const pages = (...t: string[]) => t.map((text) => ({ text }))

describe('classifyBookLoop', () => {
  it('수 낱말·How many·셀 것 → find_count, 섬 1', () => {
    const r = classifyBookLoop({ title: 'How Many?', pages: pages('Two cats sit.', 'Three dogs run.', 'How many birds?', 'Five birds!') })
    expect(r).toMatchObject({ kind: 'find_count', lowest_island: 1, status: 'draft' })
    expect(r.signals).toEqual(expect.arrayContaining(['how_many:2', 'countable:3']))
  })
  it('모양·같다/다르다·반복 머리말 → sort_pattern, 섬 2', () => {
    const r = classifyBookLoop({ title: 'Cube Cat, Cone Cat', pages: [
      { text: 'I am a cube cat.', alt: 'a cat shaped like a cube' }, { text: 'I am a cone cat.', alt: 'cone' }, { text: 'I am a sphere cat.' }, { text: 'Same or different?' },
    ] })
    expect(r.kind).toBe('sort_pattern')
    expect(r.lowest_island).toBe(2)
    expect(r.signals.some((s) => s.startsWith('frame:i am a'))).toBe(true)
  })
  it('크기·길이·차례 → compare_order, 섬 3', () => {
    const r = classifyBookLoop({ title: 'Long and Short', pages: pages('The snake is long.', 'The worm is short.', 'The giraffe is tall.', 'The mouse is small.') })
    expect(r).toMatchObject({ kind: 'compare_order', lowest_island: 3 })
  })
  it('견주기 — 서수 서사·세 쪽뿐인 형용사는 판정하지 않는다(W4 새 표본)', () => {
    const r = classifyBookLoop({ title: 'The cooking game', pages: pages('First, we make a fire.', 'I will get in first.', 'Rabbit got in the pot first.', 'A big pot.', 'The long grass.', 'A small hole.') })
    expect(r.kind).toBeNull()
    expect(r.signals).toContain('compare_pages:3')
  })
  it('신호가 모자라면 kind null', () => {
    const r = classifyBookLoop({ title: 'A Day', pages: pages('The sun is up.', 'We play.') })
    expect(r).toEqual({ kind: null, lowest_island: null, signals: [], status: 'draft' })
  })
  it('결정적 — 같은 입력은 같은 출력, 동점은 낮은 섬', () => {
    const input = { title: 'x', pages: pages('two big cats', 'three small dogs', 'how many?') }
    expect(classifyBookLoop(input)).toEqual(classifyBookLoop(input))
    // find_count: 2 + 2 + 2 = 6 / compare_order: 2 → find_count
    expect(classifyBookLoop(input).kind).toBe('find_count')
    const tie = classifyBookLoop({ title: 'x', pages: pages('same different shape', 'big small long') })
    expect(tie.kind).toBe('sort_pattern')
  })
})

describe('repeatedFrame', () => {
  it('세 쪽 이상 같은 머리말만', () => {
    expect(repeatedFrame(['I can see a cat', 'I can see a dog'])).toBeNull()
    expect(repeatedFrame(['I can see a cat', 'I can see a dog', 'I can see you'])).toEqual({ frame: 'i can see', pages: 3 })
  })
})

describe('parsePlayLoop · matchesLoopFilter', () => {
  it('모양 검증', () => {
    expect(parsePlayLoop(null)).toBeNull()
    expect(parsePlayLoop({ kind: 'find_count', status: 'confirmed', signals: ['a', 1] })).toEqual({ kind: 'find_count', lowest_island: 1, signals: ['a'], status: 'confirmed' })
    expect(parsePlayLoop({ kind: 'nope' })).toMatchObject({ kind: null, status: 'draft' })
  })
  it('필터', () => {
    const d = parsePlayLoop({ kind: 'sort_pattern', status: 'draft' })
    const c = parsePlayLoop({ kind: 'find_count', status: 'confirmed' })
    expect(matchesLoopFilter(d, {})).toBe(true)
    expect(matchesLoopFilter(d, { loop: 'sort_pattern' })).toBe(true)
    expect(matchesLoopFilter(d, { loop: 'confirmed' })).toBe(false)
    expect(matchesLoopFilter(c, { loop: 'confirmed', island: 1 })).toBe(true)
    expect(matchesLoopFilter(c, { island: 2 })).toBe(false)
    expect(matchesLoopFilter(null, { loop: 'none' })).toBe(true)
    expect(matchesLoopFilter(c, { loop: 'none' })).toBe(false)
  })
})
