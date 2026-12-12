// apps/web/src/app/(main)/library/books/[bookId]/__tests__/book-source-metadata.test.tsx
// The real detail page, preview client and reader render public metadata; all data boundaries are isolated.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium, type Browser } from '@playwright/test'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import tailwindConfig from '../../../../../../../tailwind.config'

const h = vi.hoisted(() => ({ bookId: 'b1', sourceUrl: null as string | null, license: null as string | null, curationMetadata: null as unknown, contentUnavailable: false }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push() {}, refresh() {} }),
  usePathname: () => '/library/books/b1',
  redirect: () => { throw new Error('UNEXPECTED_REDIRECT') },
  notFound: () => { throw new Error('UNEXPECTED_NOT_FOUND') },
}))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => { throw new Error('UNEXPECTED_CLIENT_READ') } }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: null }, error: null }) },
    from: (table: string) => {
      if (table !== 'library_books') throw new Error('UNEXPECTED_TABLE')
      let fields: string[] = []
      const q = {
        select: (columns: string) => { fields = columns.split(',').map((s) => s.trim()); return q },
        eq: () => q,
        maybeSingle: async () => {
          const book = {
            id: h.bookId, title: 'Fixture Book', author: 'Fixture Author', source_url: h.sourceUrl, license: h.license,
            curation_metadata: h.curationMetadata,
            cefr_level: null, cefr_band: null, book_v_level: null, v_level_centroid_precise: null,
            cefrj_level: null, cefrj_confidence: null, flesch_kincaid_grade: null, flesch_reading_ease: null,
            word_count: 20, chapter_count: 1, reading_minutes: 1, vrl_components: null,
          }
          return { data: Object.fromEntries(Object.entries(book).filter(([key]) => fields.includes(key))), error: null }
        },
      }
      return q
    },
  }),
}))
vi.mock('@/lib/library/reader-queries', () => ({
  listChapters: async () => [{ chapter_idx: 1, chapter_title: 'First chapter', group_label: null, word_count: 20, paragraph_count: 1, source_href: null, chapter_v_level: null }],
  getChapterContent: async () => h.contentUnavailable ? null : ({ chapter_idx: 1, chapter_title: 'First chapter', content: 'A curious reader opens a book.', word_count: 6, paragraph_offsets: [0], sentence_offsets: [0] }),
  getSampleWords: async () => [],
  lookupWord: async () => null,
}))
vi.mock('@/lib/library/books/queries', () => ({ fetchBookChapterSets: async () => [], fetchBookComposerSets: async () => [] }))
vi.mock('@/lib/library/vocab/queries', () => ({ fetchUserSubscriptions: async () => new Set<string>() }))
vi.mock('@/components/library/books/BookSupportVocabPanel', () => ({ BookSupportVocabPanel: () => null }))
vi.mock('@/components/library/reader/ChapterLevelWords', () => ({ ChapterLevelWords: () => null }))
vi.mock('@/components/library/reader/WordLookupPopover', () => ({ WordLookupPopover: () => null }))

import LibraryBookPreviewPage from '../page'

const SOURCE = 'https://storyweaver.org.in/stories/fixture-book'
const LICENSE = 'https://creativecommons.org/licenses/by/4.0/'
const WEB = resolve(__dirname, '../../../../../../..')
const REGION = '도서 출처와 라이선스'

async function render() {
  return renderToStaticMarkup(await LibraryBookPreviewPage({ params: { bookId: h.bookId }, searchParams: {} }))
}

beforeEach(() => { h.bookId = 'b1'; h.sourceUrl = null; h.license = null; h.curationMetadata = null; h.contentUnavailable = false })

