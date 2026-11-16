// apps/web/src/app/admin/curation/__tests__/story-operations.test.tsx
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { StorySlotRow } from '@/lib/library/story/types'

vi.mock('../story-actions', () => ({ registerStoryCandidateAction: vi.fn(), submitStoryReviewAction: vi.fn() }))
vi.mock('../redesign-actions', () => ({ arrangeStorySeriesAction: vi.fn(), storeStoryMeasurementAction: vi.fn(), measureStoryVersionAction: vi.fn() }))
import { StoryMeasurementView, StoryProductionBoard } from '../StoryOperations'
import { productionState, productionSummary, validSeries } from '../story-operations'

const base: StorySlotRow = { slot_id: 's1', work_key: 'blue-carbuncle', edition_key: 'easy-b1', kind: 'easy_reader', coverage: 'complete_work', source_id: 'src', policy_id: 'policy', latest_version_id: null, version_count: 0, review_count: 0, qualifying_review_count: 0, live_release_key: null, withdrawn_release_count: 0 }

describe('Story production operations', () => {
  it('does not count empty edition slots as submitted stories', () => {
    const rows = [base, { ...base, slot_id: 's2', edition_key: 'story-b2', latest_version_id: 'v2', version_count: 1 }]
    expect(productionSummary(rows)).toEqual({ slots: 2, submitted: 1, live: 0, works: 1 })
    const html = renderToString(createElement(StoryProductionBoard, { slots: rows, onSelect: vi.fn() }))
    expect(html).toContain('자리만 있음')
    expect(html).toContain('본문 제출 · 독립 검수 대기')
  })
  it('does not claim cumulative reviews qualify the current version', () => {
    expect(productionState({ ...base, latest_version_id: 'v2', review_count: 3, qualifying_review_count: 1 })).toBe('검수 있음 · 현재 판 확인')
  })
  it('validates series release keys and positions', () => {
    expect(validSeries([{ series_key: 'holmes', title: 'Holmes', entries: [{ release_key: `lsr_${'a'.repeat(32)}`, position: 0 }] }])).toBe(true)
    expect(validSeries([{ series_key: 'holmes', title: 'Holmes', entries: [{ release_key: 'arbitrary', position: 0 }] }])).toBe(false)
  })
  it('shows measured coverage and unknowns without turning them into pass scores', () => {
    const html = renderToString(createElement(StoryMeasurementView, { report: {
      target_range: { v_level_min: 5, v_level_max: 6 },
      coverage: { including_proper_nouns: { within_range_ratio: .9 }, excluding_proper_nouns: { within_range_ratio: null } },
      units: [{ unit_id: 'u1', order: 1, title: 'A Hat', words: 310, sentences: 31, mean_sentence_words: 10 }],
      outside_range: [{ word: 'carbuncle', frequency: 2, v_level: 10, proper_noun: false }], unknown: [],
    } }))
    expect(html).toContain('90.0%')
    expect(html).toContain('계산 불가')
    expect(html).toContain('carbuncle')
    expect(html).toContain('합격 판정이 아닙니다')
    expect(html).not.toContain('aria-label="목표 상한 이하 비율"')
    expect(html).toContain('이 보고에는 상한 이하 비율이 없습니다')
    expect(html).toContain('상한 초과 낱말만')
  })
  it('distinguishes low literal band coverage from high coverage at or below the target ceiling', () => {
    const group = { within_range_ratio: .032, at_or_below_max_ratio: .978, below_range: 946, above_range: 22 }
    const html = renderToString(createElement(StoryMeasurementView, { report: {
      target_range: { v_level_min: 5, v_level_max: 6 },
      coverage: { including_proper_nouns: group, excluding_proper_nouns: group },
      outside_range: [], unknown: [], units: [],
    } }))
    const readable = html.replace(/<!-- -->/g, '')
    expect(readable).toContain('목표 상한 V6 이하')
    expect(html).toContain('97.8%')
    expect(html).toContain('V5–6 구간 일치')
    expect(html).toContain('3.2%')
    expect(html.indexOf('97.8%')).toBeLessThan(html.indexOf('3.2%'))
    expect(readable).toContain('기초 어휘 946회 · 상한 초과 22')
    expect(html).toContain('목표 상한보다 어려운 낱말')
    expect(html).not.toContain('목표 구간 밖(아래·위)')
    expect(html).not.toContain('이 보고에는 상한 이하 비율이 없습니다')
  })
  it('shows only genuinely harder words before surface metrics, even for a legacy report', () => {
    const html = renderToString(createElement(StoryMeasurementView, { report: {
      target_range: { v_level_min: 5, v_level_max: 6 },
      coverage: {}, units: [{ order: 1, title: 'Length table' }], unknown: [],
      outside_range: [{ word: 'ordinary-basic-word', v_level: 1, frequency: 40 }, { word: 'carbuncle', v_level: 10, frequency: 2 }],
    } }))
    expect(html).toContain('carbuncle')
    expect(html).not.toContain('ordinary-basic-word')
    expect(html.indexOf('carbuncle')).toBeLessThan(html.indexOf('Length table'))
  })
})
