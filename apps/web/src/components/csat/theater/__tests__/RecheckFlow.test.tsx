// apps/web/src/components/csat/theater/__tests__/RecheckFlow.test.tsx
// 재확인 흐름 점 셋 — 정적 렌더로 모양 · 글자 · 빈 단계를 잰다
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { RecheckFlow } from '../RecheckFlow'

describe('RecheckFlow', () => {
  it('맞음/틀림을 모양과 글자로, 없는 단계는 빈 점 + 아직', () => {
    const html = renderToStaticMarkup(<RecheckFlow flow={{ first: false, apply: null, recheck: true }} />)
    const states = [...html.matchAll(/data-state="(\w+)"/g)].map((m) => m[1])
    expect(states).toEqual(['wrong', 'none', 'right'])
    expect(html).toContain('aria-label="처음 틀림 · 적용 아직 · 재확인 맞음"')
    const text = html.replace(/<[^>]+>/g, '|').split('|').filter(Boolean)
    expect(text).toEqual(['처음 → 적용 → 재확인', '✕', '처음', '틀림', '적용', '아직', '○', '재확인', '맞음'])
  })
})
