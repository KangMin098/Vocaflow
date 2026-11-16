// packages/library-pipeline/src/story/measure.ts
// Dictionary-backed diagnostics for completed editions; never a pass threshold or CEFR claim.
import { processText } from '@vocaflow/wlp'

import { sha256Canonical } from './canonical'
import type { EditionArtifact } from './schema'
import { surfaceMetrics, type SurfaceMetrics } from './text'
import { editionSha256 } from './validate'

export interface StoryDictionaryRow { word: string; v_level: number | null }
export interface StoryCoverage {
  tokens: number
  within_range: number
  outside_range: number
  unknown: number
  /** Fraction of all eligible tokens, including unclassified tokens in the denominator. */
  within_range_ratio: number | null
  /** Additive diagnostics: absent in older stored reports. Basic words below the target band are readable. */
  below_range?: number
  above_range?: number
  at_or_below_max?: number
  at_or_below_max_ratio?: number | null
}
export interface StoryWordFrequency {
  word: string
  frequency: number
  v_level: number | null
  proper_noun: boolean
}
export interface StoryMeasurement {
  schema: 'lcp-story/measurement@1'
  basis: 'dictionary_measurement'
  edition_sha256: string
  dictionary: { revision: string; sha256: string; tokenizer: 'vocaflow-wlp'; matching: 'lemma_then_surface' }
  target_range: { v_level_min: number; v_level_max: number }
  coverage: { including_proper_nouns: StoryCoverage; excluding_proper_nouns: StoryCoverage }
  outside_range: StoryWordFrequency[]
  unknown: StoryWordFrequency[]
  units: Array<SurfaceMetrics & { unit_id: string; order: number; title: string | null }>
  totals: SurfaceMetrics
  limitations: string[]
}

function coverage(): StoryCoverage {
  return { tokens: 0, within_range: 0, outside_range: 0, unknown: 0, within_range_ratio: null,
    below_range: 0, above_range: 0, at_or_below_max: 0, at_or_below_max_ratio: null }
}

/** Reuses the WLP lemma/POS path; all function words and one-letter words count. */
export function storyMeasurementWords(edition: Pick<EditionArtifact, 'units'>): string[] {
  return [...new Set(edition.units.flatMap((unit) => processText(unit.text, {
    excludeStopWords: false, minLemmaLength: 1,
  }).sentences.flatMap((sentence) => sentence.tokens.filter((token) => !token.isPunctuation && /[A-Za-z]/.test(token.surface))
    .flatMap((token) => [token.lemma, token.surface.toLowerCase()]))))].sort()
}

export function measureStoryEdition(
  edition: EditionArtifact,
  dictionaryRows: readonly StoryDictionaryRow[],
  targetRange: { v_level_min: number; v_level_max: number },
  dictionaryRevision: string,
): StoryMeasurement {
  const { v_level_min: min, v_level_max: max } = targetRange
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max > 11 || min > max) throw new Error('Invalid V-Level range')
  if (!dictionaryRevision.trim()) throw new Error('Dictionary revision is required')
  const dictionary = new Map<string, number | null>()
  for (const row of dictionaryRows) {
    const word = row.word.toLowerCase()
    if (!word || (row.v_level !== null && (!Number.isInteger(row.v_level) || row.v_level < 0 || row.v_level > 11))) throw new Error('Invalid dictionary row')
    if (dictionary.has(word) && dictionary.get(word) !== row.v_level) throw new Error(`Conflicting dictionary rows: ${word}`)
    dictionary.set(word, row.v_level)
  }
  const including = coverage()
  const excluding = coverage()
  const outside = new Map<string, StoryWordFrequency>()
  const unknown = new Map<string, StoryWordFrequency>()
  for (const unit of edition.units) {
    const parsed = processText(unit.text, { excludeStopWords: false, minLemmaLength: 1 })
    for (const token of parsed.sentences.flatMap((sentence) => sentence.tokens)) {
      if (token.isPunctuation || !/[A-Za-z]/.test(token.surface)) continue
      const lemma = token.lemma.toLowerCase()
      const surface = token.surface.toLowerCase()
      const word = dictionary.has(lemma) ? lemma : dictionary.has(surface) ? surface : lemma
      const level = dictionary.get(word) ?? null
      const proper = token.pos === 'PROPN'
      const state = level === null ? 'unknown' : level >= min && level <= max ? 'within_range' : 'outside_range'
      for (const count of proper ? [including] : [including, excluding]) {
        count.tokens++
        count[state]++
        if (level !== null && level < min) count.below_range = (count.below_range ?? 0) + 1
        if (level !== null && level > max) count.above_range = (count.above_range ?? 0) + 1
        if (level !== null && level <= max) count.at_or_below_max = (count.at_or_below_max ?? 0) + 1
      }
      if (state !== 'within_range') {
        const list = state === 'unknown' ? unknown : outside
        const key = `${word}:${proper}`
        const entry = list.get(key) ?? { word, frequency: 0, v_level: level, proper_noun: proper }
        entry.frequency++
        list.set(key, entry)
      }
    }
  }
  for (const count of [including, excluding]) {
    count.within_range_ratio = count.tokens === 0 ? null : count.within_range / count.tokens
    count.at_or_below_max_ratio = count.tokens === 0 ? null : (count.at_or_below_max ?? 0) / count.tokens
  }
  const ordered = (values: Map<string, StoryWordFrequency>) => [...values.values()].sort((a, b) => b.frequency - a.frequency || a.word.localeCompare(b.word) || Number(a.proper_noun) - Number(b.proper_noun))
  const used = storyMeasurementWords(edition)
  return {
    schema: 'lcp-story/measurement@1', basis: 'dictionary_measurement', edition_sha256: editionSha256(edition),
    dictionary: {
      revision: dictionaryRevision,
      sha256: sha256Canonical(used.filter((word) => dictionary.has(word)).map((word) => ({ word, v_level: dictionary.get(word) }))),
      tokenizer: 'vocaflow-wlp', matching: 'lemma_then_surface',
    },
    target_range: { v_level_min: min, v_level_max: max },
    coverage: { including_proper_nouns: including, excluding_proper_nouns: excluding },
    outside_range: ordered(outside), unknown: ordered(unknown),
    units: edition.units.map((unit) => ({ unit_id: unit.unit_id, order: unit.order, title: unit.title, ...surfaceMetrics([unit.text]) })),
    totals: surfaceMetrics(edition.units.map((unit) => unit.text)),
    limitations: [
      'Coverage is token-weighted dictionary matching, not a readability pass threshold or measured CEFR.',
      'Unclassified and missing lemmas remain unknown; inflection, spelling and word sense may affect lookup.',
      'Proper nouns use automatic WLP POS tags and may be misclassified.',
      'The target range is an editorial input; dictionary coverage does not validate narrative quality.',
    ],
  }
}
