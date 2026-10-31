// apps/web/src/components/csat/theater/__tests__/AnalysisOverview-return.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { V3PairView } from '@/lib/csat/inquiry/labels'
import { AnalysisOverview } from '../AnalysisOverview'

vi.mock('@/components/csat/lecture/LectureStage', () => ({ useLecture: () => null }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('../ItemPaper', () => ({ ItemPaper: () => null }))

const pair: V3PairView = {
  pairId: 'A/B?part=1&side=2', kind: 'same_structure', focus: 'Compare the claim scope.',
  otherSlug: 'M2706-38', otherLabel: 'Comparison B', mappings: [], shared: [], differences: [],
  principle: null, limitation: 'These two items only.',
}
const base: Parameters<typeof AnalysisOverview>[0] = {
  itemId: '2026#38', version: 1, title: 'Question A', typeName: null, disclosed: true,
  inquiry: null, support: null, blocks: [], pairs: [pair], skeleton: null,
  paper: { catalog: { items: [], types: [], exams: {}, papers: {}, anchored: [] }, examId: '2026', no: 38 },
  source: null, onSource: () => {}, onReveal: async () => true, revealPending: false, revealFailed: false,
  onDetail: () => {}, steps: [], cursor: 0, onPlay: () => {}, onStep: () => {}, interrupted: false,
}
const render = (props: Partial<typeof base> = {}) => renderToStaticMarkup(<AnalysisOverview {...base} {...props} />)
const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map(m => m[1].replace(/&amp;/g, '&'))

describe('AnalysisOverview comparison return context', () => {
  it('renders the existing validated comparison-return link and forwards its carried map context', () => {
    const carry = '&from=map&map_task=r.central_meaning&map_goal=7&map_av=4'
    const returnHref = `/csat/item/2026-38?scene=compare&pair=${encodeURIComponent(pair.pairId)}${carry}`
    const html = render({ currentSlug: 'M2706-38', carry, returnTo: { href: returnHref, label: 'Question A' } })
    const links = hrefs(html)
    expect(links).toContain(returnHref)
    expect(html).toContain('data-testid="overview-compare-return"')
    expect(html).toContain('Question A로 돌아가기')
    const outgoing = links.find(href => new URL(href, 'http://fixture').searchParams.has('back'))!
    const url = new URL(outgoing, 'http://fixture')
    expect(url.searchParams.get('back')).toBe('M2706-38')
    expect(url.searchParams.get('pair')).toBe(pair.pairId)
    expect(url.searchParams.get('map_goal')).toBe('7')
    expect(url.searchParams.get('map_av')).toBe('4')
  })
  it('does not expose comparison content or navigation before disclosure', () => {
    const html = render({ disclosed: false, currentSlug: '2026-38', carry: '&from=map', returnTo: { href: '/csat/item/2026-38?scene=compare', label: 'Question A' } })
    expect(html).not.toContain('overview-compare-return')
    expect(html).not.toContain('M2706-38')
    expect(html).not.toContain('Compare the claim scope.')
    expect(hrefs(html)).toEqual([])
  })
  it('keeps old callers without navigation context general and without a return link', () => {
    const html = render()
    expect(html).not.toContain('overview-compare-return')
    const links = hrefs(html)
    expect(links).toHaveLength(1)
    const url = new URL(links[0], 'http://fixture')
    expect(url.searchParams.get('pair')).toBe(pair.pairId)
    expect(url.searchParams.has('from')).toBe(false)
    expect(url.searchParams.has('back')).toBe(false)
  })
})
