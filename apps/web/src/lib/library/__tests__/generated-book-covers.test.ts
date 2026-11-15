// apps/web/src/lib/library/__tests__/generated-book-covers.test.ts
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolveBookCoverImageUrl } from '../generated-book-covers'

const covers = [
  ['ac506006-6147-4d23-8dba-72698eb7e9ae', 'Pride and Prejudice', 'pride-and-prejudice'],
  ['66b084a0-72a1-414a-98ea-3c27308772fc', 'A Christmas Carol', 'a-christmas-carol'],
  ['4e5376a7-16e6-4591-ab7f-763b70b862ad', 'Great Expectations', 'great-expectations'],
] as const

describe('resolveBookCoverImageUrl', () => {
  it('accounts for the complete dated book rankings and every published match', () => {
    const root = new URL('../../../../../../', import.meta.url)
    const manifest = JSON.parse(readFileSync(new URL('scripts/lcp/book-cover-artwork-20261111.json', root), 'utf8')) as {
      assets: { id: string }[]
      ranked_book_coverage: {
        published_books: { id: string; title: string; artwork_status: string }[]
        blocked_books: { id: string }[]
        ranking_snapshot: { days: number; rank: number; confirmed_platform_rows: { id: string; status: string }[] }[]
      }
    }
    const coverage = manifest.ranked_book_coverage
    for (const days of [7, 30]) {
      const ranks = coverage.ranking_snapshot.filter(row => row.days === days).map(row => row.rank)
      expect(ranks.slice().sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, index) => index + 1))
    }
    const publishedIds = new Set(coverage.ranking_snapshot.flatMap(row => row.confirmed_platform_rows
      .filter(book => book.status === 'published').map(book => book.id)))
    expect(new Set(coverage.published_books.map(book => book.id))).toEqual(publishedIds)
    const assetIds = new Set(manifest.assets.map(asset => asset.id))
    const missing = coverage.published_books.filter(book => !assetIds.has(book.id))
    expect(missing.map(book => book.id).sort()).toEqual(coverage.blocked_books.map(book => book.id).sort())
    for (const book of coverage.published_books) {
      expect(book.artwork_status).toBe(assetIds.has(book.id) ? 'generated' : 'generation_rejected')
      if (!assetIds.has(book.id)) {
        expect(resolveBookCoverImageUrl({ ...book, cover_image_url: '/original.webp' })).toBe('/original.webp')
      }
    }
  })

  it('connects every recorded cover to its book and an existing WebP asset', () => {
    const root = new URL('../../../../../../', import.meta.url)
    const manifest = JSON.parse(readFileSync(new URL('scripts/lcp/book-cover-artwork-20261111.json', root), 'utf8')) as {
      assets: { id: string; title: string; file: string }[]
    }
    expect(new Set(manifest.assets.map(asset => asset.id)).size).toBe(manifest.assets.length)
    for (const asset of manifest.assets) {
      expect(resolveBookCoverImageUrl(asset)).toBe(asset.file.replace('apps/web/public', ''))
      const bytes = readFileSync(new URL(asset.file, root))
      expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
      expect(bytes.toString('ascii', 8, 12)).toBe('WEBP')
    }
  })

  it.each(covers)('uses generated artwork for the matching catalog book %s', (id, title, slug) => {
    expect(resolveBookCoverImageUrl({ id, title, cover_image_url: '/original.webp' }))
      .toBe(`/images/catalog-artwork/${slug}-20261111.webp`)
  })

  it.each(covers)('requires both identity and title for %s', (id, title) => {
    expect(resolveBookCoverImageUrl({ id: 'another-edition', title, cover_image_url: '/original.webp' }))
      .toBe('/original.webp')
    expect(resolveBookCoverImageUrl({ id, title: 'Another title', cover_image_url: '/original.webp' }))
      .toBe('/original.webp')
  })

  it('keeps the original image for books outside the pilot', () => {
    expect(resolveBookCoverImageUrl({ id: 'other', title: 'Other', cover_image_url: '/original.webp' }))
      .toBe('/original.webp')
  })

  it('preserves the missing-cover fallback', () => {
    expect(resolveBookCoverImageUrl({ id: 'other', title: 'Other' })).toBeNull()
    expect(resolveBookCoverImageUrl({ id: 'other', title: 'Other', cover_image_url: null })).toBeNull()
  })
})
