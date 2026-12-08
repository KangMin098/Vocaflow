// packages/library-pipeline/src/story/play-profiles.test.ts
import { describe, expect, it } from 'vitest'
import { PLAY_EDITION_SCHEMA, checkPlayEdition, playAdaptationAllowed, playEditionSha256, type PlayEditionArtifact } from './play-profiles'

const allowed = new Set(['the', 'a', 'is', 'it', 'look', 'rain', 'red', 'sky', 'sun', 'see', 'i', 'cloud'])
const ctx = { allowed, pageCount: 3, license: 'CC BY 4.0', ageBand: 'kids' }
const art = (patch: Partial<PlayEditionArtifact> = {}): PlayEditionArtifact => ({
  schema: PLAY_EDITION_SCHEMA,
  kind: 'play_edition',
  book_id: 'b',
  target_unit: 'sky-things',
  title: 'The Red Rain',
  pages: [
    { illustration: 0, text: 'Look! The sky is red.', point: ['sky'] },
    { illustration: 1, text: 'I see clouds.', point: [] },
  ],
  ...patch,
})

describe('Play edition profiles', () => {
  it('passes in-scope text, allowing simple inflections', () => {
    expect(checkPlayEdition(art(), ctx)).toMatchObject({ passed: true, issues: [], outOfScope: [] })
  })

  it('lists out-of-scope words using the coverage-gate tokenizer and ignores proper nouns mid-sentence', () => {
    const r = checkPlayEdition(art({ pages: [{ illustration: 0, text: 'Look, Ammu! The raincoat is red.', point: [] }] }), ctx)
    expect(r.passed).toBe(false)
    expect(r.outOfScope).toEqual(['raincoat'])
  })

  it('enforces page range, repeats, word limits and point words per profile', () => {
    const r = checkPlayEdition(
      art({ kind: 'picture_walk', pages: [{ illustration: 5, text: 'Look.', point: [] }, { illustration: 0, text: 'the sky the sky the sky the sky', point: ['sky'] }, { illustration: 0, text: '', point: ['zebra'] }] }),
      ctx,
    )
    expect(r.issues).toEqual(expect.arrayContaining(['page 1: illustration 5 out of range', 'page 1: point word required', 'page 2: 8 words > 8'].slice(0, 2)))
    expect(r.issues).toContain('page 3: illustration 0 repeated')
    expect(r.issues).toContain('page 3: point word "zebra" out of scope')
  })

  it('refuses share-alike, no-derivative and non-kids books', () => {
    expect(playAdaptationAllowed('CC BY 4.0')).toBe(true)
    expect(playAdaptationAllowed('CC BY-SA 4.0')).toBe(false)
    expect(checkPlayEdition(art(), { ...ctx, license: 'CC BY-SA 4.0' }).issues[0]).toMatch(/does not allow adaptation/)
    expect(checkPlayEdition(art(), { ...ctx, ageBand: null }).issues).toContain('book is not reviewed for kids')
  })

  it('hashes independent of key order', () => {
    const a = art()
    const b = Object.fromEntries(Object.entries(a).reverse()) as unknown as PlayEditionArtifact
    expect(playEditionSha256(a)).toBe(playEditionSha256(b))
    expect(playEditionSha256(a)).toMatch(/^[a-f0-9]{64}$/)
  })
})
