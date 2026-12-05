// apps/web/src/lib/curriculum/__tests__/excerpt.test.ts
import { describe, expect, it } from 'vitest'
import { cutExcerpt, markExcerpt, tokenize } from '../excerpt'

describe('cutExcerpt', () => {
  it('문장 끝을 지켜 자른다', () => {
    const body = 'One two three. Four five six. Seven eight nine ten.'
    expect(cutExcerpt(body, 6)).toBe('One two three. Four five six.')
  })
  it('빈 본문은 빈 문자열', () => {
    expect(cutExcerpt('   ')).toBe('')
  })
  it('첫 문장이 아주 길면 낱말 수로 자른다', () => {
    const body = Array.from({ length: 30 }, (_, i) => `w${'a'.repeat(i % 3 + 1)}`).join(' ') + '.'
    expect(cutExcerpt(body, 10).endsWith('…')).toBe(true)
  })
})

describe('markExcerpt', () => {
  it('사전 칸 ≤ 그 칸이면 아는 낱말, 사전에 없으면 표시 없음', () => {
    const dict = new Map([
      ['the', 0],
      ['cat', 1],
      ['abeyance', 9],
    ])
    const r = markExcerpt(5, 't', tokenize('The cat, Zork, abeyance.'), dict)
    expect(r.tokens.filter((t) => t.state === 'known').map((t) => t.text)).toEqual(['The', 'cat'])
    expect(r.tokens.filter((t) => t.state === 'new').map((t) => t.text)).toEqual(['abeyance'])
    expect(r.knownPct).toBe(67)
    expect(r.tokens.map((t) => t.text).join('')).toBe('The cat, Zork, abeyance.')
  })
  it('셀 낱말이 없으면 null', () => {
    expect(markExcerpt(3, 't', tokenize('Zork!'), new Map()).knownPct).toBeNull()
  })
})
