import { describe, expect, it } from 'vitest'

import { findLexemeSources } from '../source-lexeme-search'

const now = '2026-12-17T00:00:00Z'
function input(id: string, content: string, pending = false) {
  return { revision: 'r1', allowed: true, rights_expires_at: null,
    metadata: { id, title: 'An example', status: 'ready', article_v_level: 2, word_count: 164,
      register: 'news', cefr_level: 'B1', syntax_score: { score: 70 }, display_only: false,
      license_class: 'cc0', copyright_safe_in_kr: true,
      gate: pending ? null : {genre: 'art', purpose: 'library', verdict: 'use', publishable: true} },
    content }
}

describe('lexical source leads', () => {
  it('returns exact raw offsets, excludes embedded strings and prefers the base form', () => {
    const content = '😀\r\nWe chose and saved. A blend. Save this.'
    const r = findLexemeSources([input('a', content)], ['choose','lend','save'], now)
    expect(r.exact_whole_token.pairs).toBe(1)
    expect(r.with_inflections.pairs).toBe(2)
    expect(r.candidates[0]!.hits.map(h => content.slice(h.start,h.end))).toEqual(['chose','Save'])
    expect(JSON.stringify(r)).not.toContain('blend')
  })
  it('keeps unjudged sources separate and prioritises missing vocabulary', () => {
    const r = findLexemeSources([input('a','save'),input('b','saved',true),input('c','lent',true)], ['lend','save'], now)
    expect(r.candidates.map(x => x.id)).toEqual(['a'])
    expect(r.unjudged_review_only.map(x => x.id)).toEqual(['c','b'])
  })
  it('does not expose expired, blocked or defective rows', () => {
    const s = input('hold','We save.')
    const r = findLexemeSources([{...s,allowed:false},{...input('expired','We save.'),rights_expires_at:now},
      {...s,metadata:{...s.metadata,id:'unsafe',copyright_safe_in_kr:false}}, input('d','save\n\nsave')],
    ['save'], now)
    expect(r.candidates).toHaveLength(0)
    expect(r.unjudged_review_only).toHaveLength(0)
  })
  it('deduplicates across sources and keeps the eligible representative', () => {
    const r = findLexemeSources([input('a','Save   one.',true),input('b','Save one.')], ['save'], now)
    expect(r.candidates.map(x => x.id)).toEqual(['b'])
    expect(r.deduplicated).toBe(1)
    expect(r.unjudged_review_only).toHaveLength(0)
  })
  it('excludes ambiguous IDs before screening permissions or ranking', () => {
    const r = findLexemeSources([input('a','save'),{...input('a','saved'),revision:'r2'},
      input('b','save'),{...input('b','save'),allowed:false}], ['save'], now)
    expect(r.ambiguous_source_ids_excluded).toBe(2)
    expect(r.with_inflections.sources).toBe(0)
    expect(r.unjudged_review_only).toHaveLength(0)
  })
  it('skips missing metadata and identifies targets without inflection support', () => {
    const s = input('example','We sing.')
    const r = findLexemeSources([s, {...s,metadata:null}, {...s,metadata:undefined}] as unknown as typeof s[],
      ['sing','save'], now)
    expect(r.base_only_targets).toEqual(['sing'])
    expect(r.candidates.map(x => x.id)).toEqual(['example'])
  })
  it('rejects ambiguous or invalid queries', () => {
    expect(() => findLexemeSources([], ['lend','lent'], now)).toThrow('ambiguous_lexeme')
    expect(() => findLexemeSources([], ['lend'], 'bad')).toThrow('invalid_search_time')
  })
})
