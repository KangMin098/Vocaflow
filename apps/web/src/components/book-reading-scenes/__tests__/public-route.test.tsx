// apps/web/src/components/book-reading-scenes/__tests__/public-route.test.tsx
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
const state = vi.hoisted(() => ({ signedIn: false, selected: '', databaseReads: 0, filters: [] as Array<[string, unknown]>, enrolled: false }))
const alice = '082c6916-c69d-4c80-bdd0-8e4015018799', scarlet = 'b7706416-107f-4758-9402-f90603c7310c'
const exact = { preview: '1', readingScene: '1', readerFixture: 'alice-gutenberg-11-ch1' }
vi.mock('next/navigation', () => ({ notFound: () => { throw Error('NOT_FOUND') }, redirect: (url: string) => { throw Error('REDIRECT:' + url) } }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({
  auth: { getUser: async () => ({ data: { user: state.signedIn ? { id: 'synthetic-reader-test' } : null } }) },
  from: () => { state.databaseReads++; return {
    select() { return this },
    eq(key: string, value: unknown) { state.filters.push([key, value]); if (key === 'id') state.selected = value as string; return this },
    async maybeSingle() { return { error: null, data: state.selected === 'b7706416-107f-4758-9402-f90603c7310c' ? { id: state.selected, title: 'A Study in Scarlet', author: 'Arthur Conan Doyle', word_count: 100, chapter_count: 1 } : null } },
  } },
}) }))
vi.mock('@/lib/seo/structured-data', () => ({ bookJsonLd: () => ({}) }))
vi.mock('@/lib/library/reader-queries', () => ({ listChapters: async () => [{ chapter_idx: 1 }], getChapterContent: async () => state.signedIn ? { chapter_idx: 1, content: 'PUBLISHED_SCARLET_CHAPTER' } : null }))
vi.mock('@/lib/library/resume-queries', () => ({ getResumeTarget: async () => state.enrolled ? { textId: 'owned-reader-text' } : null, isResumeUnavailable: () => false }))
vi.mock('@/lib/library/books/queries', () => ({ fetchBookChapterSets: async () => [], fetchBookComposerSets: async () => [] }))
vi.mock('@/lib/library/books/import-pending', () => ({ fetchChapterImportPendingSetIds: async () => new Set() }))
vi.mock('@/lib/library/vocab/queries', () => ({ fetchUserSubscriptions: async () => new Set() }))
vi.mock('@/app/(main)/library/books/[bookId]/UserPreviewClient', () => ({ UserPreviewClient: ({ initialContent, isLoggedIn, readingSceneOptIn }: { initialContent: { content: string } | null; isLoggedIn: boolean; readingSceneOptIn?: boolean }) => <main data-authenticated={isLoggedIn} data-scene-opt-in={!!readingSceneOptIn}>{initialContent?.content ?? 'NO_BODY'}</main> }))
vi.mock('@/components/book-reading-scenes/AliceFixturePreview', () => ({ default: () => <main data-fixture="alice">LOCAL_FIXTURE</main> }))
import Page, { generateMetadata } from '@/app/(main)/library/books/[bookId]/page'
beforeEach(() => { vi.stubEnv('NODE_ENV', 'development'); state.signedIn = false; state.enrolled = false; state.databaseReads = 0; state.filters = [] })
afterEach(() => { vi.unstubAllEnvs() })
describe('public book route fixture boundary and Scarlet body access', () => {
  it('branches only exact development Alice requests before DB/Auth and marks metadata noindex', async () => {
    expect(renderToStaticMarkup(await Page({ params: { bookId: alice }, searchParams: exact }))).toContain('LOCAL_FIXTURE')
    const metadata = await generateMetadata({ params: { bookId: alice }, searchParams: exact })
    expect(metadata.robots).toEqual({ index: false, follow: false })
    expect(state.databaseReads).toBe(0)
  })
  it('keeps archived Alice unavailable normally and in production even with the token', async () => {
    await expect(Page({ params: { bookId: alice }, searchParams: {} })).rejects.toThrow('NOT_FOUND')
    vi.stubEnv('NODE_ENV', 'production')
    await expect(Page({ params: { bookId: alice }, searchParams: exact })).rejects.toThrow('NOT_FOUND')
  })
  it('does not unlock logged-out Scarlet with any Alice fixture query', async () => {
    const html = renderToStaticMarkup(await Page({ params: { bookId: scarlet }, searchParams: exact }))
    expect(html).toContain('NO_BODY')
    expect(html).toContain('data-authenticated="false"')
    expect(html).not.toContain('LOCAL_FIXTURE')
    expect(state.filters).toContainEqual(['status', 'published'])
    expect(state.filters).toContainEqual(['copyright_safe_in_kr', true])
  })
  it('uses existing published Scarlet body for a valid session and preserves normal enrolled redirects', async () => {
    state.signedIn = true
    const html = renderToStaticMarkup(await Page({ params: { bookId: scarlet }, searchParams: { preview: '1', readingScene: '1' } }))
    expect(html).toContain('PUBLISHED_SCARLET_CHAPTER')
    expect(html).toContain('data-authenticated="true"')
    expect(html).toContain('data-scene-opt-in="true"')
    state.enrolled = true
    await expect(Page({ params: { bookId: scarlet }, searchParams: {} })).rejects.toThrow('REDIRECT:/text/owned-reader-text?mode=read')
  })
  it('passes opt-in only for exact development query and defaults off normally and in production', async () => {
    for (const query of [{ preview: '1' }, { preview: '1', readingScene: 'true' }]) {
      expect(renderToStaticMarkup(await Page({ params: { bookId: scarlet }, searchParams: query }))).toContain('data-scene-opt-in="false"')
    }
    vi.stubEnv('NODE_ENV', 'production')
    expect(renderToStaticMarkup(await Page({ params: { bookId: scarlet }, searchParams: { preview: '1', readingScene: '1' } }))).toContain('data-scene-opt-in="false"')
  })
})
