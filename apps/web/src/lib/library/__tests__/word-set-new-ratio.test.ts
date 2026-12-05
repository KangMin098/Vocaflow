// apps/web/src/lib/library/__tests__/word-set-new-ratio.test.ts
import { describe, expect, it } from 'vitest'
import { newWordRatio } from '../word-set-new-ratio'

describe('newWordRatio', () => {
  it('학습자 칸보다 높은 낱말의 비율', () => {
    expect(newWordRatio({ '3': 2, '5': 1, '7': 1 }, 4)).toBe(50)
    expect(newWordRatio({ '3': 3, '9': 1 }, 9)).toBe(0)
    expect(newWordRatio({ '8': 4 }, 0)).toBe(100)
  })
  it('셀 수 없으면 null', () => {
    expect(newWordRatio(null, 4)).toBeNull()
    expect(newWordRatio({ '3': 1 }, null)).toBeNull()
    expect(newWordRatio({}, 4)).toBeNull()
    expect(newWordRatio({ x: 3, '2': 0 }, 1)).toBeNull()
  })
})