describe('book detail metadata reaches the reader', () => {
  it('renders the released SCP first chapter in initial HTML when anonymous RLS hides chunks', async () => {
    h.bookId = 'c684fba7-2503-4b76-bf57-31783fdfc206'
    h.contentUnavailable = true
    const html = await render()
    expect(html).toContain('Euclid')
    expect(html).not.toContain('미리보기를 불러오지 못')
    h.bookId = 'b1'
    expect(await render()).not.toContain('Euclid')
  })
  it('carries the stored exact licensed-edition notice through the real detail page', async () => {
    h.curationMetadata = { private_notes: 'private review', publication_attribution: { schema: 'vocaflow/book-attribution@1', credit: 'Original licensed story by the named creator, © 2014.', license: 'CC BY-SA 3.0', illustrationLicense: 'CC BY-SA 3.0', changes: 'New original AI illustrations added.', sources: [{ title: 'Original source', url: 'https://example.org/original.txt' }] } }
    const html = await render()
    expect(html).toContain('Original licensed story by the named creator')
    expect(html).toContain('https://creativecommons.org/licenses/by-sa/3.0/')
    expect(html).toContain('https://example.org/original.txt')
    expect(html).toContain('New original AI illustrations added.')
    expect(html).toContain('curious')
    expect(html).not.toContain('private review')
  })
  it('shows the stored source and known license once, preserving the existing author and body', async () => {
    h.sourceUrl = SOURCE
    h.license = 'CC BY 4.0'
    const html = await render()
    expect(html).toContain(`href="${SOURCE}"`)
    expect(html).toContain(`href="${LICENSE}"`)
    expect(html.match(/도서 출처/g)).toHaveLength(2) // region label and source link
    expect(html.match(/>Fixture Author</g)).toHaveLength(1)
    expect(html).toContain('curious')
    expect(html).not.toMatch(/권리 확인|변경하지 않|각색했|번역했/)
  })

  it('omits the metadata region when both fields are absent', async () => {
    expect(await render()).not.toContain(REGION)
  })

  it('renders the same cast and local portraits when the book is opened directly', async () => {
    expect(await render()).not.toContain('주요 등장인물')
    h.bookId = 'b7706416-107f-4758-9402-f90603c7310c'
    const html = await render()
    expect(html).toContain('주요 등장인물')
    expect(html).toContain('Sherlock Holmes')
    expect(html).toContain('/reading-illustrations/cast/scarlet/sherlock-holmes.webp')
    expect(html).toContain('curious')
  })

  it('opens Call of the Wild with its dogs and the novel’s male François', async () => {
    h.bookId = 'c4394931-79a4-416f-b083-68a2cef5ded8'
    const html = await render()
    expect(html).toContain('주요 등장인물')
    expect(html).toContain('Buck')
    expect(html).toContain('François')
    expect(html).toContain('남성 개썰매꾼')
    expect(html).toContain('John Thornton')
    expect(html.match(/src="\/reading-illustrations\/cast\/the-call-of-the-wild\//g)).toHaveLength(8)
    expect(html).toContain('curious')
  })

  it.each(['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', '//example.org/book', 'not a URL'])('rejects unsafe or nonabsolute source %s', async (source) => {
    h.sourceUrl = source
    expect(await render()).not.toContain(REGION)
  })

  it('keeps a known license link when the source is unsafe', async () => {
    h.sourceUrl = 'javascript:alert(1)'
    h.license = 'CC BY 4.0'
    const html = await render()
    expect(html).toContain(`href="${LICENSE}"`)
    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('>도서 출처<')
  })

  it('renders an unknown license as escaped metadata without inventing a license link', async () => {
    h.sourceUrl = 'http://example.org/book'
    h.license = '<em>Publisher terms</em>'
    const html = await render()
    expect(html).toContain('href="http://example.org/book"')
    expect(html).toContain('&lt;em&gt;Publisher terms&lt;/em&gt;')
    expect(html).not.toContain('<em>Publisher terms</em>')
    expect(html).not.toContain(LICENSE)
  })
})

describe('rendered metadata links — isolated Chromium, no network', () => {
  let browser: Browser
  let css = ''
  let requests = 0

  beforeAll(async () => {
    const reader = readFileSync(resolve(WEB, 'src/components/library/reader/BookContentReader.tsx'), 'utf8')
    css = readFileSync(resolve(WEB, '../../packages/design-tokens/src/tokens.css'), 'utf8')
      + (await postcss([tailwindcss({ ...tailwindConfig, content: [{ raw: reader, extension: 'tsx' }] })])
        .process('@tailwind base; @tailwind utilities;', { from: undefined })).css
    browser = await chromium.launch()
  })
  afterAll(async () => { await browser?.close(); expect(requests).toBe(0) })

  for (const width of [1280, 1440]) {
    it(`${width}px: both links are visible, 44px, keyboard reachable and have a visible focus outline`, async () => {
      h.sourceUrl = SOURCE
      h.license = 'CC BY 4.0'
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      await page.route('**/*', (route) => { requests++; return route.abort() })
      try {
        await page.setContent(`<style>${css}</style>${await render()}`)
        const region = page.getByRole('complementary', { name: REGION })
        const source = region.getByRole('link', { name: '도서 출처', exact: true })
        const license = region.getByRole('link', { name: 'CC BY 4.0', exact: true })
        expect(await source.isVisible()).toBe(true)
        await source.focus()
        await page.keyboard.press('Tab')
        expect(await license.evaluate((el) => el === document.activeElement)).toBe(true)
        for (const link of [source, license]) {
          await link.focus()
          const measured = await link.evaluate((el) => {
            const box = el.getBoundingClientRect()
            const style = getComputedStyle(el)
            return { height: box.height, width: box.width, focused: el === document.activeElement, outline: style.outlineStyle, outlineWidth: parseFloat(style.outlineWidth) }
          })
          expect(measured.height).toBeGreaterThanOrEqual(44)
          expect(measured.width).toBeGreaterThanOrEqual(44)
          expect(measured.focused).toBe(true)
          expect(measured.outline).not.toBe('none')
          expect(measured.outlineWidth).toBeGreaterThanOrEqual(2)
        }
        expect(await region.innerText()).not.toContain('Fixture Author')
      } finally {
        await page.close()
      }
    })
  }
})
