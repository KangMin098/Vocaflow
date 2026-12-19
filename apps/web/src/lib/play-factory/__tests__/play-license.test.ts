// apps/web/src/lib/play-factory/__tests__/play-license.test.ts
import { describe, expect, it } from 'vitest'
import { normalizeCcBy, playLicenseOk } from '../play-license'
import { rightsOk } from '../kid-judge'

describe('play-license — CC BY 표기 변형만 같은 라이선스로 본다', () => {
  it.each([
    ['CC BY 4.0', 'CC BY 4.0'],
    ['CC-BY-4.0', 'CC BY 4.0'],
    ['cc-by-4.0', 'CC BY 4.0'],
    ['CC BY-4.0', 'CC BY 4.0'],
    [' CC BY 3.0 ', 'CC BY 3.0'],
    ['CC-BY-2.5', 'CC BY 2.5'],
  ])('%s → %s', (raw, norm) => {
    expect(normalizeCcBy(raw)).toBe(norm)
    expect(playLicenseOk(raw)).toBe(true)
    expect(rightsOk(raw)).toBe(true)
  })

  it.each([
    'CC-BY-NC-4.0', 'CC BY-NC 4.0', 'CC-BY-ND-4.0', 'CC BY-NC-SA 4.0', 'CC-BY-SA-4.0', 'CC BY-SA 3.0',
    'CC0', 'Public Domain', 'All rights reserved', 'CC BY', 'CC BY 4.0 NC', '', null, undefined,
  ])('%s 는 막는다', (raw) => {
    expect(normalizeCcBy(raw)).toBeNull()
    expect(playLicenseOk(raw)).toBe(false)
    expect(rightsOk(raw ?? null)).toBe(false)
  })
})
