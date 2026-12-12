// apps/web/src/components/csat/browse/__tests__/TypeClue.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { getCriteria } from '@/lib/csat/method/ledger'

import { ExploreFlow, TypeClue, firstClue } from '../TypeClue'

describe('풀이 전 유형별 관찰 대상', () => {
  it('중심 내용은 범위·관점, 순서는 선행 조건, 삽입은 양쪽 연결을 가르친다', () => {
    const center = renderToStaticMarkup(<TypeClue typeId="R-GIST" />)
    const order = renderToStaticMarkup(<TypeClue typeId="R-ORDER" />)
    const insert = renderToStaticMarkup(<TypeClue typeId="R-INSERT" />)
    expect(center).toContain('선지의 범위')
    expect(center).toContain('필자의 관점')
    expect(order).toContain('지시어·연결어')
    expect(order).toContain(getCriteria('R-ORDER')!.entry)
    expect(insert).toContain('앞 문장')
    expect(insert).toContain('뒤 문장')
    expect(insert).toContain(getCriteria('R-INSERT')!.entry)
    for (const text of [center, order, insert]) expect(text).not.toMatch(/정답은|[①②③④⑤]|\d번째 문장/)
  })
  it('들머리 한 줄은 원장에서 읽고, 유형을 모르면 손으로 적은 문장을 두지 않는다', () => {
    expect(firstClue('R-GRAMMAR').hint).toBe(getCriteria('R-GRAMMAR')!.entry)
    expect(firstClue(null).hint).toBeNull()
  })
  it('진입 흐름은 본문과 같은 7단계를 안내하고 근거 선택은 먼저 풀기에 속한다', () => {
    const html = renderToStaticMarkup(<ExploreFlow />)
    const steps = [...html.matchAll(/<li[^>]*data-step="([^"]+)"[^>]*>(.*?)<\/li>/g)]
    expect(steps.map(step => step[1])).toEqual(['judge', 'miss', 'contrast', 'criterion', 'apply', 'recheck', 'summary'])
    expect(steps.map(step => step[2].replace(/<[^>]+>/g, ''))).toEqual(['1먼저 풀기답·근거 선택', '2놓친 곳', '3오답 대조', '4풀이 기준', '5새 문항 적용', '6재확인', '7얻은 것'])
    expect(html).toContain('7단계 미리보기')
    expect(html).not.toMatch(/aria-current|data-state="(?:now|done)"/)
  })
})
