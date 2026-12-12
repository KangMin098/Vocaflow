// apps/web/src/lib/learner/__tests__/audience.test.ts
import { describe, expect, it } from 'vitest'
import { advanceGrade, audienceBandOf, bandOfGrade, gradeOfBirthYear, schoolYearOf, under14Of } from '../audience'

const NOW = new Date('2026-12-05T00:00:00Z')

describe('schoolYearOf', () => {
  it('KST 3월 1일 경계', () => {
    expect(schoolYearOf(new Date('2026-03-01T00:00:00+09:00'))).toBe(2026)
    expect(schoolYearOf(new Date('2026-02-28T23:59:59+09:00'))).toBe(2025)
    expect(schoolYearOf(new Date('2026-02-28T15:00:00Z'))).toBe(2026)
    expect(schoolYearOf(NOW)).toBe(2026)
  })
})

describe('gradeOfBirthYear', () => {
  it('학년 매핑', () => {
    expect(gradeOfBirthYear(2019, NOW)).toBe('e1')
    expect(gradeOfBirthYear(2014, NOW)).toBe('e6')
    expect(gradeOfBirthYear(2013, NOW)).toBe('m1')
    expect(gradeOfBirthYear(2011, NOW)).toBe('m3')
    expect(gradeOfBirthYear(2010, NOW)).toBe('h1')
    expect(gradeOfBirthYear(2008, NOW)).toBe('h3')
    expect(gradeOfBirthYear(2020, NOW)).toBe('preschool')
    expect(gradeOfBirthYear(2007, NOW)).toBeNull()
  })
  it('3월 1일 전후', () => {
    expect(gradeOfBirthYear(2019, new Date('2027-02-28T12:00:00+09:00'))).toBe('e1')
    expect(gradeOfBirthYear(2019, new Date('2027-03-01T00:00:00+09:00'))).toBe('e2')
  })
  it('범위 밖은 null', () => {
    expect(gradeOfBirthYear(1900, NOW)).toBeNull()
    expect(gradeOfBirthYear(2011.5, NOW)).toBeNull()
  })
})

describe('bandOfGrade · audienceBandOf', () => {
  it('학교급', () => {
    expect(bandOfGrade('e4')).toBe('elementary')
    expect(bandOfGrade('m1')).toBe('middle')
    expect(bandOfGrade('h3')).toBe('high')
    expect(bandOfGrade('n_su')).toBe('high')
  })
  it('학년 우선 · 출생 연도 · 없음', () => {
    expect(audienceBandOf({ schoolGrade: 'm2' }, NOW)).toBe('middle')
    expect(audienceBandOf({ birthYear: 2011 }, NOW)).toBe('middle')
    expect(audienceBandOf({ birthYear: 2000 }, NOW)).toBe('general')
    expect(audienceBandOf({ schoolGrade: 'h1', birthYear: 2000 }, NOW)).toBe('high')
    expect(audienceBandOf({}, NOW)).toBeNull()
    expect(audienceBandOf({ birthYear: 2022 }, NOW)).toBe('preschool')
  })
})

describe('under14Of', () => {
  it('출생 연도', () => {
    expect(under14Of({ birthYear: 2014 }, NOW)).toBe('yes')
    expect(under14Of({ birthYear: 2013 }, NOW)).toBe('yes')
    expect(under14Of({ birthYear: 2012 }, NOW)).toBe('maybe')
    expect(under14Of({ birthYear: 2011 }, NOW)).toBe('no')
  })
  it('학년만', () => {
    expect(under14Of({ schoolGrade: 'e3' }, NOW)).toBe('yes')
    expect(under14Of({ schoolGrade: 'm2' }, NOW)).toBe('maybe')
    expect(under14Of({ schoolGrade: 'm3' }, NOW)).toBe('no')
    expect(under14Of({ schoolGrade: 'n_su' }, NOW)).toBeNull()
    expect(under14Of({}, NOW)).toBeNull()
  })
  it('모순이면 출생 연도 우선', () => {
    expect(under14Of({ schoolGrade: 'e1', birthYear: 2000 }, NOW)).toBe('no')
  })
})

describe('advanceGrade', () => {
  const at = (s: string) => new Date(s)
  it('진급·학교급 전환·졸업', () => {
    expect(advanceGrade({ schoolGrade: 'e1', recordedAt: at('2026-04-01T00:00:00+09:00') }, at('2027-03-01T00:00:00+09:00'))).toEqual({ grade: 'e2', graduated: false })
    expect(advanceGrade({ schoolGrade: 'e1', recordedAt: at('2026-04-01T00:00:00+09:00') }, at('2027-02-28T00:00:00+09:00'))).toEqual({ grade: 'e1', graduated: false })
    expect(advanceGrade({ schoolGrade: 'e6', recordedAt: at('2026-04-01') }, at('2027-04-01'))).toEqual({ grade: 'm1', graduated: false })
    expect(advanceGrade({ schoolGrade: 'm3', recordedAt: at('2026-04-01') }, at('2027-04-01'))).toEqual({ grade: 'h1', graduated: false })
    expect(advanceGrade({ schoolGrade: 'h3', recordedAt: at('2026-04-01') }, at('2027-04-01'))).toEqual({ grade: null, graduated: true })
    expect(advanceGrade({ schoolGrade: 'n_su', recordedAt: at('2024-04-01') }, NOW)).toEqual({ grade: 'n_su', graduated: false })
  })
  it('두 해 건너뜀 · 시계 어긋남', () => {
    expect(advanceGrade({ schoolGrade: 'e5', recordedAt: at('2024-04-01') }, NOW)).toEqual({ grade: 'm1', graduated: false })
    expect(advanceGrade({ schoolGrade: 'm2', recordedAt: at('2028-04-01') }, NOW)).toEqual({ grade: 'm2', graduated: false })
  })
})
