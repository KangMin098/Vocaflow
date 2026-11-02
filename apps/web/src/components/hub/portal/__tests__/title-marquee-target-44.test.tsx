// apps/web/src/components/hub/portal/__tests__/title-marquee-target-44.test.tsx
// T-0466 — 허브 「새로 들어온 고전 제목」 흐름의 책 제목 링크는 44px 누름 영역을 가진다(AGENTS 절대 금지: 44px 미만 터치 타겟).
//   실측(PC 1280/1440 · 앱 CSS): base 37px → 44px. 여기서는 실제 TitleMarquee 의 클래스 계약만 본다. 대역: 분석 track.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/analytics/client', () => ({ track: () => {} }))

import { TitleMarquee } from '../TitleMarquee'

const books = ['Pride and Prejudice', 'Moby-Dick', 'Dracula'].map((title, i) => ({ id: `b${i}`, title }))

describe('TitleMarquee 제목 링크 누름 영역 (T-0466)', () => {
  it('모든 제목 링크(복제 흐름 포함)가 inline-flex min-h-[44px]', () => {
    const html = renderToStaticMarkup(<TitleMarquee books={books as never} />)
    const links = [...html.matchAll(/<a [^>]*href="\/library\/books\/[^"]+"[^>]*>/g)].map((m) => m[0])
    expect(links.length).toBe(books.length * 2)
    for (const a of links) {
      expect(a).toContain('min-h-[44px]')
      expect(a).toContain('inline-flex')
    }
  })
  it('복제 흐름은 Tab 에서 빠진다(기존)', () => {
    const html = renderToStaticMarkup(<TitleMarquee books={books as never} />)
    expect(html.match(/tabindex="-1"/g)?.length).toBe(books.length)
  })
})
