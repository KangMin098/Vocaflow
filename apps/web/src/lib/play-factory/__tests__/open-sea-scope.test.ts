// apps/web/src/lib/play-factory/__tests__/open-sea-scope.test.ts
// 범위 재설계 S1~S5(PLAY_SCOPE_KR_DESIGN §3.3·§4.2·§6.3·§7) — 열린 바다 다시 계산·내용 나이·열린 바다 재고·다음 앱 층.
import { describe, expect, it } from 'vitest'

import { readContentAge } from '@/lib/play-content/storyweaver-usage'

import { readNextAppLayer } from '../book-bundle'
import { OPEN_SEA_MIN_STOCK, openSeaReady, openSeaStock } from '../open-sea'
import { confirmContentAge, contentAgeCounts, contentAgeUpdateSql, draftContentAge, draftPlayUsage, mergeUsageRecompute } from '../usage-draft'

const NOW = '2026-12-16T12:00:00.000Z'

describe('mergeUsageRecompute — 저장된 초안에 열린 바다 열을 더한다', () => {
  const old = {
    read: { mode: 'together_to_alone', bands: ['3-4', '5-6'], status: 'draft', reason: 'x' },
    walk: { bands: [], status: 'rejected', reason: 'no pictures' },
    aloud: { bands: ['3-4'], status: 'draft' },
    basis: { stage: 2, newWords: 9, wordCount: 182, pictureOnly: true },
    ai_review: [{ kind: 'ai_review', verdict: 'agree' }],
  }
  it('adds open to draft entries, keeps rejected entries and unknown keys', () => {
    const m = mergeUsageRecompute(old, draftPlayUsage({ stage: 2, wordCount: 182, newWords: 9, pictureOnly: true }, NOW))!
    expect((m.read as { bands: string[] }).bands).toEqual(['3-4', '5-6', 'open'])
    expect(m.walk).toEqual(old.walk)
    expect(m.aloud).toEqual(old.aloud)
    expect(m.ai_review).toEqual(old.ai_review)
    expect(m.basis).toEqual(old.basis)
    expect(m.open_sea_recomputed).toBe(true)
  })
  it('adds a missing entry (stage 4 read) and leaves confirmed usage alone', () => {
    const m = mergeUsageRecompute({ aloud: { bands: ['5-6'], status: 'draft', mode: 'split' } }, draftPlayUsage({ stage: 4, wordCount: 500, newWords: 3, pictureOnly: true }, NOW))!
    expect(m.read).toMatchObject({ bands: ['open'], status: 'draft' })
    expect((m.aloud as { bands: string[] }).bands).toEqual(['5-6', 'open'])
    expect(mergeUsageRecompute({ ...old, confirmed_at: NOW }, draftPlayUsage({ stage: 2, wordCount: 182, newWords: 9, pictureOnly: true }, NOW))).toBeNull()
  })
  it('returns null when nothing changes (idempotent)', () => {
    const d = draftPlayUsage({ stage: 2, wordCount: 182, newWords: 9, pictureOnly: true }, NOW)
    const once = mergeUsageRecompute(old, d)!
    expect(mergeUsageRecompute(once, d)).toBeNull()
  })
})

