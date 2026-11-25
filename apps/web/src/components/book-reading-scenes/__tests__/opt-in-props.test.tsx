// apps/web/src/components/book-reading-scenes/__tests__/opt-in-props.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
vi.mock('next/navigation', () => ({ useRouter: () => ({ push() {}, refresh() {} }) }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => { throw Error('UNEXPECTED_CLIENT_READ') } }))
vi.mock('@/components/library/reader/BookContentReader', () => ({ BookContentReader: ({ readingSceneOptIn, localFixture }: { readingSceneOptIn?: boolean; localFixture?: boolean }) => <div data-scene-opt-in={!!readingSceneOptIn} data-local-fixture={!!localFixture} /> }))
vi.mock('@/components/book-reading-scenes/alice-fixture-loader', () => ({ readAliceFixture: async () => ({ chapter: { chapter_idx: 1, chapter_title: 'Fixture', content: 'Fixture', word_count: 1, paragraph_offsets: [0], sentence_offsets: [0] }, chapters: [] }) }))
import { UserPreviewClient } from '@/app/(main)/library/books/[bookId]/UserPreviewClient'
import AliceFixturePreview from '../AliceFixturePreview'

const props = {
  bookId: 'test-book', title: 'Test book', author: null, cefrLevel: null, cefrBand: null, bookVLevel: null,
  vLevelCentroid: null, cefrjLevel: null, cefrjConfidence: null, fleschKincaidGrade: null,
  fleschReadingEase: null, lemmaCoveragePct: null, totalWordCount: 0, readingMinutes: 0,
  chapters: [], initialContent: null, chapterSets: [], subscribedIds: [], isLoggedIn: false,
}
describe('reading scene prop compatibility', () => {
  it('forwards explicit server opt-in through the real preview client', () => {
    expect(renderToStaticMarkup(<UserPreviewClient {...props} readingSceneOptIn />)).toContain('data-scene-opt-in="true"')
  })
  it('defaults existing preview callers to off without a search-param hook', () => {
    expect(renderToStaticMarkup(<UserPreviewClient {...props} />)).toContain('data-scene-opt-in="false"')
  })
  it('passes true explicitly from the guarded Alice fixture component', async () => {
    const html = renderToStaticMarkup(await AliceFixturePreview({ query: { preview: '1', readingScene: '1', readerFixture: 'alice-gutenberg-11-ch1' } }))
    expect(html).toContain('data-scene-opt-in="true"')
    expect(html).toContain('data-local-fixture="true"')
  })
})
