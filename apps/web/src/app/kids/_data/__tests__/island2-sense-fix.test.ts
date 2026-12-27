// apps/web/src/app/kids/_data/__tests__/island2-sense-fix.test.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { buildLetterIsland, letterIslandWord } from '@/lib/play-content/letter-island'
import { validatePlayBundle } from '../bundles'

const directory = resolve(process.cwd(), '../../scripts/play/bundle/dev-channel')
const read = (name: string) => readFileSync(resolve(directory, name))
const original = read('letter-island-release.manifest.json')
const candidate = read('letter-island-release.sense-fix.manifest.json')
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

describe('island 2 sense correction candidate', () => {
  it('preserves the previous candidate and changes only the identified meanings and alt text', () => {
    expect(hash(original)).toBe('5d39eacb9503dd96d4e13325a93234eca52e0fffa89e70a823ad9e28f561e815')
    expect(hash(candidate)).toBe('8a3beaac92283c129a940000539b26c1b6270c3fe29c76cb57c9967050dbeb23')
    const before = JSON.parse(original.toString('utf8'))
    const after = validatePlayBundle(JSON.parse(candidate.toString('utf8')))
    const count = { bat: 0, top: 0, altBat: 0, altTop: 0 }
    function correct(value: unknown): void {
      if (!value || typeof value !== 'object') return
      const object = value as Record<string, unknown>
      if (object.word === 'bat' && object.ko === '방망이') { object.ko = '박쥐'; count.bat++ }
      if (object.word === 'top' && object.ko === '꼭대기') { object.ko = '팽이'; count.top++ }
      if (typeof object.imageAlt === 'string') {
        if (object.imageAlt.includes('방망이')) { object.imageAlt = object.imageAlt.replaceAll('방망이', '박쥐'); count.altBat++ }
        if (object.imageAlt.includes('꼭대기')) { object.imageAlt = object.imageAlt.replaceAll('꼭대기', '팽이'); count.altTop++ }
      }
      for (const item of Object.values(object)) correct(item)
    }
    for (const course of before.courses.filter((item: { id: string }) => item.id.startsWith('i2-'))) correct(course)
    for (const quiz of before.quizzes.filter((item: { unitId: string }) => item.unitId.startsWith('i2-'))) correct(quiz)
    expect(count).toEqual({ bat: 12, top: 18, altBat: 5, altTop: 5 })
    expect(after).toEqual(before)
  })

  it('uses the corrected meanings in regenerated affected courses and quizzes', () => {
    expect(letterIslandWord('bat').ko).toBe('박쥐')
    expect(letterIslandWord('top').ko).toBe('팽이')
    const fixed = validatePlayBundle(JSON.parse(candidate.toString('utf8')))
    const generated = buildLetterIsland()
    for (const unitId of ['i2-l10-u1', 'i2-l10-u3']) {
      for (const course of generated.courses.filter(item => item.unitId === unitId)) {
        expect(fixed.courses.find(item => item.id === course.id), course.id).toEqual(course)
      }
      const quiz = generated.quizzes.find(item => item.unitId === unitId)
      expect(fixed.quizzes.find(item => item.unitId === unitId), unitId).toEqual(quiz)
    }
  })
})
