// apps/web/src/components/textviewer/__tests__/TextHubContent-aria-prohibited.test.tsx
// R0 a11y Cycle 3: axe `aria-prohibited-attr` on /text — the loading skeleton was a role-less
// <div aria-label>. A generic element may not be named, so every div/span carrying aria-label
// must declare a role that permits naming.
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
const state = vi.hoisted(() => ({ isLoading: true }))
vi.mock('@/hooks/useTexts', () => ({ useTexts: () => ({ texts: [], isLoading: state.isLoading, error: null, stats: { total: 0, conquered: 0, inProgress: 0, notStarted: 0 }, continueText: null }) }))
vi.mock('@/hooks/useSubscribedSets', () => ({ useSubscribedSets: () => ({ sets: [] }) }))
vi.mock('@/hooks/useUserVLevel', () => ({ useUserVLevel: () => null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => '/text' }))
import { TextHubContent } from '../TextHubContent'

const PROHIBITED_ROLES = new Set(['presentation', 'none', 'generic'])

function genericNamedTags(html: string): string[] {
  const tags = html.match(/<(div|span|p)\b[^>]*>/g) ?? []
  return tags.filter((tag) => {
    if (!/\saria-label(ledby)?=/.test(tag)) return false
    const role = tag.match(/\srole="([^"]+)"/)?.[1]
    return !role || PROHIBITED_ROLES.has(role)
  })
}

describe('/text hub has no aria-label on generic elements', () => {
  it('loading skeleton', () => {
    state.isLoading = true
    const html = renderToString(<TextHubContent />)
    expect(html).toContain('aria-busy="true"')
    expect(genericNamedTags(html)).toEqual([])
  })
  it('first-use view', () => {
    state.isLoading = false
    expect(genericNamedTags(renderToString(<TextHubContent />))).toEqual([])
  })
})
