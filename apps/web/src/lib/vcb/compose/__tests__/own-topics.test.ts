// apps/web/src/lib/vcb/compose/__tests__/own-topics.test.ts
import { describe, expect, it } from 'vitest'
import { ownTopicChapter, ownTopicRank, pickOwnTopicLinks } from '../own-topics'

describe('ownTopicChapter', () => {
  it('V-Level 을 4단계 챕터로 나눈다', () => {
    expect(ownTopicChapter('travel', '여행', 3)).toEqual({ key: 'topic:travel:basic', label: '여행 · 기초', rank: 0 })
    expect(ownTopicChapter('travel', '여행', 6).key).toBe('topic:travel:core')
    expect(ownTopicChapter('travel', '여행', 7).key).toBe('topic:travel:advanced')
    expect(ownTopicChapter('travel', '여행', 11).key).toBe('topic:travel:expert')
  })
  it('V-Level 이 없으면 마지막 단계', () => {
    expect(ownTopicChapter('sport', '스포츠', null)).toMatchObject({ key: 'topic:sport:expert', rank: 3 })
  })
})

describe('pickOwnTopicLinks', () => {
  it('대상 밖 링크를 버리고 주 주제(rank 1)를 앞세운다', () => {
    const picked = pickOwnTopicLinks(
      [
        { word: 'Ticket', category_id: 'leisure', rank_in_category: 2 },
        { word: 'ticket', category_id: 'travel', rank_in_category: 1 },
        { word: 'lion', category_id: 'animals', rank_in_category: 1 },
        { word: 'bat', category_id: 'sport', rank_in_category: null },
      ],
      new Set(['travel', 'leisure', 'sport']),
    )
    expect([...picked]).toEqual([
      ['ticket', 'travel'],
      ['bat', 'sport'],
    ])
  })
})

describe('ownTopicRank', () => {
  it('빈도 순위로 떨어지고 없으면 뒤로', () => {
    expect(ownTopicRank(120)).toBe(120)
    expect(ownTopicRank(null)).toBe(99999)
  })
})
