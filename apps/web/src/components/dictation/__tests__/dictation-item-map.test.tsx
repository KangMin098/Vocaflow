// apps/web/src/components/dictation/__tests__/dictation-item-map.test.tsx
// PC 받아쓰기 문항 지도 — 지난/지금/남은 상태 · 남은 수 · xl 에서만 보임.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { DictationItemMap } from '../DictationItemMap'

describe('받아쓰기 문항 지도', () => {
  it('지난 2 · 지금 1 · 남은 2, 지금 문항 맥락', () => {
    const out = renderToStaticMarkup(<DictationItemMap total={5} current={2} contexts={[null, null, 'Chapter 3', null, null]} />)
    expect(out.match(/data-state="done"/g)).toHaveLength(2)
    expect(out.match(/data-state="current"/g)).toHaveLength(1)
    expect(out.match(/data-state="todo"/g)).toHaveLength(2)
    expect(out).toContain('aria-current="step"')
    expect(out).toContain('지금: Chapter 3')
    expect(out).toContain('남은 문항 2개')
    expect(out).toContain('hidden xl:flex')
  })
})
