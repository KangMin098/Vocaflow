// apps/web/src/app/(marketing)/video/__tests__/link-target-44.test.tsx
// T-0459 — /video 카드 제목 링크와 /video/[id] 빵부스러기 「영상으로 보기」 링크는 44px 누름 영역을 가진다
//   (AGENTS 절대 금지: 44px 미만 터치 타겟). 실제 두 page.tsx + 실제 영상 카탈로그. 대역: ComponentVideo · next/image.
//   실제 높이 측정은 PC 1280/1440 하네스(output/claude-team/video-link-target-44)가 한다 — 여기서는 클래스 계약만.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/components/video/ComponentVideo', () => ({ ComponentVideo: () => null }))
vi.mock('next/image', () => ({ default: () => null }))

import { VIDEO_PUBLISHED, videosByKind } from '@/lib/video/catalog'
import VideoIndexPage from '../page'
import VideoDetailPage from '../[id]/page'

const first = Object.values(videosByKind()).flat()[0]
const tagFor = (html: string, href: string) => [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0]).filter((t) => t.includes(`href="${href}"`))

describe('영상 페이지 링크 누름 영역 (T-0459)', () => {
  it('카탈로그가 발행돼 있다(시험 전제)', () => {
    expect(VIDEO_PUBLISHED).toBe(true)
    expect(first).toBeTruthy()
  })
  it('/video — 모든 카드 제목 링크가 min-h-[44px]', () => {
    const html = renderToStaticMarkup(<VideoIndexPage />)
    const all = Object.values(videosByKind()).flat()
    expect(all.length).toBeGreaterThan(0)
    for (const v of all) {
      const tags = tagFor(html, `/video/${v.id}`)
      expect(tags.length).toBeGreaterThan(0)
      for (const t of tags) expect(t).toContain('min-h-[44px]')
    }
  })
  it('/video/[id] — 빵부스러기 「영상으로 보기」(href=/video) 링크가 min-h-[44px]', () => {
    const html = renderToStaticMarkup(<VideoDetailPage params={{ id: first.id }} />)
    const tags = tagFor(html, '/video')
    expect(tags.length).toBeGreaterThan(0)
    for (const t of tags) expect(t).toContain('min-h-[44px]')
  })
})
