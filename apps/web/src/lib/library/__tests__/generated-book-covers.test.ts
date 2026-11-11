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
