// apps/web/src/lib/articles/__tests__/article-preview-recovery.test.tsx
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  createClient: vi.fn(),
  getUser: vi.fn(),
  vocab: vi.fn(),
  redirect: vi.fn((path: string): never => { throw new Error(`NEXT_REDIRECT:${path}`) }),
  eligible: true,
  lookupError: null as Error | null,
  queries: [] as { table: string; filters: [string, unknown][] }[],
  article: {
    id: 'public-a', title: 'Selected public article', author: null,
    content: 'The selected public article remains available.', source: 'nasa',
    source_url: 'https://example.test/article', feed_label: null, published_at: null,
    word_count: 60, reading_minutes: 1, cefr_level: 'B1', article_v_level: null,
    license_class: 'public_domain',
  },
}))

// The actual async page, eligibility query, Auth boundary and action calls execute.
// React's request cache is supplied by Next in production; here calls stay isolated.
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  cache: <T,>(fn: T) => fn,
}))
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }))
vi.mock('@/lib/articles/start-learning', () => ({ startArticleLearning: mocks.start }))
vi.mock('@/lib/library/article-vocab', () => ({ fetchArticleVocabPreview: mocks.vocab }))

import Resolve from '@/app/(main)/library/scripts/[bookId]/page'

type PreviewProps = { a: typeof mocks.article; isLoggedIn: boolean }
interface QueryDouble {
  select(): QueryDouble
  eq(key: string, value: unknown): QueryDouble
  neq(): QueryDouble
  limit(): Promise<{ data: [] }>
  maybeSingle(): Promise<{ data: typeof mocks.article | null }>
}
const resolve = () => Resolve({ params: { bookId: 'public-a' } })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.eligible = true
  mocks.lookupError = null
  mocks.queries = []
  mocks.getUser.mockResolvedValue({ data: { user: { id: 'fixture-user' } } })
  mocks.vocab.mockResolvedValue(null)
  mocks.start.mockResolvedValue({ ok: false, error: 'controlled failure' })
  mocks.createClient.mockResolvedValue({
    auth: { getUser: mocks.getUser },
    from: (table: string) => {
      const entry = { table, filters: [] as [string, unknown][] }
      mocks.queries.push(entry)
      const query: QueryDouble = {
        select: () => query,
        eq: (key: string, value: unknown) => { entry.filters.push([key, value]); return query },
        neq: () => query,
        // Fixture V-Level is null, so the existing next-up query ends at limit.
        limit: async () => ({ data: [] }),
        maybeSingle: async () => {
          if (mocks.lookupError) throw mocks.lookupError
          expect(table).toBe('library_articles')
          expect(entry.filters).toEqual([
            ['id', 'public-a'], ['status', 'published'], ['copyright_safe_in_kr', true],
          ])
          return { data: mocks.eligible ? mocks.article : null }
        },
      }
      return query
    },
  })
})

