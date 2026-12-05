// apps/web/src/lib/pd-comic/__tests__/kid-band-visibility.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

describe('pdComicVisibleToBand', () => {
  it('어린이 구간은 연령대 판정 kids·all 만', async () => {
    const { pdComicVisibleToBand } = await import('../queries')
    expect(pdComicVisibleToBand({ age_band: null }, 'preschool')).toBe(false)
    expect(pdComicVisibleToBand({ age_band: 'teen' }, 'elementary')).toBe(false)
    expect(pdComicVisibleToBand({ age_band: 'kids' }, 'elementary')).toBe(true)
    expect(pdComicVisibleToBand({ age_band: 'all' }, 'preschool')).toBe(true)
  })
  it('그 밖의 구간·미입장은 제한 없음', async () => {
    const { pdComicVisibleToBand } = await import('../queries')
    expect(pdComicVisibleToBand({ age_band: null }, 'middle')).toBe(true)
    expect(pdComicVisibleToBand({ age_band: 'adult' }, 'general')).toBe(true)
    expect(pdComicVisibleToBand({}, null)).toBe(true)
  })
})
