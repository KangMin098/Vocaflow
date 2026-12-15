// apps/web/src/components/learner/__tests__/vs-previous-line.test.tsx
// 완료 화면 「지난번 대비」 — 이전 기록 없으면 숨김, 있으면 두 막대 · 증감 · 스크린리더 문장.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

let prev: number | null = null
vi.mock('@/lib/scores/previous-score', async (orig) => ({
  ...(await orig<typeof import('@/lib/scores/previous-score')>()),
  usePreviousAccuracy: () => prev,
}))

import { VsPreviousLine } from '../VsPreviousLine'

describe('VsPreviousLine', () => {
  it('이전 기록이 없으면 아무것도 그리지 않는다', () => {
    prev = null
    expect(renderToStaticMarkup(<VsPreviousLine module="flashcard" accuracy={80} />)).toBe('')
  })
  it('오름: +증감 · 두 막대 폭 · 스크린리더 문장', () => {
    prev = 60
    const out = renderToStaticMarkup(<VsPreviousLine module="flashcard" accuracy={85} />)
    expect(out).toContain('data-completion-vs-previous="up"')
    expect(out).toContain('+25')
    // 첫 그림은 0 에서 시작한다(마운트 뒤 차오름)
    expect(out.match(/width:0%/g)).toHaveLength(2)
    expect(out).toContain('지난번 60퍼센트, 이번 85퍼센트')
  })
  it('내림: 안내는 downHint 가 있을 때만', () => {
    prev = 90
    expect(renderToStaticMarkup(<VsPreviousLine module="spellforge" accuracy={70} />)).not.toContain('한 번 더')
    expect(renderToStaticMarkup(<VsPreviousLine module="spellforge" accuracy={70} downHint="한 번 더 써 보세요" />)).toContain('한 번 더 써 보세요')
  })
  it('판정 0건(null)이면 숨긴다', () => {
    prev = 50
    expect(renderToStaticMarkup(<VsPreviousLine module="flashcard" accuracy={null} />)).toBe('')
  })
})

describe('VsPreviousLine since', () => {
  it('since 가 주어져도 같은 비교를 그린다(세션 시작 기준)', () => {
    prev = 70
    const out = renderToStaticMarkup(<VsPreviousLine module="dictation" accuracy={80} since="2026-12-16T00:00:00Z" />)
    expect(out).toContain('+10')
  })
})
