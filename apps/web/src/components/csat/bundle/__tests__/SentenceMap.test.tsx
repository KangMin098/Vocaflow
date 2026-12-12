// apps/web/src/components/csat/bundle/__tests__/SentenceMap.test.tsx
//
// 대조 지도 글자 — 번호는 「n번째」로 보이고, 머리에 유형 이름 · 첫 걸음 say 가 글로 선다(색 · 막대만으로 전하지 않는다).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SentenceMap } from '../SentenceMap'

describe('SentenceMap — 보이는 글자', () => {
  it('번호 옆 「n번째」 · 머리에 유형 이름과 첫 걸음 say', () => {
    const h = renderToStaticMarkup(<SentenceMap sentences={[10, 20]} label="짚을 문장" head={{ type: '빈칸 추론', say: '방향부터' }} testId="m" />)
    expect(h).toContain('data-testid="m-head"')
    expect(h).toContain('빈칸 추론')
    expect(h).toContain('첫 걸음 「방향부터」')
    expect(h).toContain('1번째')
    expect(h).toContain('2번째')
  })
  it('head 가 없으면 머리 글을 그리지 않는다', () => {
    const h = renderToStaticMarkup(<SentenceMap sentences={[10]} label="근거 자리" testId="m" />)
    expect(h).not.toContain('m-head')
    expect(h).toContain('1번째')
  })
})
