// apps/web/src/components/csat/theater/__tests__/ApplyNextLink.test.tsx
//
// 적용 링크 — 처음 판단 뒤에는 서버가 고른 문항으로(phase=transfer · src=이 문항), 적용 · 재확인 문항에서는 원 문항으로 돌아간다.
// 같은 유형에서 고른 문항을 「같은 원리」 라고 부르지 않는다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }))

import { ApplyNextLink } from '../ContrastPanel'

const next = { slug: '2024-34', label: '2024 수능 34번', kind: 'type' as const }

describe('ApplyNextLink', () => {
  it('처음 판단 뒤 — 적용 진입 주소에 phase · src · 이어 갈 문맥을 싣는다', () => {
    const html = renderToStaticMarkup(<ApplyNextLink phase="practice" next={next} selfSlug="2026-34" srcSlug={null} carry="&from=map" />)
    expect(html).toContain('href="/csat/item/2024-34?phase=transfer&amp;src=2026-34&amp;from=map"')
    expect(html).toContain('같은 유형의 다른 문항에 써 보기')
    expect(html).not.toContain('같은 원리')
    expect(html).toContain('data-kind="type"')
  })

  it('검수된 비교 쌍이면 같은 원리가 걸린 문항이라고 말한다', () => {
    const html = renderToStaticMarkup(<ApplyNextLink phase="practice" next={{ ...next, kind: 'pair' }} selfSlug="2026-34" srcSlug={null} carry="" />)
    expect(html).toContain('같은 원리가 걸린 문항에 써 보기')
    expect(html).toContain('href="/csat/item/2024-34?phase=transfer&amp;src=2026-34"')
  })

  it('권할 문항이 없으면 아무것도 그리지 않는다', () => {
    expect(renderToStaticMarkup(<ApplyNextLink phase="practice" next={null} selfSlug="2026-34" srcSlug={null} carry="" />)).toBe('')
  })

  it('적용 · 재확인 문항에서는 원 문항으로 돌아가는 링크만', () => {
    const html = renderToStaticMarkup(<ApplyNextLink phase="transfer" next={next} selfSlug="2024-34" srcSlug="2026-34" carry="&from=map" />)
    expect(html).toContain('href="/csat/item/2026-34?from=map"')
    expect(html).not.toContain('phase=transfer')
    expect(renderToStaticMarkup(<ApplyNextLink phase="delayed" next={null} selfSlug="2024-34" srcSlug="2026-34" carry="" />)).toContain('href="/csat/item/2026-34"')
  })
})