describe('article resolver learning-start recovery', () => {
  it('keeps the selected eligible preview after the action rejects', async () => {
    mocks.start.mockRejectedValue(new Error('subscription failed after possible partial save'))
    const view = await resolve() as ReactElement<PreviewProps>
    expect(view.props.a).toEqual(mocks.article)
    expect(view.props.isLoggedIn).toBe(true)
    expect(mocks.start).toHaveBeenCalledTimes(1)
    expect(mocks.start).toHaveBeenCalledWith('public-a')
    expect(mocks.getUser).toHaveBeenCalledTimes(1)
    expect(mocks.redirect).not.toHaveBeenCalled()
  })

  it('also catches a synchronous learning-start throw without retrying', async () => {
    mocks.start.mockImplementation(() => { throw new Error('synchronous action throw') })
    const view = await resolve() as ReactElement<PreviewProps>
    expect(view.props.a.id).toBe('public-a')
    expect(mocks.start).toHaveBeenCalledTimes(1)
  })

  it('allows the existing returned-failure preview', async () => {
    const view = await resolve() as ReactElement<PreviewProps>
    expect(view.props.a.id).toBe('public-a')
    expect(mocks.start).toHaveBeenCalledTimes(1)
  })

  it('does not swallow the framework redirect after successful start', async () => {
    mocks.start.mockResolvedValue({ ok: true, textId: 'actual-text' })
    await expect(resolve()).rejects.toThrow('NEXT_REDIRECT:/text/actual-text?mode=read')
    expect(mocks.redirect).toHaveBeenCalledTimes(1)
    expect(mocks.redirect).toHaveBeenCalledWith('/text/actual-text?mode=read')
    expect(mocks.vocab).not.toHaveBeenCalled()
  })

  it('keeps repeated action failure recoverable, one call per resolver entry', async () => {
    mocks.start.mockRejectedValue(new Error('persistent failure'))
    const first = await resolve() as ReactElement<PreviewProps>
    const second = await resolve() as ReactElement<PreviewProps>
    expect(first.props.a.id).toBe('public-a')
    expect(second.props.a.id).toBe('public-a')
    expect(mocks.start).toHaveBeenCalledTimes(2)
  })

  it('keeps the public preview with identity unavailable on an Auth lookup rejection, without the action', async () => {
    // T-0422: a rejected identity read is not "signed out" and not an error boundary — the eligible public
    // preview stays, the guest login CTA is replaced by the identity-unavailable notice, and learning never starts.
    mocks.getUser.mockRejectedValue(new Error('Auth unavailable'))
    const view = await resolve() as ReactElement<PreviewProps & { identityUnavailable?: boolean }>
    expect(view.props.a).toEqual(mocks.article)
    expect(view.props.isLoggedIn).toBe(false)
    expect(view.props.identityUnavailable).toBe(true)
    expect(mocks.getUser).toHaveBeenCalledTimes(1)
    expect(mocks.start).not.toHaveBeenCalled()
    expect(mocks.redirect).not.toHaveBeenCalled()
    // the public vocab preview is part of the public page and is allowed
    expect(mocks.vocab).toHaveBeenCalledTimes(1)
    expect(mocks.vocab).toHaveBeenCalledWith(expect.anything(), 'public-a')
  })

  it('does not convert an article lookup error into a preview', async () => {
    // T-0418: a lookup failure renders the in-page unavailable view (not a preview,
    // not the book redirect, not an error-boundary throw) and touches nothing else.
    mocks.lookupError = new Error('article query failed')
    const view = await resolve() as ReactElement<{ id?: string; a?: unknown }>
    expect(view.props.id).toBe('public-a')
    expect(view.props.a).toBeUndefined()
    expect(mocks.redirect).not.toHaveBeenCalled()
    expect(mocks.getUser).not.toHaveBeenCalled()
    expect(mocks.start).not.toHaveBeenCalled()
    expect(mocks.vocab).not.toHaveBeenCalled()
  })

  it('keeps missing/private/ineligible articles on the existing book fallback', async () => {
    mocks.eligible = false
    await expect(resolve()).rejects.toThrow('NEXT_REDIRECT:/library/books/public-a')
    expect(mocks.getUser).not.toHaveBeenCalled()
    expect(mocks.start).not.toHaveBeenCalled()
    expect(mocks.vocab).not.toHaveBeenCalled()
  })

  it('tells a signed-in learner the start failed and offers one reopen link (J02 dead-end)', async () => {
    const view = await resolve() as ReactElement<PreviewProps & { startFailed?: boolean }>
    expect(view.props.startFailed).toBe(true)
    const html = renderToStaticMarkup(view)
    expect(html).toContain('data-testid="article-start-failed"')
    expect(html.match(/data-testid="article-start-retry"/g)?.length).toBe(1)
    expect(html).toContain('href="/library/scripts/public-a"')
    expect(html).toContain('min-h-[44px]')
  })

  it('does not show the start-failure notice to guests or identity-unavailable viewers', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } })
    const guest = await resolve() as ReactElement<PreviewProps & { startFailed?: boolean }>
    expect(guest.props.startFailed).toBe(false)
    expect(renderToStaticMarkup(guest)).not.toContain('article-start-failed')
  })

  it('preserves anonymous public preview without trying the learning action', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } })
    const view = await resolve() as ReactElement<PreviewProps>
    expect(view.props.a.id).toBe('public-a')
    expect(view.props.isLoggedIn).toBe(false)
    expect(mocks.start).not.toHaveBeenCalled()
  })
})
