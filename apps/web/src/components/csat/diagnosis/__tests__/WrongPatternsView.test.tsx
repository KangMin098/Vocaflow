// apps/web/src/components/csat/diagnosis/__tests__/WrongPatternsView.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { buildWrongPatterns } from '@/lib/csat/patterns/wrong-patterns'

import { WrongPatternsView } from '../WrongPatternsView'

const S = '11111111-1111-4111-8111-111111111111'
const render = (fam: string | null) =>
  renderToStaticMarkup(
    <WrongPatternsView
      patterns={buildWrongPatterns([{ itemId: '2026#31', sessionId: S, typeId: 'R-BLANK', family: fam }, { itemId: '2026#32', sessionId: S, typeId: 'R-BLANK', family: fam }], [{ itemRef: '2026#31', typeId: 'R-BLANK', isCorrect: false, evidenceMatch: false }], '/csat/diagnosis')}
      typeName={() => '빈칸'}
      familyName={() => '단어 재활용'}
    />,
  )

describe('WrongPatternsView', () => {
  it('막대마다 숫자 글 · 다시 보기 링크', () => {
    const html = render('C1')
    expect(html).toContain('빈칸')
    expect(html).toContain('2개')
    expect(html).toContain('data-testid="pattern-top"')
    expect(html).toContain('1문항 중 1문항')
    expect(html).toContain('2번 고름 · 다시 1번')
    expect(html).toContain('이 패턴의 문항 다시 보기')
    expect(html).toContain(`?dx=${S}`)
  })
  it('계열 자료가 없으면 「자료 준비 중」', () => {
    expect(render(null)).toContain('자료 준비 중')
  })
})
