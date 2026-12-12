// apps/web/src/lib/admin/__tests__/users-list-math.test.ts
import { describe, expect, it } from 'vitest'

import { cleanSearch, isDiagnosed, parseBand, parsePage, usersHref } from '../users-list-math'

describe('users-list-math', () => {
  it('?band 는 허용 목록만 받고 나머지는 전체(null)', () => {
    expect(parseBand('middle')).toBe('middle')
    expect(parseBand(['high', 'x'])).toBe('high')
    expect(parseBand('adult')).toBeNull()
    expect(parseBand(undefined)).toBeNull()
  })
  it('쪽 번호는 1 이상의 정수만', () => {
    expect(parsePage('3')).toBe(3)
    expect(parsePage('0')).toBe(1)
    expect(parsePage('x')).toBe(1)
  })
  it('검색어에서 필터 예약 문자를 빼고 2자 미만이면 null', () => {
    expect(cleanSearch('a,b)(%')).toBe('a b')
    expect(cleanSearch('x')).toBeNull()
    expect(cleanSearch(undefined)).toBeNull()
  })
  it('진단 여부 = 진단 시각 있음 또는 칸 > 0', () => {
    expect(isDiagnosed({ v_level_diagnosed_at: null, current_v_level: 0 })).toBe(false)
    expect(isDiagnosed({ v_level_diagnosed_at: null, current_v_level: null })).toBe(false)
    expect(isDiagnosed({ v_level_diagnosed_at: null, current_v_level: 3 })).toBe(true)
    expect(isDiagnosed({ v_level_diagnosed_at: '2026-12-01T00:00:00Z', current_v_level: 0 })).toBe(true)
  })
  it('주소 조립', () => {
    expect(usersHref({})).toBe('/admin/users')
    expect(usersHref({ band: 'high', q: 'ab', page: 2 })).toBe('/admin/users?band=high&q=ab&page=2')
  })
})
