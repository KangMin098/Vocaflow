// apps/web/src/lib/learner/__tests__/act6-round4-defects.test.ts
// act6 4차 걷기 결함 R4-1 · N3 중등 375 · #16 남은 한 줄 회귀.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { bookShelfCefr } from '../hub-book-pick'

const src = (p: string) => readFileSync(resolve(__dirname, '../../..', p), 'utf8')

describe('R4-1 허브 수준 표기 = 서재 표기', () => {
  it('cefr_band 를 cefr_level 보다 먼저 쓴다(BookGridCard 와 같은 규칙)', () => {
    expect(bookShelfCefr({ cefr_band: 'A1', cefr_level: 'B1' })).toBe('A1')
    expect(bookShelfCefr({ cefr_band: null, cefr_level: 'A2' })).toBe('A2')
    expect(bookShelfCefr({ cefr_band: null, cefr_level: null })).toBeNull()
  })
  it('허브 조회가 cefr_band 를 함께 읽는다', () => {
    expect(src('lib/learner/hub-portal-query.ts')).toMatch(/select\('[^']*cefr_band[^']*'\)/)
    expect(src('components/library/browse/BookGridCard.tsx')).toContain('book.cefr_band ?? book.cefr_level')
  })
})

describe('N3 중등 375 첫 화면', () => {
  it('좁은 화면에서 분류 버튼을 한 줄로 묶고 스포트라이트를 줄인다', () => {
    const css = src('components/library/books/book-discovery.css')
    const narrow = css.slice(css.indexOf('@media (max-width: 700px)'))
    expect(narrow).toContain('min-height: min(360px, 46svh)')
    expect(narrow).toMatch(/\.book-discovery-categories \{ flex-wrap: nowrap;[^}]*overflow-x: auto/)
  })
})

describe('#16 /start 글 확인 줄', () => {
  it('「준비 중」 없이 아래 칸 글로 확인한다고 말한다', () => {
    const s = src('components/start/StartFlow.tsx')
    expect(s).not.toContain('글은 준비 중이라')
    expect(s).toContain('칸 글이 아직 없어 V${excerpt.level} 글로 확인해요')
  })
})
