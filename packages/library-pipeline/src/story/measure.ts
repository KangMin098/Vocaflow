// packages/library-pipeline/src/story/measure.ts
// Dictionary-backed diagnostics for completed editions; never a pass threshold or CEFR claim.
import { sha256Canonical } from './canonical'
import { FUNCTION_WORDS, MEASUREMENT_ALGORITHM, measurementCandidates, measurementTokens } from './measure-lexicon'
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
  function_word_fallback?: number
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
  dictionary: { revision: string; sha256: string; tokenizer: 'vocaflow-wlp'; matching: 'lemma_then_surface' | 'surface_guarded_lemma_v2' }
  /** Absent on legacy reports; resource version/hash make new diagnostics reproducible. */
  algorithm?: typeof MEASUREMENT_ALGORITHM
  metrics?: { primary_coverage: 'at_or_below_max_ratio'; outside_range: 'above_max_only'; legacy_band: 'within_range_ratio' }
  grammar_markers?: { possessive_s: number; excluded_nonlexical: number }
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
    below_range: 0, above_range: 0, at_or_below_max: 0, at_or_below_max_ratio: null, function_word_fallback: 0 }
}

/** Reuses the WLP lemma/POS path; all function words and one-letter words count. */
export function storyMeasurementWords(edition: Pick<EditionArtifact, 'units'>): string[] {
  return [...new Set(measurementTokens(edition.units.map((unit) => unit.text)).tokens.flatMap(measurementCandidates))].sort()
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
  const parsed = measurementTokens(edition.units.map((unit) => unit.text))
  const names = new Set(parsed.tokens.filter((token) => token.capitalized && !FUNCTION_WORDS.has(token.surface)
    && (token.afterHonorific || token.adjacentName || (!token.sentenceFirst && token.pos === 'PROPN'))).map((token) => token.surface))
  for (const token of parsed.tokens) {
      const candidates = measurementCandidates(token)
      const word = candidates.find((candidate) => dictionary.get(candidate) != null) ?? candidates[0] ?? token.surface
      const fallback = dictionary.get(word) == null && FUNCTION_WORDS.has(token.surface)
      const level = dictionary.get(word) ?? (fallback ? 0 : null)
      const proper = token.capitalized && !FUNCTION_WORDS.has(token.surface)
        && (names.has(token.surface) || (token.pos === 'PROPN' && !candidates.some((candidate) => dictionary.has(candidate))))
      for (const count of proper ? [including] : [including, excluding]) {
        count.tokens++
        if (level === null) count.unknown++
        if (level !== null && level >= min && level <= max) count.within_range++
        // New outside_range is the difficulty list, never easier words below min.
        if (level !== null && level > max) count.outside_range++
        if (fallback) count.function_word_fallback = (count.function_word_fallback ?? 0) + 1
        if (level !== null && level < min) count.below_range = (count.below_range ?? 0) + 1
        if (level !== null && level > max) count.above_range = (count.above_range ?? 0) + 1
        if (level !== null && level <= max) count.at_or_below_max = (count.at_or_below_max ?? 0) + 1
      }
      if (level === null || level > max) {
        const list = level === null ? unknown : outside
        const key = `${word}:${proper}`
        const entry = list.get(key) ?? { word, frequency: 0, v_level: level, proper_noun: proper }
        entry.frequency++
        list.set(key, entry)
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
      tokenizer: 'vocaflow-wlp', matching: 'surface_guarded_lemma_v2',
    },
    algorithm: MEASUREMENT_ALGORITHM,
    metrics: { primary_coverage: 'at_or_below_max_ratio', outside_range: 'above_max_only', legacy_band: 'within_range_ratio' },
    grammar_markers: { possessive_s: parsed.possessiveMarkers, excluded_nonlexical: parsed.excludedNonlexical },
    target_range: { v_level_min: min, v_level_max: max },
    coverage: { including_proper_nouns: including, excluding_proper_nouns: excluding },
    outside_range: ordered(outside), unknown: ordered(unknown),
    units: edition.units.map((unit) => ({ unit_id: unit.unit_id, order: unit.order, title: unit.title, ...surfaceMetrics([unit.text]) })),
    totals: surfaceMetrics(edition.units.map((unit) => unit.text)),
    limitations: [
      'Coverage is token-weighted dictionary matching, not a readability pass threshold or measured CEFR.',
      'Missing/null closed-class function words use the versioned V0 fallback; other missing/unclassified lemmas remain unknown.',
      'Proper nouns use capitalization, name context and WLP tags with a sentence-initial common-word guard; ambiguity may remain.',
      'outside_range lists only words above the editorial maximum. within_range_ratio is a separate legacy band diagnostic.',
      'The target range is an editorial input; dictionary coverage does not validate narrative quality.',
    ],
  }
}
