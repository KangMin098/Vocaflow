// apps/web/src/lib/learner/__tests__/act6-walk-defects.test.ts
// act6 독립 걷기 결함 #10 · #12 · #13 · #14 회귀.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { hubSections } from '../hub-sections'
import { readingLabSourceLine } from '../../reading-lab/label'

const src = (p: string) => readFileSync(resolve(__dirname, '../../..', p), 'utf8')

describe('act6 #14 hub 띠', () => {
  it('로그인 학습자에게는 홍보 띠와 새 고전 알약을 숨긴다', () => {
    expect(hubSections('u1')).toEqual({ newestPromo: false, marketing: false })
    expect(hubSections(null)).toEqual({ newestPromo: true, marketing: true })
  })
})

describe('act6 #13 구문독해 글 수 범위', () => {
  it('칸까지 누적 범위를 밝힌다', () => {
    expect(readingLabSourceLine(4, false, 66)).toBe('V1~V4 누적 발행 글 66편에서 가져온 문장')
    expect(readingLabSourceLine(4, true, 66)).toContain('내 칸 V1~V4 누적')
    expect(readingLabSourceLine(1, false, 3)).toContain('V1 칸 발행 글')
  })
})

describe('act6 #12 · #10 정적 가드', () => {
  it('끊기 단추 상자 자체가 44px', () => {
    const s = src('components/reading-lab/ReadingLabBoard.tsx')
    expect(s).toContain('h-11 min-w-[44px]')
    expect(s).not.toContain('min-w-[22px]')
  })
  it('좁은 화면에서 선반 화살표를 숨긴다(가로 넘침 24px)', () => {
    const css = src('components/library/books/book-discovery.css')
    const mobile = css.slice(css.indexOf('@media (max-width: 700px)'))
    expect(mobile).toMatch(/\.book-shelf-rail__arrow \{ display: none; \}/)
  })
})
