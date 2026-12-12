// apps/web/src/lib/library/__tests__/book-attribution.test.tsx
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BookAttribution } from '@/components/library/reader/BookAttribution'
import { bookAttributionFromMetadata, parseBookAttribution } from '../book-attribution'

const notice = {
  schema: 'vocaflow/book-attribution@1', credit: 'Original story by qntm, from the SCP Wiki.', license: 'CC BY-SA 3.0', illustrationLicense: 'CC BY-SA 3.0',
  changes: 'Five original tales only. Site UI removed; new AI illustrations added. Excludes the 2025 rewrite and sequel.',
  sources: Array.from({ length: 5 }, (_, index) => ({ title: `Original tale ${index + 1}`, url: `https://scp-wiki.wikidot.com/original-${index + 1}` })),
}

describe('stored exact-edition book attribution', () => {
  it('renders every acquired tale, exact version, creator, adaptation notice and ShareAlike links', () => {
    const html = renderToStaticMarkup(<BookAttribution attribution={notice} />)
    expect(html).toContain('Original story by qntm')
    for (const source of notice.sources) expect(html).toContain(`href="${source.url}"`)
    expect(html.match(/href="https:\/\/creativecommons.org\/licenses\/by-sa\/3.0\/"/g)).toHaveLength(2)
    expect(html).toContain('Excludes the 2025 rewrite and sequel.')
    expect(html).not.toContain('by-sa/4.0')
    expect(html).toContain('min-h-11')
  })
  it.each(['javascript:alert(1)', 'https://example.org/?token=private', 'https://user:secret@example.org/', '/relative'])('rejects unsafe source %s', url => {
    expect(parseBookAttribution({ ...notice, sources: [{ title: 'Original', url }] })).toBeNull()
  })
  it.each([
    ['CC BY 3.0', 'by/3.0/'],
    ['CC BY 4.0', 'by/4.0/'],
    ['CC BY-SA 2.5', 'by-sa/2.5/'],
    ['CC BY-SA 4.0', 'by-sa/4.0/'],
  ])('renders %s text and illustration notices with their own links', (license, path) => {
    const html = renderToStaticMarkup(<BookAttribution attribution={{ ...notice, license }} />)
    expect(html).toContain(`href="https://creativecommons.org/licenses/${path}" target="_blank" rel="noopener noreferrer">원문: ${license}`)
    expect(html).toContain('href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">새 삽화: CC BY-SA 3.0')
  })
  it('keeps all source credits available for a multi-author volume', () => {
    const sources = Array.from({ length: 38 }, (_, index) => ({ title: `Chapter by author ${index + 1}`, url: `https://example.org/chapter-${index + 1}` }))
    const html = renderToStaticMarkup(<BookAttribution attribution={{ ...notice, sources }} />)
    expect(html).toContain('<details>')
    for (const source of sources) expect(html).toContain(`href="${source.url}"`)
    expect(parseBookAttribution({ ...notice, sources: [...sources, ...sources] })).toBeNull()
  })
  it('rejects incomplete notices and unsupported license changes rather than inventing terms', () => {
    for (const changes of [{ credit: '' }, { changes: '' }, { sources: [] }, { license: 'CC BY-NC 4.0' }, { license: 'constructor' }, { illustrationLicense: 'all rights reserved' }]) {
      expect(parseBookAttribution({ ...notice, ...changes })).toBeNull()
    }
    expect(renderToStaticMarkup(<BookAttribution attribution={null} />)).toBe('')
  })
  it('extracts only the display record and escapes prose without treating it as rights approval', () => {
    const parsed = bookAttributionFromMetadata({ publication_attribution: { ...notice, credit: '<script>alert(1)</script>', private_key: 'hidden' }, rights_hold: 'KEEP', private_notes: 'hidden' })
    expect(parsed).not.toHaveProperty('private_key')
    const html = renderToStaticMarkup(<BookAttribution attribution={parsed} />)
    expect(html).toContain('&lt;script&gt;')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('hidden')
    expect(parsed).not.toHaveProperty('rights_hold')
  })
})
