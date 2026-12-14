// apps/web/src/lib/reader/__tests__/illustration-storage.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { illustrationAssetBase } from '../illustration-storage'

const image = '/reading-illustrations/anne-of-green-gables/anime-ch01-p01-v2'
const digest = 'a'.repeat(64)
const metadata = { reader_illustration_assets: { [image]: digest } }

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('reviewed illustration CDN selection', () => {
  it('uses the configured host for a confirmed image and keeps unmatched art and text-only pages', () => {
    vi.stubEnv('READER_ILLUSTRATION_CDN_ORIGIN', 'https://images.example.test/')
    expect(illustrationAssetBase(image, metadata)).toBe(`https://images.example.test/reader-illustrations/${digest}`)
    expect(illustrationAssetBase(image + '-v3', metadata)).toBe(image + '-v3')
    expect(illustrationAssetBase(null, metadata)).toBeNull()
  })

  it('keeps local assets for missing or malformed deployment settings and digests', () => {
    vi.stubEnv('READER_ILLUSTRATION_CDN_ORIGIN', undefined as unknown as string)
    expect(illustrationAssetBase(image, metadata)).toBe(image)
    vi.stubEnv('READER_ILLUSTRATION_CDN_ORIGIN', 'https://images.example.test/redirect')
    expect(illustrationAssetBase(image, metadata)).toBe(image)
    vi.stubEnv('READER_ILLUSTRATION_CDN_ORIGIN', 'https://images.example.test')
    expect(illustrationAssetBase(image, { reader_illustration_assets: { [image]: 'https://other.test/' } })).toBe(image)
  })

  it('serves verified Supabase assets from the configured project without an R2 origin', () => {
    vi.stubEnv('READER_ILLUSTRATION_CDN_ORIGIN', undefined as unknown as string)
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    const supabase = { ...metadata, reader_illustration_provider: 'supabase' }
    expect(illustrationAssetBase(image, supabase))
      .toBe(`https://example.supabase.co/storage/v1/object/public/book-reader-assets/reader-illustrations/${digest}`)
    expect(illustrationAssetBase(image + '-v3', supabase)).toBe(image + '-v3')
    expect(illustrationAssetBase(image, metadata)).toBe(image)
  })
})
