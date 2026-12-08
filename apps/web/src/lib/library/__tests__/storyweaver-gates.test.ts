// apps/web/src/lib/library/__tests__/storyweaver-gates.test.ts
import { describe, expect, it } from 'vitest'
import { evaluateStoryweaverGates, isOwnStorageUrl, type StoryweaverBookRow } from '../storyweaver-gates'

const origin = 'https://proj.supabase.co'
const own = (name: string) => `${origin}/storage/v1/object/public/book-reader-assets/storyweaver/x/${name}`
const sha = 'a'.repeat(64)
const notice = { schema: 'vocaflow/book-attribution@1', credit: 'X (English), written by A, published by P, under a CC BY 4.0 license, first released on StoryWeaver.', license: 'CC BY 4.0', changes: 'No changes.', sources: [{ title: 'X', url: 'https://storyweaver.org.in/stories/x' }] }
const good: StoryweaverBookRow = { id: '1', title: 'Good', audio_url: null, cover_image_url: own('c.jpg'), illustrations: [{ idx: 0, url: own('p.png'), sha256: sha }], curation_metadata: { publication_attribution: notice } }

describe('StoryWeaver quality gates', () => {
  it('passes an archived, attributed book without external audio', () => {
    expect(evaluateStoryweaverGates([good], origin).map((row) => row.verdict)).toEqual(['PASS', 'PASS', 'PASS'])
  })
  it('fails each invariant independently with samples', () => {
    const rows = evaluateStoryweaverGates(
      [
        good,
        { ...good, id: '2', title: 'No notice', curation_metadata: { attribution: { text: 'free text' } } },
        { ...good, id: '3', title: 'Readalong', audio_url: 'https://storyweaver.org.in/a.mp3' },
        { ...good, id: '4', title: 'Linked', illustrations: [{ idx: 0, url: 'https://storage.googleapis.com/static.storyweaver.org.in/p.jpg' }] },
        { ...good, id: '5', title: 'No hash', illustrations: [{ idx: 0, url: own('p.png') }] },
        { ...good, id: '6', title: 'External cover', cover_image_url: 'https://storage.googleapis.com/c.jpg' },
      ],
      origin,
    )
    const by = Object.fromEntries(rows.map((row) => [row.invariant, row]))
    expect(by['storyweaver.attribution']).toMatchObject({ verdict: 'FAIL', fail_count: 1, detail: { checked: 6, samples: [{ id: '2', title: 'No notice' }] } })
    expect(by['storyweaver.no_external_audio']).toMatchObject({ fail_count: 1, detail: { samples: [{ id: '3' }] } })
    expect(by['storyweaver.images_archived']).toMatchObject({ fail_count: 3 })
  })
  it('accepts only the public reader-assets path on our storage origin', () => {
    expect(isOwnStorageUrl(own('p.png'), origin)).toBe(true)
    expect(isOwnStorageUrl(`${origin}/storage/v1/object/public/comic/p.png`, origin)).toBe(false)
    expect(isOwnStorageUrl('https://evil.example/storage/v1/object/public/book-reader-assets/p.png', origin)).toBe(false)
    expect(isOwnStorageUrl('not a url', origin)).toBe(false)
  })
})
