// packages/library-pipeline/src/story/measure-lexicon.ts
// Measurement-only guards over WLP tokens; the shared tokenizer/lemmatizer is unchanged.
import { processText, type WlpToken } from '@vocaflow/wlp'

import { isInflection } from '../vocab/typeset'
import { sha256Canonical } from './canonical'

export const FUNCTION_WORD_RESOURCE = {
  version: 'story-function-words-v1',
  fallback_v_level: 0,
  words: ('a an the i you he she it we they me him her us them my your his its our their mine yours hers ours theirs '
    + 'myself yourself himself herself itself ourselves yourselves themselves oneself this that these those '
    + 'each either neither all both some any none every one another other such what who whom whose which whatever whoever '
    + 'whichever whomever anybody anyone anything everybody everyone everything somebody someone something nobody nothing '
    + 'and or but if as because since than though although while unless until whether '
    + 'in on at by for to of from with without about above below under between among through during before after '
    + 'around over behind near into upon onto out up down off along across against within beyond beside '
    + 'am is are was were be been being have has had do does did can could may might must shall should will would '
    + 'not no yes so now then here there how when where why').split(' ').sort(),
} as const
export const FUNCTION_WORDS: ReadonlySet<string> = new Set(FUNCTION_WORD_RESOURCE.words)
const HONORIFICS = ['mr', 'mrs', 'ms', 'dr', 'prof', 'st'] as const
const lexical = /^[a-z]+(?:['’-][a-z]+)*$/i
const titleCase = /^[A-Z][a-z]+$/

export interface MeasurementToken {
  surface: string
  lemma: string
  pos: string
  sentenceFirst: boolean
  capitalized: boolean
  afterHonorific: boolean
  adjacentName: boolean
  casefoldLemma?: string
}

function cleanedSurface(token: WlpToken): string | null {
  const raw = token.surface.replace(/’/g, "'")
  if (token.isPunctuation) return null
  // wink treats the sentence-final 'in.' as a single noun token. Recover a word,
  // while actual dotted abbreviations/initials remain nonlexical diagnostics.
  const word = raw.replace(/\.$/, '')
  if (HONORIFICS.includes(word.toLowerCase() as typeof HONORIFICS[number]) && raw.endsWith('.')) return null
  if (raw.includes('.') && (!raw.endsWith('.') || raw.slice(0, -1).includes('.'))) return null
  if (!lexical.test(word)) return null
  return word
}

export function measurementTokens(texts: readonly string[]): { tokens: MeasurementToken[]; possessiveMarkers: number; excludedNonlexical: number } {
  const tokens: MeasurementToken[] = []
  let possessiveMarkers = 0
  let excludedNonlexical = 0
  const casefolded = new Map<string, string>()
  for (const text of texts) {
    for (const sentence of processText(text, { excludeStopWords: false, minLemmaLength: 1 }).sentences) {
      const first = sentence.tokens.findIndex((token) => cleanedSurface(token) !== null)
      sentence.tokens.forEach((token, index) => {
        // Possessive 's carries grammar, not a separate content-word difficulty.
        if (/^['’]s$/i.test(token.surface) && token.pos === 'PART') { possessiveMarkers++; return }
        // Auxiliary contractions retain their WLP lemma (It's -> It + be).
        const contraction = /^['’](s|re|ve|ll|d|m)$/i.test(token.surface) && (token.pos === 'AUX' || token.pos === 'PRON')
        const negation = /^n['’]t$/i.test(token.surface)
        const surface = contraction ? token.lemma : negation ? 'not' : cleanedSurface(token)
        if (surface === null) { if (!token.isPunctuation) excludedNonlexical++; return }
        const lower = surface.toLowerCase()
        // Closed-class forms such as ourselves must not inherit the model's
        // malformed ourself. No content-word lemma is rewritten by this rule.
        const lemma = FUNCTION_WORDS.has(lower) ? lower : token.lemma.toLowerCase().replace(/’/g, "'").replace(/\.$/, '')
        const neighbor = (offset: number) => {
          const nearby = sentence.tokens[index + offset]
          return !!nearby && nearby.pos === 'PROPN' && titleCase.test(nearby.surface)
        }
        const previous = sentence.tokens[index - 1]?.surface.toLowerCase().replace(/\.$/, '')
        if (token.pos === 'PROPN' && index === first && !casefolded.has(lower)) {
          const folded = processText(lower).sentences[0]?.tokens[0]?.lemma
          if (folded && lexical.test(folded)) casefolded.set(lower, folded)
        }
        tokens.push({ surface: lower, lemma, pos: token.pos, sentenceFirst: index === first,
          capitalized: titleCase.test(surface), afterHonorific: HONORIFICS.includes(previous as typeof HONORIFICS[number]),
          adjacentName: neighbor(-1) || neighbor(1), casefoldLemma: token.pos === 'PROPN' && index === first ? casefolded.get(lower) : undefined })
      })
    }
  }
  return { tokens, possessiveMarkers, excludedNonlexical }
}

const monosyllableCvc = /^[^aeiou]*[aeiou][^aeiouwxy]$/
function validInflection(lemma: string, surface: string, pos: string): boolean {
  if (!lexical.test(lemma)) return false
  if (lemma === surface) return true
  // shin -> shinning, plan -> planning, hop -> hopping. The model's shin for
  // shining is rejected by orthography, not by a one-word exception list.
  if (monosyllableCvc.test(lemma) && (surface === `${lemma}ing` || surface === `${lemma}ed`)) return false
  return isInflection(lemma, surface, pos === 'ADJ' ? 'adjective' : pos === 'ADV' ? 'adverb' : null)
}

/** Candidate generation only. A candidate must also exist in the dictionary. */
export function measurementCandidates(token: MeasurementToken): string[] {
  const { surface, lemma, pos } = token
  if (FUNCTION_WORDS.has(surface)) return [surface]
  const alternatives: string[] = [surface, lemma, ...(token.casefoldLemma ? [token.casefoldLemma] : [])]
  if (/(?:VERB|NOUN|ADJ|ADV|PROPN)/.test(pos)) {
    for (const suffix of ['ing', 'ed', 'ies', 'ied', 'es', 's']) {
      if (!surface.endsWith(suffix)) continue
      const stem = surface.slice(0, -suffix.length)
      if (stem.length < 2) continue
      alternatives.push(stem, `${stem}e`)
      if (stem.endsWith('i')) alternatives.push(`${stem.slice(0, -1)}y`)
      if (/(.)\1$/.test(stem)) alternatives.push(stem.slice(0, -1))
    }
  }
  return [...new Set(alternatives)].filter((candidate) => {
    if (monosyllableCvc.test(candidate) && (surface === `${candidate}ing` || surface === `${candidate}ed`)) return false
    return (candidate === lemma || candidate === token.casefoldLemma) && lexical.test(candidate) || validInflection(candidate, surface, pos)
  })
}

export const MEASUREMENT_ALGORITHM = {
  version: 'story-measure-v2',
  function_words: FUNCTION_WORD_RESOURCE.version,
  inflections: 'dictionary-guarded-wlp-casefold-orthography-v1',
  proper_names: 'capitalization-context-and-initial-dictionary-guard-v2',
  tokenizer: 'wink-nlp@2.4.0/wink-eng-lite-web-model@1.8.1',
  resource_sha256: sha256Canonical({ function_words: FUNCTION_WORD_RESOURCE, honorifics: HONORIFICS,
    lexical: lexical.source, monosyllable_cvc: monosyllableCvc.source,
    inflection_resource: 'library-pipeline/vocab/typeset:isInflection', rules_version: 'story-measure-rules-v2' }),
} as const
