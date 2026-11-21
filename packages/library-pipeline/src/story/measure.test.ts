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
      tokens: 5, within_range: 1, below_range: 2, above_range: 1, outside_range: 1, unknown: 1,
      at_or_below_max: 3, within_range_ratio: 0.2, at_or_below_max_ratio: 0.6,
    })
    expect(result.outside_range.map((entry) => entry.word)).toEqual(['mysterious'])
    expect(result.metrics).toEqual({ primary_coverage: 'at_or_below_max_ratio', outside_range: 'above_max_only', legacy_band: 'within_range_ratio' })
  })

  it('handles missing/null pronouns and reflexives as explicit V0 fallback without inventing levels for content words', () => {
    const result = measureStoryEdition(edition('His hat was shining. We blamed ourselves. Come in.'), [
      { word: 'his', v_level: null }, { word: 'hat', v_level: 1 }, { word: 'shine', v_level: 5 },
      { word: 'shin', v_level: 9 }, { word: 'blame', v_level: 2 }, { word: 'come', v_level: 1 },
    ], { v_level_min: 5, v_level_max: 6 }, 'regression')
    expect(result.coverage.including_proper_nouns).toMatchObject({ tokens: 9, unknown: 0, outside_range: 0, at_or_below_max: 9, function_word_fallback: 5 })
    const words = storyMeasurementWords(edition('shining ourselves in.'))
    expect(words).toContain('shine')
    expect(words).toContain('ourselves')
    expect(words).toContain('in')
    expect(words).not.toContain('shin')
    expect(words).not.toContain('ourself')
    expect(words).not.toContain('in.')
    expect(measureStoryEdition(edition('Harbourward.'), [], { v_level_min: 0, v_level_max: 6 }, 'empty').unknown[0]?.v_level).toBeNull()
    expect(measureStoryEdition(edition('His.'), [{ word: 'his', v_level: 9 }], { v_level_min: 0, v_level_max: 6 }, 'classified').coverage.including_proper_nouns.function_word_fallback).toBe(0)
    expect(measureStoryEdition(edition('Someone knows nothing.'), [{ word: 'know', v_level: 2 }], { v_level_min: 0, v_level_max: 6 }, 'indefinite').unknown).toEqual([])
  })

  it('distinguishes shining/shine from legitimate shin and shinning, retaining irregular nouns and verbs', () => {
    const result = measureStoryEdition(edition('He hurt his shin while shining a light. They were shinning up the tree. Geese flew.'), [
      { word: 'hurt', v_level: 2 }, { word: 'shin', v_level: 8 }, { word: 'shine', v_level: 5 },
      { word: 'light', v_level: 2 }, { word: 'tree', v_level: 1 }, { word: 'goose', v_level: 8 }, { word: 'fly', v_level: 4 },
    ], { v_level_min: 5, v_level_max: 6 }, 'inflections')
    expect(result.unknown).toEqual([])
    expect(result.outside_range.find((entry) => entry.word === 'shin')?.frequency).toBe(2)
    expect(result.outside_range.find((entry) => entry.word === 'goose')?.frequency).toBe(1)
    expect(result.outside_range.some((entry) => entry.word === 'shine')).toBe(false)
    expect(storyMeasurementWords(edition('She was hoping and hopping.'))).toEqual(expect.arrayContaining(['hope', 'hop']))
  })

  it('keeps sentence-initial common words in the denominator while excluding person and work names supported by context', () => {
    const artifact = edition('Careful, or you will fall. Chance gave us a problem. Ice covered the windows. Fine birds they were. Sherlock Holmes met Henry Baker. Holmes spoke to Baker. The Blue Carbuncle shone.')
    const result = measureStoryEdition(artifact, [
      { word: 'careful', v_level: 2 }, { word: 'chance', v_level: 2 }, { word: 'ice', v_level: null }, { word: 'fine', v_level: 2 },
      { word: 'fall', v_level: 1 }, { word: 'give', v_level: 1 }, { word: 'problem', v_level: 2 }, { word: 'cover', v_level: 2 },
      { word: 'window', v_level: 1 }, { word: 'bird', v_level: 1 }, { word: 'meet', v_level: 1 }, { word: 'speak', v_level: 2 },
      { word: 'baker', v_level: 4 }, { word: 'blue', v_level: 1 }, { word: 'carbuncle', v_level: 9 }, { word: 'shine', v_level: 5 },
    ], { v_level_min: 5, v_level_max: 6 }, 'proper-names')
    expect(result.unknown.find((entry) => entry.word === 'ice')).toMatchObject({ proper_noun: false })
    expect(result.unknown.find((entry) => entry.word === 'holmes')).toMatchObject({ proper_noun: true, frequency: 2 })
    expect(result.outside_range.find((entry) => entry.word === 'carbuncle')).toMatchObject({ proper_noun: true })
    const nameTokens = result.coverage.including_proper_nouns.tokens - result.coverage.excluding_proper_nouns.tokens
    expect(nameTokens).toBe(8) // Sherlock/Holmes, Henry/Baker, Holmes/Baker, Blue/Carbuncle.
  })

  it('accounts for possessive grammar and actual abbreviations without generating fake content words', () => {
    const result = measureStoryEdition(edition("Holmes's hat isn't mine. It's his. Come in. Dr. Watson waited. U.S.A."), [
      { word: 'hat', v_level: 1 }, { word: 'come', v_level: 1 }, { word: 'wait', v_level: 1 },
    ], { v_level_min: 0, v_level_max: 6 }, 'grammar')
    expect(result.grammar_markers?.possessive_s).toBe(1)
    expect(result.grammar_markers!.excluded_nonlexical).toBeGreaterThanOrEqual(2)
    expect(result.unknown.map((entry) => entry.word)).toEqual(expect.arrayContaining(['holmes', 'watson']))
    for (const word of ["'s", 'in.', 'dr.', 'u.s.a.']) expect(result.unknown.map((entry) => entry.word)).not.toContain(word)
    expect(result.algorithm?.version).toBe('story-measure-v2')
    expect(result.algorithm?.function_words).toBe('story-function-words-v1')
    expect(result.algorithm?.resource_sha256).toMatch(/^[a-f0-9]{64}$/)
    const contracted = measureStoryEdition(edition("Let's go."), [{ word: 'let', v_level: 1 }, { word: 'go', v_level: 1 }], { v_level_min: 0, v_level_max: 6 }, 'pronoun-contraction')
    expect(contracted.coverage.including_proper_nouns).toMatchObject({ tokens: 3, unknown: 0, function_word_fallback: 1 })
  })
})
