// apps/web/src/lib/play-factory/__tests__/usage-draft.test.ts
import { describe, expect, it } from 'vitest'

import { readPlayUsage, storyWordGateMissing, usageJudged, withPlayUsage } from '@/lib/play-content/storyweaver-usage'
import { bridgeNeeded, buildUsageCoverage, confirmPlayUsage, draftPlayUsage, ladderNewWords, usageUpdateSql } from '../usage-draft'

const NOW = '2026-12-15T00:00:00.000Z'
const d = (stage: number | null, wordCount: number | null = 100, newWords: number | null = 3, pictureOnly = true, ccBy = false) => draftPlayUsage({ stage, wordCount, newWords, pictureOnly, ccBy }, NOW)

describe('draftPlayUsage — §3.2 table', () => {
  it('stage 1: walk 1-2, aloud 1-4, read 3-6 + open sea', () => {
    const u = d(1)
    expect(u.walk?.bands).toEqual(['1-2'])
    expect(u.aloud?.bands).toEqual(['1-2', '3-4'])
    expect(u.read).toMatchObject({ bands: ['3-4', '5-6', 'open'], mode: 'together_to_alone', status: 'draft' })
    expect(u.flags).toBeUndefined()
  })
  it('stage 3 skips islands 1-2 and reads in open sea; stage 4 aloud 5-6 + open, read together only in open sea', () => {
    expect(d(3).walk).toBeUndefined()
    expect(d(3).aloud?.bands).toEqual(['3-4', '5-6'])
    expect(d(3).read).toMatchObject({ bands: ['5-6', 'open'], mode: 'together_to_alone' })
    expect(d(2).read?.bands).toEqual(['3-4', '5-6', 'open'])
    const u4 = d(4)
    expect(u4.aloud).toMatchObject({ bands: ['5-6', 'open'], mode: 'split' })
    expect(u4.read).toMatchObject({ bands: ['open'], mode: 'together' })
    expect(u4.flags).toContain('alone_next_app')
  })
  it('wordless book: picture walk only when pictures carry meaning', () => {
    expect(d(0).walk?.bands).toEqual(['1-2', '3-4', '5-6', 'open'])
    // 보완(2026-12-21 저녁) — 글 없는 책은 그림 산책 초안(섬 1~2). 그림 표시가 없으면 넓히지 않고 1-2 만
    expect(d(0, null, null, false).walk?.bands).toEqual(['1-2'])
    expect(d(0, null, null, false).walk?.status).not.toBe('rejected')
  })
  it('length rule splits over band limit; >1000 offers abridged only for CC BY', () => {
    const u = d(1, 200)
    expect(u.aloud?.mode).toBe('split')
    expect(u.flags).toContain('split.aloud:1-2')
    expect(u.flags).not.toContain('split.aloud:3-4')
    expect(d(2, 1200).play_edition).toBeUndefined()
    expect(d(2, 1200, 3, true, true).play_edition?.status).toBe('draft')
    expect(d(2, 1200).flags).toContain('over_1000')
  })
  it('flags bridge books by context-exposure share (new words beyond 8 pre-meet) and unknowns', () => {
    // 100낱말 책: 문맥 낱말 5개(5%)까지 통과, 6개(6%) 다리 필요
    expect(d(1, 100, 13).flags ?? []).not.toContain('bridge_needed')
    expect(d(1, 100, 14).flags).toContain('bridge_needed')
    expect(d(1, 100, 8).flags ?? []).not.toContain('bridge_needed')
    // 본문 토큰이 있으면 그것이 분모 · 길이를 모르면 문맥 11개 초과
    expect(draftPlayUsage({ stage: 1, wordCount: 100, newWords: 14, pictureOnly: true, tokens: 400 }, NOW).flags ?? []).not.toContain('bridge_needed')
    expect(draftPlayUsage({ stage: 1, wordCount: 100, newWords: 14, pictureOnly: true, tokens: 400 }, NOW).basis?.tokens).toBe(400)
    expect(bridgeNeeded(19, null)).toBe(false)
    expect(bridgeNeeded(20, null)).toBe(true)
    expect(d(1, null, null).flags).toEqual(expect.arrayContaining(['word_count_unknown', 'new_words_unknown']))
    expect(d(null).flags).toEqual(['stage_unknown'])
  })
})

