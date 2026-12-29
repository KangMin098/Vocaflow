// apps/web/src/components/kids/papercut/motion/day/__tests__/print-pictures.test.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import original from '@/lib/play-content/reviewed-phonics-pictures.generated.json'
import additions from '@/lib/play-content/reviewed-phonics-pictures-r34.generated.json'
import diagrams from '@/lib/play-content/reviewed-phonics-pictures-r36.generated.json'
import feltBlanks from '@/lib/play-content/reviewed-phonics-pictures-r58.generated.json'
import { reviewedPhonicsBinding, reviewedPhonicsWordPicture } from '@/lib/play-content/reviewed-phonics-pictures'
import { courseGame } from '../course-game'
import { pictureFrame } from '../course-pictures'
import { printedEdge } from '../../stamp/press'

it('첫 글자·끝 글자 인쇄 위치는 49일의 목표와 다른 보기 양쪽에서 도장과 같다', () => {
  const counts = { first: 0, last: 0 }
  for (const course of buildLetterIsland().courses) {
    const game = courseGame(course, true)
    if (game?.kind !== 'Stamp') continue
    const { edge, pairs } = game.lesson
    counts[edge]++
    for (const p of pairs.flat()) {
      const parts = printedEdge(p.word, edge)
      expect(parts.join('')).toBe(p.word)
      expect(parts[1].toUpperCase()).toBe(p.letter)
      expect(parts[edge === 'first' ? 0 : 2]).toBe('')
    }
  }
  expect(counts).toEqual({ first: 46, last: 3 })
})

it('음원과 코스 원본은 유지하고 승인된 한 장 그림은 자르지 않는다', () => {
  const seen: string[] = []
  for (const c of buildPhonicsIsland().courses) {
    const game = courseGame(c, true)
    if (game?.kind !== 'Mill') continue
    const change = c.activities.find(a => a.kind === 'word-change')!
    for (const piece of game.lesson.flat()) {
      const item = [change.from, change.target].find(w => w.word === piece.word)!
      expect(piece.audio).toBe(item.audio)
      if (!piece.single) continue
      seen.push(piece.word)
      const binding = reviewedPhonicsBinding(piece.word)!
      expect(item.picture).toEqual(binding.original)
      expect(binding.meanings).toContain(item.ko)
      expect(piece.sheet).toBe(binding.picture.src)
      const data = readFileSync(join(process.cwd(), 'public', piece.sheet!))
      // r43 뒤 대응표는 원본 해시를 적지 않는다 — 적힌 곳만 대조한다(파일은 위에서 읽혀야 한다).
      if ('source_sha256' in binding) expect(createHash('sha256').update(data).digest('hex')).toBe(binding.source_sha256)
      expect(pictureFrame(piece, 512, 512)).toEqual([0, 0, 512, 512])
    }
  }
  expect(seen.sort()).toEqual(['cook', 'dark', 'fail', 'pick', 'ring', 'ring', 'shop', 'sick', 'sing', 'sing'])
  expect(pictureFrame({ cell: 21 }, 1024, 1024)).toEqual([256, 256, 256, 256])
})

it('끝 e의 그림 자료를 검증해도 별도 소리로 출제하지 않는다', () => {
  const courses = buildPhonicsIsland().courses
  for (const word of ['line', 'same']) {
    const course = courses.find(c => c.activities.some(a => a.kind === 'word-change' && a.target.word === word))!
    const change = course.activities.find(a => a.kind === 'word-change')!
    const item = reviewedPhonicsWordPicture(change.target)
    // 뒤에 온 묶음이 이긴다(런타임과 같다) — 54차부터 line 은 r58 펠트 그림
    const binding = ([...original, ...additions, ...diagrams, ...feltBlanks] as { word: string; meanings: string[]; original: unknown; picture: { src: string }; source_sha256?: string }[]).filter(b => b.word === word).at(-1)!
    expect(change.target.picture).toEqual(binding.original)
    expect(binding.meanings).toContain(change.target.ko)
    expect(item.picture).toEqual(binding.picture)
    expect(item.audio).toBe(change.target.audio)
    const data = readFileSync(join(process.cwd(), 'public', binding.picture.src))
    if (binding.source_sha256) expect(createHash('sha256').update(data).digest('hex')).toBe(binding.source_sha256)
    else expect(data.length).toBeGreaterThan(0)
    expect(courseGame(course, true)).toBeNull()
  }
})