describe('내용 나이 초안·확정', () => {
  it('stage is the base; older topics or long text move one step up; young topics stay young', () => {
    expect(draftContentAge({ stage: 1, wordCount: 100 }, NOW).value).toBe('preschool')
    expect(draftContentAge({ stage: 2, wordCount: 300 }, NOW).value).toBe('lower_primary')
    expect(draftContentAge({ stage: 3, wordCount: 300 }, NOW).value).toBe('middle_primary')
    expect(draftContentAge({ stage: 1, wordCount: 100, categories: ['Biographies'] }, NOW)).toMatchObject({ value: 'lower_primary', flags: ['older_topic'] })
    expect(draftContentAge({ stage: 2, wordCount: 700 }, NOW)).toMatchObject({ value: 'middle_primary', flags: ['long_text'] })
    expect(draftContentAge({ stage: 2, wordCount: 200, categories: ['Read-Aloud Stories'] }, NOW)).toMatchObject({ value: 'preschool', flags: ['young_topic'] })
    expect(draftContentAge({ stage: 4, wordCount: 2000, categories: ['History'] }, NOW).value).toBe('middle_primary')
    expect(draftContentAge({ stage: null, wordCount: null }, NOW)).toMatchObject({ value: null, flags: ['stage_unknown'] })
  })
  it('confirm records actor; read/count round-trip; SQL touches content_age only', () => {
    const r = confirmContentAge(draftContentAge({ stage: 1, wordCount: 10 }, NOW), 'lower_primary', 'admin-1', NOW)
    expect(r.ok && r.meta).toMatchObject({ value: 'lower_primary', status: 'confirmed', confirmed_by: 'admin-1' })
    expect(confirmContentAge(null, 'preschool', ' ', NOW).ok).toBe(false)
    const metas = [{ content_age: r.ok ? r.meta : null }, { content_age: draftContentAge({ stage: 3, wordCount: 1 }, NOW) }, {}]
    expect(readContentAge(metas[0])?.status).toBe('confirmed')
    const c = contentAgeCounts(metas)
    expect(c.lower_primary).toEqual({ draft: 0, confirmed: 1 })
    expect(c.middle_primary.draft).toBe(1)
    expect(c.none.draft).toBe(1)
    const sql = contentAgeUpdateSql([
      { id: '00000000-0000-0000-0000-000000000001', meta: { value: 'preschool', status: 'draft', basis: { stage: 1, wordCount: null, categories: ["Kid's"] } } },
      { id: 'bad', meta: { value: null, status: 'draft' } },
    ])
    expect(sql).toContain("'{content_age}'")
    expect(sql).toContain("Kid''s")
    expect(sql.split('\n')).toHaveLength(1)
  })
})

describe('열린 바다 재고', () => {
  const row = (swLevel: string | null, ageBand: string | null, loop: 'why' | 'find_count' | null = null, license = 'CC BY 4.0') => ({ swLevel, ageBand, loop, license })
  it('counts kids + CC BY per stage 2·3·4 by loop, shortfall against 90', () => {
    const s = openSeaStock([row('2', 'kids', 'why'), row('2', 'kids'), row('2', null), row('3', 'kids', 'find_count'), row('3', 'kids', 'why', 'All rights reserved'), row('1', 'kids'), row(null, 'kids')], { 2: 40 })
    const [s2, s3, s4] = s.stages
    expect(s2).toMatchObject({ stage: 2, imported: 3, usable: 2, unjudged: 1, openLoops: 1, catalogOnly: 40, shortfall: OPEN_SEA_MIN_STOCK - 2 })
    expect(s2!.byLoop.why).toBe(1)
    expect(s2!.byLoop.none).toBe(1)
    expect(s3).toMatchObject({ imported: 2, usable: 1, openLoops: 0 })
    expect(s4).toMatchObject({ imported: 0, usable: 0, shortfall: 90 })
    expect(s.total).toMatchObject({ imported: 5, usable: 3, catalogOnly: 40 })
    expect(openSeaReady(s.stages)).toBe(false)
    expect(openSeaReady(openSeaStock([row('2', 'kids'), row('3', 'kids'), row('4', 'kids')], {}, 1).stages)).toBe(true)
  })
})

describe('다음 앱 층 — 빈 자리', () => {
  it('reads an object or null; missing is null', () => {
    expect(readNextAppLayer({ schema: 'play-book-bundle@1' })).toBeNull()
    expect(readNextAppLayer({ next_app: null })).toBeNull()
    expect(readNextAppLayer({ next_app: [] })).toBeNull()
    expect(readNextAppLayer({ next_app: { schema: 'next-app@0' } })).toEqual({ schema: 'next-app@0' })
    expect(readNextAppLayer(null)).toBeNull()
  })
})
