// apps/web/src/lib/library/__tests__/band-shelf-catalog.test.ts
// 학습자 서재 기본 목록의 구간 서가(지시함 ⑩-2).

import { describe, expect, it } from 'vitest'

import { readLearnerAudienceBand, shelveForBand } from '../band-shelf-catalog'

const items = [
  { id: 'k', age: 'kids' },
  { id: 't', age: 'teen' },
  { id: 'a', age: 'all' },
  { id: 'd', age: 'adult' },
  { id: 'n', age: null },
]
const ids = (xs: Array<{ id: string; shelf_hidden?: boolean }>) => xs.map((x) => `${x.id}${x.shelf_hidden ? '*' : ''}`)

describe('shelveForBand', () => {
  it('구간을 모르면 그대로', () => {
    expect(ids(shelveForBand(null, items, (x) => x.age))).toEqual(['k', 't', 'a', 'd', 'n'])
  })
  it('고등: kids 는 검색용으로만(shelf_hidden) · adult 제외', () => {
    expect(ids(shelveForBand('high', items, (x) => x.age))).toEqual(['k*', 't', 'a', 'n'])
  })
  it('일반: kids 검색용 · adult 포함', () => {
    expect(ids(shelveForBand('general', items, (x) => x.age))).toEqual(['k*', 't', 'a', 'd', 'n'])
  })
  it('초등: kids·all 만, 미판정 제외', () => {
    expect(ids(shelveForBand('elementary', items, (x) => x.age))).toEqual(['k', 'a'])
  })
  it('중등: adult 만 제외, 순서 유지', () => {
    expect(ids(shelveForBand('middle', items, (x) => x.age))).toEqual(['k', 't', 'a', 'n'])
  })
})

describe('readLearnerAudienceBand', () => {
  const client = (user: { id: string } | null, band: unknown, error: unknown = null) =>
    ({
      auth: { getUser: async () => ({ data: { user } }) },
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { audience_band: band }, error }) }) }),
      }),
    }) as never

  it('비로그인 → null', async () => {
    expect(await readLearnerAudienceBand(client(null, 'high'))).toBeNull()
  })
  it('구간 값을 읽는다', async () => {
    expect(await readLearnerAudienceBand(client({ id: 'u' }, 'high'))).toBe('high')
  })
  it('알 수 없는 값·오류 → null', async () => {
    expect(await readLearnerAudienceBand(client({ id: 'u' }, 'adult'))).toBeNull()
    expect(await readLearnerAudienceBand(client({ id: 'u' }, 'high', { message: 'x' }))).toBeNull()
  })
})
