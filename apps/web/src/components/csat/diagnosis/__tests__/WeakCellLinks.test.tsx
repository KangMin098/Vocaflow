// apps/web/src/components/csat/diagnosis/__tests__/WeakCellLinks.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { WeakCellLinks } from '../WeakCellLinks'

describe('WeakCellLinks', () => {
  it('칸마다 글로 맞힌 수와 링크', () => {
    const html = renderToStaticMarkup(<WeakCellLinks cells={[{ typeId: 'R-BLANK', answered: 6, correct: 2, wrongWithScreen: 3, href: '/csat/diagnosis?tab=records&view=wrong&type=R-BLANK', items: [{ href: '/csat/item/2026-31?dx=x', label: '2026 수능 31번' }] }]} name={() => '빈칸'} />)
    expect(html).toContain('빈칸')
    expect(html).toContain('6문항 중 2 맞음')
    expect(html).toContain('type=R-BLANK')
    expect(html).toContain('href="/csat/item/2026-31?dx=x"')
    expect(html).toContain('2026 수능 31번 다시 보기')
  })
  it('칸이 없으면 그리지 않는다', () => {
    expect(renderToStaticMarkup(<WeakCellLinks cells={[]} name={(x) => x} />)).toBe('')
  })
})
