// apps/web/src/lib/library/__tests__/storyweaver-catalog.test.ts
import { describe, expect, it } from 'vitest'
import {
  accumulateStoryweaver,
  coverCropId,
  mergeStoryweaverMeta,
  storyweaverCatalogMeta,
  storyweaverFacets,
  storyweaverSearchQuery,
  type SWCatalogRecord,
  type SWSearchBook,
} from '../storyweaver-catalog'

const cover = (crop: number) => ({ sizes: [{ url: `https://storage.googleapis.com/static.storyweaver.org.in/illustration_crops/${crop}/size1/x.jpg`, width: 268, height: 267 }] })
const book = (slug: string, extra: Partial<SWSearchBook> = {}): SWSearchBook => ({ id: 1, slug, title: slug, language: 'English', level: '1', coverImage: cover(712718), ...extra })
const now = new Date('2026-12-08T00:00:00Z')

describe('storyweaver catalog sync', () => {
  it('plans level, category, derivation and Korean passes with API parameters', () => {
    const facets = storyweaverFacets(['Animal Stories', 'STEM'])
    expect(facets.map((f) => f.kind)).toEqual(['level', 'level', 'level', 'level', 'level', 'category', 'category', 'korean'])
    expect(new URLSearchParams(storyweaverSearchQuery({ kind: 'level', value: '5' }, 1)).getAll('levels[]')).toEqual(['5'])
    expect(new URLSearchParams(storyweaverSearchQuery({ kind: 'category', value: 'Animal Stories' }, 2)).getAll('categories[]')).toEqual(['Animal Stories'])
    expect(new URLSearchParams(storyweaverSearchQuery({ kind: 'korean' }, 1)).getAll('languages[]')).toEqual(['Korean'])
  })

  it('reads the shared cover crop id', () => {
    expect(coverCropId(book('a'))).toBe('712718')
    expect(coverCropId({ coverImage: null })).toBeNull()
  })

  it('accumulates facets per book and only registers books from English level passes', () => {
    const records = new Map<string, SWCatalogRecord>(), korean = new Map<string, SWSearchBook[]>()
    expect(accumulateStoryweaver(records, korean, { kind: 'category', value: 'STEM' }, [book('stray')])).toBe(0)
    accumulateStoryweaver(records, korean, { kind: 'level', value: '5' }, [book('a')])
    accumulateStoryweaver(records, korean, { kind: 'level', value: '1' }, [book('a'), book('b', { coverImage: cover(9), original_authors: [{ name: 'Someone' }] })])
    accumulateStoryweaver(records, korean, { kind: 'category', value: 'STEM' }, [book('a')])
    accumulateStoryweaver(records, korean, { kind: 'category', value: 'Animal Stories' }, [book('a'), book('stray')])
    accumulateStoryweaver(records, korean, { kind: 'korean' }, [book('a-ko', { language: 'Korean', title: '암마치' }), book('a-ko', { language: 'Korean' })])
    expect([...records.keys()]).toEqual(['a', 'b'])
    const a = storyweaverCatalogMeta(records.get('a')!, korean, now)
    expect(a).toMatchObject({ level: '1', emergent: true, categories: ['Animal Stories', 'STEM'], derivation: 'original', korean_editions: [{ slug: 'a-ko', title: '암마치' }] })
    expect(storyweaverCatalogMeta(records.get('b')!, korean, now)).toMatchObject({ derivation: 'derived', emergent: false, korean_editions: [] })
  })

  it('maps publisher, reads, people and children flag', () => {
    const records = new Map<string, SWCatalogRecord>()
    accumulateStoryweaver(records, new Map(), { kind: 'level', value: '2' }, [
      book('c', { level: '2', readsCount: 10, likesCount: 2, publisher: { name: 'Pratham Books' }, authors: [{ name: 'Rajiv Eipe' }], illustrators: [{ name: 'Rajiv Eipe' }, { name: ' ' }], created_by_children: true }),
    ])
    expect(storyweaverCatalogMeta(records.get('c')!, new Map(), now)).toMatchObject({ level: '2', publisher: 'Pratham Books', reads: 10, likes: 2, authors: ['Rajiv Eipe'], illustrators: ['Rajiv Eipe'], created_by_children: true })
  })

  it('merges one key, keeps other keys and skips unchanged content regardless of key order', () => {
    const records = new Map<string, SWCatalogRecord>()
    accumulateStoryweaver(records, new Map(), { kind: 'level', value: '1' }, [book('a')])
    const meta = storyweaverCatalogMeta(records.get('a')!, new Map(), now)
    const merged = mergeStoryweaverMeta({ rights: { ok: true } }, meta)!
    expect(merged).toEqual({ rights: { ok: true }, storyweaver: meta })
    const reordered = Object.fromEntries(Object.entries(meta).reverse())
    expect(mergeStoryweaverMeta({ storyweaver: { ...reordered, synced_at: 'earlier' } }, meta)).toBeNull()
    expect(mergeStoryweaverMeta({ storyweaver: { ...meta, reads: 99 } }, meta)).not.toBeNull()
  })
})
