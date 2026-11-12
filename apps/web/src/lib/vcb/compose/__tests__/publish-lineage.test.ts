// apps/web/src/lib/vcb/compose/__tests__/publish-lineage.test.ts
// 계보 전방 기록(C1-01) — 컴포저 발행이 curation_query.lineage.run_ref 를 남기는지(가짜 클라이언트, DB 없음).
import type { SupabaseClient } from '@supabase/supabase-js'
import { wordSetHasRunReference } from '@vocaflow/library-pipeline/lineage-forward'
import { describe, expect, it } from 'vitest'

import { getBlueprint } from '../blueprints'
import { compose } from '../compose'
import { publishComposedSet } from '../publish'
import type { CandidateWord } from '../types'

function word(w: string): CandidateWord {
  return {
    word: w, lemma: null, meaning_ko: '테스트 뜻', pos: 'noun', primary_pos: 'noun', cefr_level: 'B1',
    v_level: 5, frequency_rank: 1000, frequency_band: 'top2k', word_register: 'standard', ipa: `/${w}/`,
    audio_url: null, image_url: null, example_en: `A sentence with ${w}.`, collocations: [], synonyms: [],
    antonyms: [], homophones: [], rhyme_key: null, sense_count: 1, mnemonic_ko: null, korean_learner_note: null,
    base_word: null, derivation_suffix: null, derived_forms: [], inflected_forms: [], verified: true,
  }
}

interface Call { table: string; op: string; payload?: unknown }

function fakeClient(existing: { id: string; version: number } | null) {
  const calls: Call[] = []
  const client = {
    from(table: string) {
      const b: Record<string, unknown> = {}
      let op = 'select'
      const ok = () => Promise.resolve({ data: null, error: null })
      Object.assign(b, {
        select: () => b,
        eq: () => (op === 'select' ? b : ok()),
        maybeSingle: () => Promise.resolve({ data: existing, error: null }),
        insert: (payload: unknown) => {
          op = 'insert'
          calls.push({ table, op, payload })
          return table === 'shared_word_sets'
            ? { select: () => ({ single: () => Promise.resolve({ data: { id: 'new-set' }, error: null }) }) }
            : ok()
        },
        update: (payload: unknown) => { op = 'update'; calls.push({ table, op, payload }); return b },
        delete: () => { op = 'delete'; calls.push({ table, op }); return b },
      })
      return b
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

const NOW = '2026-11-12T03:04:05.000Z'

describe('publishComposedSet — 계보 run 참조', () => {
  const set = compose(getBlueprint('confusable')!.build({ count: 2 }), [word('affect'), word('effect')])

  it('새 세트: run_ref·producer·recorded_at 을 curation_query.lineage 에 쓴다', async () => {
    const { client, calls } = fakeClient(null)
    const out = await publishComposedSet(client, set, { force: true, now: NOW })
    expect(out.ok).toBe(true)
    const ins = calls.find((c) => c.table === 'shared_word_sets' && c.op === 'insert')!
    const row = ins.payload as { slug: string; source_run_id?: number | null; curation_query: Record<string, unknown> }
    expect(row.curation_query.lineage).toEqual({
      run_ref: `compose:${row.slug}:v1:${NOW}`,
      producer: 'lib/vcb/compose/publish.ts',
      recorded_at: NOW,
    })
    expect(row.curation_query.generated_by).toBe('lib/vcb/compose/publish.ts')
    expect(wordSetHasRunReference(row)).toBe(true)
  })

  it('재발행: 버전이 오르고 run_ref 도 새 실행을 가리킨다', async () => {
    const { client, calls } = fakeClient({ id: 'old', version: 4 })
    await publishComposedSet(client, set, { force: true, now: NOW })
    const up = calls.find((c) => c.table === 'shared_word_sets' && c.op === 'update')!
    const row = up.payload as { curation_query: { lineage: { run_ref: string } } }
    expect(row.curation_query.lineage.run_ref).toMatch(/:v5:2026-11-12T03:04:05\.000Z$/)
  })
})
