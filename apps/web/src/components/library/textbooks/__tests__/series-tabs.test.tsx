// apps/web/src/components/library/textbooks/__tests__/series-tabs.test.tsx
//
// **학습자가 보는 코너 표지판이 사실을 말하는가.**
//
// ── 이 파일이 잡는 사고 (실측 2026-09-23 · DD-76) ───────────────────
// 이 표지판은 시리즈마다 「인쇄본 준비 중」을 붙일지를 **카탈로그 상수**(`status: 'draft'`)로
// 정했다. 그 상수는 시리즈를 정의한 날의 값이라 **찍은 뒤에도 안 바뀐다**:
//
//   · 어휘 6권 · 구문 6권이 2026-09-06 에 조판돼 `textbook_volume_renders` 에
//     `status='published'` 로 들어갔고, DD-73 이 그 목차까지 구웠다.
//   · 그런데 이 공개 화면은 그 뒤로 **17일 동안** 두 서가에 「인쇄본 준비 중」을 찍었다.
//   · 타입·린트·기존 렌더 회귀 어느 것도 안 잡았다 — **읽을 회귀가 없었다.**
//
// 그래서 여기서 잠그는 것은 하나다: 이 배지의 근거는 **상수가 아니라 구워진 목차**다.

import { readFileSync } from 'node:fs'

import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'

import { SeriesTabs } from '../SeriesTabs'
import { seriesHasContents } from '@/lib/textbook/volume-contents'

const html = () => renderToString(<SeriesTabs current="reading" />)

describe('시리즈 표지판', () => {
  it('낸 권이 있는 시리즈마다 자기 서가로 가는 길이 있다 — 있는 것을 못 찾으면 없는 것과 같다', () => {
    const h = html()
    for (const s of SERIES_CATALOG) {
      if (s.intent === 'retired' || !seriesHasContents(s.id)) continue
      expect(h, `${s.brand} 로 가는 길이 없다`).toContain(`/library/textbooks/${s.id}`)
      expect(h).toContain(s.brand)
    }
  })

  it('낸 권이 없는 시리즈는 표지판에 오르지 않는다 — 「준비 중」이 쏟아지지 않는다', () => {
    const h = html()
    const printable = SERIES_CATALOG.filter((s) => s.intent !== 'retired' && seriesHasContents(s.id))
    for (const s of SERIES_CATALOG) {
      if (s.intent === 'retired' || seriesHasContents(s.id) || s.id === 'reading') continue
      expect(h, `${s.brand} 는 낸 권이 없는데 표지판에 있다`).not.toContain(`href="/library/textbooks/${s.id}"`)
    }
    // 독해는 구워져 있으니 현재 코너여도 배지가 없다.
    expect(h.split('인쇄본 준비 중').length - 1).toBe(0)
    expect(h.split('aria-label="교재 시리즈"').length - 1).toBe(1)
    expect(h.match(/href="\/library\/textbooks\//g)?.length).toBe(printable.length)
    expect(printable.length, '구워진 시리즈가 하나도 없다 — 이 검사가 아무것도 안 지킨다').toBeGreaterThan(0)
  })

  it('주소로 직접 들어온 미발행 코너는 자기 칸과 「인쇄본 준비 중」을 남긴다', () => {
    const unbaked = SERIES_CATALOG.find((s) => s.intent !== 'retired' && !seriesHasContents(s.id))
    if (!unbaked) return
    const h = renderToString(<SeriesTabs current={unbaked.id} />)
    expect(h).toContain(`/library/textbooks/${unbaked.id}`)
    expect(h.split('인쇄본 준비 중').length - 1).toBe(1)
  })

  it('카탈로그 상수로 배지를 정하지 않는다 — 그 상수는 찍은 뒤에도 안 바뀐다', () => {
    // 소스 대조: 이 화면이 다시 상수를 읽기 시작하면 위 검사는 **표본이 우연히 맞는 동안**
    // 통과한다. 근거 자체를 잠근다.
    const src = new URL('../SeriesTabs.tsx', import.meta.url)
    const text = readFileSync(src, 'utf8')
    expect(text).toContain('seriesHasContents(s.id)')
    expect(text).not.toContain("s.status === 'draft'")
  })
})
