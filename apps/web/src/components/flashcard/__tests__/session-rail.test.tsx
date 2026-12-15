// apps/web/src/components/flashcard/__tests__/session-rail.test.tsx
// PC 플래시카드 세션 양옆 보조 영역 — 진행 수치 · 판정 분포 · xl 에서만 보임.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SessionProgressRail, SessionRatingsRail } from '../SessionRail'

describe('플래시카드 세션 레일', () => {
  it('진행: 현재/전체 · 남은 장수 · progressbar 값', () => {
    const out = renderToStaticMarkup(<SessionProgressRail current={3} total={10} />)
    expect(out).toContain('남은 카드 7장')
    expect(out).toContain('aria-valuenow="3"')
    expect(out).toContain('width:30%')
    expect(out).toContain('hidden xl:flex')
  })

  it('판정: 0건이면 안내, 있으면 4개 판정 수', () => {
    const empty = renderToStaticMarkup(<SessionRatingsRail counts={{ again: 0, hard: 0, good: 0, easy: 0 }} />)
    expect(empty).toContain('첫 카드를 판정하면')
    const out = renderToStaticMarkup(<SessionRatingsRail counts={{ again: 1, hard: 2, good: 4, easy: 0 }} />)
    for (const l of ['다시', '어려움', '좋음', '쉬움']) expect(out).toContain(l)
    expect(out).not.toContain('첫 카드를 판정하면')
  })
})
