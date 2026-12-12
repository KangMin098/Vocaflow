// apps/web/src/lib/curriculum/__tests__/excerpt.test.ts
import { describe, expect, it } from 'vitest'
import { cutExcerpt, markExcerpt, pickExcerpt, tokenize } from '../excerpt'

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

describe('pickExcerpt', () => {
  const easy = Array.from({ length: 12 }, () => 'the cat sat on a mat.').join(' ')
  const dict = new Map<string, number>([
    ['the', 0], ['cat', 1], ['sat', 1], ['on', 0], ['a', 0], ['mat', 1], ['zebra', 9],
  ])
  it('새 낱말이 1~3개이고 커버리지가 93~97% 인 창을 고른다', () => {
    const body = easy + ' The zebra sat on a mat. A zebra sat. ' + easy
    const r = pickExcerpt(3, [{ title: 'd', body }], dict)!
    const nNew = r.tokens.filter((t) => t.state === 'new').length
    expect(nNew).toBe(2)
    expect(r.knownPct).toBeGreaterThanOrEqual(93)
    expect(r.knownPct).toBeLessThanOrEqual(97)
  })
  it('맞는 창이 없으면 가장 가까운 창을 실제 % 로', () => {
    const r = pickExcerpt(3, [{ title: 'd', body: easy }], dict)!
    expect(r.knownPct).toBe(100)
  })
  it('문서가 없으면 null', () => {
    expect(pickExcerpt(3, [], dict)).toBeNull()
  })
})
