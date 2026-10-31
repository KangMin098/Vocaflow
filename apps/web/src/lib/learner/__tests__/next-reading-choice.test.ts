// apps/web/src/lib/learner/__tests__/next-reading-choice.test.ts
import { describe, expect, it } from 'vitest'

import { articleNextPracticeChoice, NEXT_READING_CHOICE, parseArticlePracticeChoiceMode } from '../next-reading-choice'

const A = '267ef969-2a3a-4dc9-b6b7-a85246df543f'

describe('다른 기사 연습 선택 문맥', () => {
  it('현재 글 한 개의 검증된 UUID만 선택 문맥으로 만든다', () => {
    expect(parseArticlePracticeChoiceMode('available', A.toUpperCase())).toEqual({ kind: 'available', excludeArticleId: A })
    const next = articleNextPracticeChoice(A.toUpperCase())
    const href = new URL(next.href, 'https://fixture.test')
    expect(href.pathname).toBe('/library/scripts')
    expect([...href.searchParams]).toEqual([['practice', 'available'], ['exclude', A]])
    expect(next.label).toBe('연습 있는 다른 글 고르기')
  })
  it.each([
    [undefined, A], ['all', A], ['AVAILABLE', A], [['available'], A], [['available', 'available'], A],
    ['available', undefined], ['available', [A]], ['available', [A, A]], ['available', ''],
    ['available', 'invalid'], ['available', ` ${A}`], ['available', `${A}&series=news`], ['available', 'https://outside.test'],
  ])('반복·누락·형식 오류는 일반 서가로 읽는다(%j / %j)', (practice, exclude) => {
    expect(parseArticlePracticeChoiceMode(practice, exclude)).toBeUndefined()
  })
  it('일반 선택 상수와 유효하지 않은 개발 자료의 기본 동작을 유지한다', () => {
    expect(NEXT_READING_CHOICE).toEqual({ href: '/library/scripts', label: '다른 글 살펴보기' })
    expect(articleNextPracticeChoice('dev-article')).toBe(NEXT_READING_CHOICE)
  })
})
