// apps/web/src/components/kids/papercut/motion/stamp/__tests__/orders.test.ts
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { letterIslandWord } from '@/lib/play-content/letter-island'
import { limit, prints, StampRound } from '../orders'

it('코스와 같은 낱말·그림·녹음을 쓰고 첫소리가 같은 보기끼리 묶지 않는다', () => {
  for (const p of prints.flat()) {
    const original = letterIslandWord(p.word)
    expect(original.audio).toBe(p.audio)
    const src = '/kids/media/letter-island/words-0' + (1 + Math.floor(p.cell / 16)) + '.webp'
    expect(original.picture).toMatchObject({ src, x: p.cell % 4, y: Math.floor(p.cell % 16 / 4) })
    for (const url of [src, p.audio, '/kids/media/letters/letter-' + p.letter.toLowerCase() + '.wav']) {
      expect(existsSync(join(process.cwd(), 'public', url))).toBe(true)
    }
    expect(p.word[0].toUpperCase()).toBe(p.letter)
  }
})

it('다 듣기 전·중복 선택은 무효, 같은 말로 다시 듣고 도움 뒤 정답은 첫 시도가 아니다', () => {
  const r = new StampRound(() => .45)
  for (let i = 0; i < limit; i++) {
    const word = r.target
    const correct = r.pair.indexOf(word)
    expect(r.choose(correct)).toBeNull()
    r.heard = true
    if (i % 4 === 3) expect(r.choose(1 - correct)).toBeNull()
    const attempt = r.choose(i % 4 === 3 ? correct : 1 - correct)!
    expect(attempt.firstTry).toBe(i % 4 === 0)
    expect(attempt.hinted).toBe(i % 4 >= 2)
    expect(attempt.ask.tests).toEqual([word.letter])
    if (i % 4 !== 3) expect(r.target).toBe(word)
  }
  expect(r.done).toBe(true)
  r.heard = true
  expect(r.choose(0)).toBeNull()
})

it('왼쪽 고정·앞 글자 고정은 우연 수준이고 아홉 낱말 모두 정답에 나온다', () => {
  let seed = 8192
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const seen = new Set<string>()
  let left = 0, earlier = 0
  for (let i = 0; i < 20000; i++) {
    const r = new StampRound(random)
    const [a, b] = r.pair
    if (a.letter === b.letter) throw Error('same contrast')
    seen.add(r.target.word)
    if (a === r.target) left++
    if ((a.letter < b.letter ? a : b) === r.target) earlier++
  }
  console.info('왼쪽 / 알파벳 앞쪽', left, earlier)
  expect(seen.size).toBe(9)
  for (const count of [left, earlier]) expect(Math.abs(count / 20000 - .5)).toBeLessThan(.015)
})