describe('ladderNewWords', () => {
  it('counts new lemmas per book in ladder order within each stage, known words excluded', () => {
    const m = ladderNewWords([
      { id: 'a', group: 1, texts: ['The cat runs. The cat ran.'] },
      { id: 'b', group: 1, texts: ['The cat runs to a big mango tree. Mangoes!'] },
      { id: 'c', group: 2, texts: ['A dog.'] },
      { id: 'x', group: null, texts: ['ignored'] },
      { id: 'e', group: 1, texts: [] },
    ], ['the', 'a'])
    expect(m.get('a')).toEqual({ newWords: 2, tokens: 6, order: 1, groupSize: 2 }) // cat · run
    expect(m.get('b')?.newWords).toBe(4) // to · big · mango · tree
    expect(m.get('c')).toMatchObject({ newWords: 1, order: 1, groupSize: 1 })
    expect(m.has('x')).toBe(false)
    expect(m.has('e')).toBe(false)
  })
})

describe('confirmPlayUsage', () => {
  it('confirms drafts and records actor', () => {
    const r = confirmPlayUsage(d(1), 'admin-1', NOW)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.usage.walk?.status).toBe('confirmed')
    expect(r.usage.confirmed_by).toBe('admin-1')
    expect(usageJudged(r.usage)).toBe(true)
    expect(usageJudged(d(1))).toBe(false)
  })
  it('rejection needs a reason; unknown stage cannot be confirmed', () => {
    expect(confirmPlayUsage(d(1), 'a', NOW, { read: { status: 'rejected' } }).ok).toBe(false)
    expect(confirmPlayUsage(d(1), 'a', NOW, { read: { status: 'rejected', reason: '내용 나이' } }).ok).toBe(true)
    expect(confirmPlayUsage(d(null), 'a', NOW).ok).toBe(false)
    expect(confirmPlayUsage(d(1), ' ', NOW).ok).toBe(false)
  })
})

describe('contract read/write keeps other keys', () => {
  it('withPlayUsage preserves curation_meta keys and round-trips', () => {
    const meta = { storyweaver: { level: '1' }, rights: 'cc-by' }
    const next = withPlayUsage(meta, d(1))
    expect(next.storyweaver).toEqual({ level: '1' })
    expect(readPlayUsage(next)?.walk?.bands).toEqual(['1-2'])
    expect(readPlayUsage({ play_usage: { walk: { status: 'bogus', bands: [] } } })?.walk).toBeUndefined()
  })
  it('usageUpdateSql uses jsonb_set on play_usage only and escapes quotes', () => {
    const sql = usageUpdateSql([{ id: '00000000-0000-0000-0000-000000000001', usage: { ...d(1), flags: ["it's"] } }, { id: 'bad', usage: d(1) }])
    expect(sql).toContain("'{play_usage}'")
    expect(sql).toContain("it''s")
    expect(sql.split('\n')).toHaveLength(1)
  })
})

describe('story word gate', () => {
  it('needs dictionary, kid_safe, sound and picture (abstract words skip picture)', () => {
    expect(storyWordGateMissing({ word: 'x', inDictionary: true, kidSafe: true, sound: true, picture: true })).toEqual([])
    expect(storyWordGateMissing({ word: 'x', inDictionary: false, kidSafe: false, sound: false, picture: false })).toEqual(['dictionary', 'kid_safe', 'sound', 'picture'])
    expect(storyWordGateMissing({ word: 'idea', inDictionary: true, kidSafe: true, sound: true, picture: false, abstract: true })).toEqual([])
  })
})

describe('buildUsageCoverage', () => {
  it('counts judged / with use / published by stage and band, and word coverage', () => {
    const c1 = confirmPlayUsage(d(1), 'a', NOW)
    const conf = c1.ok ? c1.usage : null
    const cov = buildUsageCoverage([
      { stage: 1, meta: { play_usage: conf }, published: true },
      { stage: 1, meta: { play_usage: d(1) }, published: false },
      { stage: null, meta: {}, published: false },
    ], ['cat', 'meerkat', 'Heap'], ['cat', 'heap'])
    expect(cov.total).toEqual({ total: 3, judged: 1, withUse: 1, published: 1 })
    expect(cov.byStage['1']).toEqual({ total: 2, judged: 1, withUse: 1, published: 1 })
    expect(cov.byStage.none.total).toBe(1)
    expect(cov.byBand).toEqual({ '1-2': 1, '3-4': 1, '5-6': 1, open: 1 })
    expect(cov.words).toEqual({ used: 3, gated: 2, pending: 1, ratio: 2 / 3 })
  })
})
