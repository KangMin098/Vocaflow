// packages/library-pipeline/src/story/measure.test.ts
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { measureStoryEdition, storyMeasurementWords } from './measure'
import { EditionArtifactSchema } from './schema'

function edition(text: string) {
  const artifact = EditionArtifactSchema.parse(JSON.parse(readFileSync(new URL('./fixtures/gull-rock.easy-a2.edition.out.json', import.meta.url), 'utf8')))
  artifact.units = [{ ...artifact.units[0]!, text }]
  return artifact
}

describe('dictionary-backed Story measurement', () => {
  it('counts inflected lemmas, function words and proper names without guessing missing levels', () => {
    const artifact = edition('Sherlock walked home. Sherlock saw a mysterious bird.')
    const words = storyMeasurementWords(artifact)
    expect(words).toContain('walk')
    expect(words).toContain('walked')
    expect(words).toContain('a')
    const result = measureStoryEdition(artifact, [
      { word: 'walk', v_level: 2 }, { word: 'home', v_level: 1 }, { word: 'see', v_level: 1 },
      { word: 'a', v_level: 0 }, { word: 'mysterious', v_level: 9 }, { word: 'bird', v_level: null },
    ], { v_level_min: 0, v_level_max: 4 }, 'test-dictionary-1')
    expect(result.coverage.including_proper_nouns).toMatchObject({ tokens: 8, within_range: 4, outside_range: 1, unknown: 3 })
    expect(result.coverage.excluding_proper_nouns.tokens).toBeLessThan(result.coverage.including_proper_nouns.tokens)
    expect(result.outside_range).toContainEqual({ word: 'mysterious', frequency: 1, v_level: 9, proper_noun: false })
    expect(result.unknown.find((entry) => entry.word === 'sherlock')?.frequency).toBe(2)
    expect(result.units[0]?.words).toBe(8)
    expect(result.basis).toBe('dictionary_measurement')
    expect(result).not.toHaveProperty('passed')
    expect(result).not.toHaveProperty('cefr')
    expect(measureStoryEdition(artifact, [], { ...{ cefr: 'B1', basis: 'editorial_target' }, v_level_min: 0, v_level_max: 4 }, 'empty').target_range).toEqual({ v_level_min: 0, v_level_max: 4 })
  })

  it('binds body, dictionary entries and target separately; dictionary row order is irrelevant', () => {
    const artifact = edition('Birds sing.')
    const dictionary = [{ word: 'bird', v_level: 1 }, { word: 'sing', v_level: 3 }]
    const range = { v_level_min: 0, v_level_max: 4 }
    const first = measureStoryEdition(artifact, dictionary, range, 'revision-1')
    expect(measureStoryEdition(artifact, [...dictionary].reverse(), range, 'revision-1')).toEqual(first)
    expect(measureStoryEdition(artifact, [{ word: 'bird', v_level: 9 }], range, 'revision-2').dictionary.sha256).not.toBe(first.dictionary.sha256)
    expect(measureStoryEdition(edition('A bird sings.'), dictionary, range, 'revision-1').edition_sha256).not.toBe(first.edition_sha256)
    expect(measureStoryEdition(artifact, dictionary, { v_level_min: 0, v_level_max: 1 }, 'revision-1').coverage.including_proper_nouns.within_range).toBeLessThan(first.coverage.including_proper_nouns.within_range)
  })

  it('keeps empty denominators null and rejects ambiguous dictionary inputs', () => {
    expect(measureStoryEdition(edition('...'), [], { v_level_min: 0, v_level_max: 4 }, 'empty').coverage.including_proper_nouns.within_range_ratio).toBeNull()
    expect(() => measureStoryEdition(edition('Bird.'), [{ word: 'bird', v_level: 1 }, { word: 'BIRD', v_level: 9 }], { v_level_min: 0, v_level_max: 4 }, 'bad')).toThrow('Conflicting')
  })

  it('separates basic words below the editorial band from words above its ceiling, retaining unknowns in both denominators', () => {
    const result = measureStoryEdition(edition('The bird sings mysterious songs.'), [
      { word: 'the', v_level: 1 }, { word: 'bird', v_level: 2 }, { word: 'sing', v_level: 5 }, { word: 'mysterious', v_level: 9 },
    ], { v_level_min: 5, v_level_max: 6 }, 'band-test')
    expect(result.coverage.including_proper_nouns).toMatchObject({
      tokens: 5, within_range: 1, below_range: 2, above_range: 1, outside_range: 3, unknown: 1,
      at_or_below_max: 3, within_range_ratio: 0.2, at_or_below_max_ratio: 0.6,
    })
  })
})
