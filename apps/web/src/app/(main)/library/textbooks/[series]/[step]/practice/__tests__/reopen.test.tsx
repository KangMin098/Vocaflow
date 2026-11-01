// apps/web/src/app/(main)/library/textbooks/[series]/[step]/practice/__tests__/reopen.test.tsx
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  loader: vi.fn(), gate: vi.fn(), bridge: vi.fn(),
  notFound: vi.fn(() => { throw new Error('CONTROLLED_NOT_FOUND') }),
}))
vi.mock('next/navigation', () => ({ notFound: h.notFound }))
vi.mock('next/link', () => ({ default: ({ children, href, ...props }: { children: ReactNode; href: string }) => <a {...props} href={href} data-framework-link="next">{children}</a> }))
vi.mock('@/lib/learner/dcp-actions', () => ({ fetchTextbookPracticeItems: h.loader }))
vi.mock('@/lib/textbook/publish-gate', () => ({
  loadPublishGate: h.gate,
  stateOf: (g: { failed: boolean; published: Set<number> }, n: number) => g.failed ? 'unknown' : g.published.has(n) ? 'published' : 'unpublished',
  canShow: (s: string) => s === 'published',
}))
vi.mock('@/components/practice/TextbookPracticeBridge', () => ({
  TextbookPracticeBridge: (props: Record<string, unknown>) => { h.bridge(props); return <div data-testid="controlled-bridge" /> },
}))

import Page from '../page'
import { RETURN_PARAM } from '@/lib/auth/redirect'

const URL = '/library/textbooks/vocab/2/practice'
const unavailable = () => ({ items: [], unavailable: true, signedOut: false, scope: null, ownerId: null })
const page = (series = 'vocab', step = '2') => Page({ params: Promise.resolve({ series, step }) })
function anchors(node: ReactNode): Array<ReactElement<{ href?: string; className?: string; children?: ReactNode }>> {
  return Children.toArray(node).flatMap(child => {
    if (!isValidElement<{ href?: string; className?: string; children?: ReactNode }>(child)) return []
    return [...(child.type === 'a' ? [child] : []), ...anchors(child.props.children)]
  })
}

beforeEach(() => {
  h.loader.mockReset().mockResolvedValue(unavailable())
  h.gate.mockReset().mockResolvedValue({ published: new Set([2]), failed: false })
  h.bridge.mockClear(); h.notFound.mockClear()
})

describe('textbook practice same-material native reopen', () => {
  it('unavailable uses a native anchor and canonical numeric step after gate/loader', async () => {
    const tree = await page('vocab', '02')
    const retry = anchors(tree).find(x => x.props.href === URL)
    expect(retry?.type).toBe('a')
    expect(retry?.props.className).toContain('min-h-[44px]')
    expect(renderToStaticMarkup(tree)).toContain('교재 서가로')
    expect(h.gate).toHaveBeenCalledWith('vocab')
    expect(h.loader).toHaveBeenCalledOnce()
    expect(h.loader.mock.calls[0]?.[0]).toMatchObject({ series: 'vocab', step: 2 })
    expect(h.gate.mock.invocationCallOrder[0]).toBeLessThan(h.loader.mock.invocationCallOrder[0]!)
  })

  it('signed out takes precedence over unavailable and keeps canonical login return', async () => {
    h.loader.mockResolvedValue({ ...unavailable(), signedOut: true })
    const tree = await page('vocab', '02')
    expect(anchors(tree)).toHaveLength(0)
    expect(renderToStaticMarkup(tree)).toContain(`/login?${RETURN_PARAM}=${encodeURIComponent(URL)}`)
    expect(renderToStaticMarkup(tree)).toContain('로그인하고 풀기')
  })

  it('genuine successful empty inventory offers shelf without retry or login', async () => {
    h.loader.mockResolvedValue({ ...unavailable(), unavailable: false, ownerId: 'controlled-owner' })
    const tree = await page()
    expect(anchors(tree)).toHaveLength(0)
    const html = renderToStaticMarkup(tree)
    expect(html).toContain('이 계단에는 아직 연습 문항이 없어요')
    expect(html).not.toContain('/login?')
    expect(h.bridge).not.toHaveBeenCalled()
  })

  it('success dispatches unchanged items/owner/scope to the existing Bridge', async () => {
    const items = [{ id: 'controlled-order', type: 'order', paragraphIdx: 0, payload: { presented: ['A.', 'B.', 'C.'] } }]
    h.loader.mockResolvedValue({ items, unavailable: false, signedOut: false, scope: 'legacy_v_level', ownerId: 'controlled-owner' })
    const tree = await page()
    expect(anchors(tree)).toHaveLength(0)
    renderToStaticMarkup(tree)
    expect(h.bridge).toHaveBeenCalledWith(expect.objectContaining({ items, ownerId: 'controlled-owner', scope: 'legacy_v_level', backHref: '/library/textbooks/vocab/2', reopenHref: URL }))
  })

  it.each([['unknown-series', '2'], ['vocab', 'not-a-number'], ['vocab', '999']])('invalid %s/%s stays 404 before publication/load', async (series, step) => {
    await expect(page(series, step)).rejects.toThrow('CONTROLLED_NOT_FOUND')
    expect(h.gate).not.toHaveBeenCalled(); expect(h.loader).not.toHaveBeenCalled()
  })

  it.each([{ published: new Set<number>(), failed: false }, { published: new Set([2]), failed: true }])('unpublished or unknown gate stays 404 before loader', async gate => {
    h.gate.mockResolvedValue(gate)
    await expect(page()).rejects.toThrow('CONTROLLED_NOT_FOUND')
    expect(h.loader).not.toHaveBeenCalled()
  })

  it('a later request repeats gate/loader and leaves repeated failure recoverable', async () => {
    const first = await page()
    expect(anchors(first).some(a => a.props.href === URL)).toBe(true)
    expect(h.loader).toHaveBeenCalledTimes(1)
    const later = await page()
    expect(anchors(later).some(a => a.props.href === URL)).toBe(true)
    expect(h.gate).toHaveBeenCalledTimes(2); expect(h.loader).toHaveBeenCalledTimes(2)
  })
})
