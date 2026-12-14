// apps/web/src/lib/play-factory/__tests__/guide-draft-input.test.ts
import { describe, expect, it } from 'vitest'

import type { PlayGuidePack } from '../guide-pack'
import { DraftInputError, applyDraftRules, buildGuideDraftInput } from '../guide-draft-input'

const base = () => ({
  bookId: 'b1',
  island: 2,
  topic: '씨앗',
  pages: [{ page: 0, text: 'A seed.', alt: 'a seed in soil' }, { page: 1, text: 'It grows.', alt: 'a sprout' }],
  islandWords: ['seed'],
  activityKinds: ['observe'],
  abilityTags: ['observe'],
})

describe('buildGuideDraftInput', () => {
  it('허용 목록만으로 조립한다', () => {
    const r = buildGuideDraftInput(base())
    expect(r.pages).toHaveLength(2)
    expect(Object.keys(r).sort()).toEqual(['abilityTags', 'activityKinds', 'bookId', 'island', 'islandWords', 'pages', 'topic'])
  })

  it.each(['teacher_guide', 'usage_en', 'lesson_text', 'lessonPlan'])('모르는 키 %s 는 던진다', (k) => {
    expect(() => buildGuideDraftInput({ ...base(), [k]: 'Teacher says…' })).toThrow(DraftInputError)
  })

  it('쪽 안의 모르는 키도 던진다', () => {
    const b = base()
    expect(() => buildGuideDraftInput({ ...b, pages: [{ ...b.pages[0], teacher_note: 'x' }] })).toThrow(/허용 목록/)
  })

  it('모르는 유형·표시, 잘못된 섬은 던진다', () => {
    expect(() => buildGuideDraftInput({ ...base(), activityKinds: ['sing'] })).toThrow()
    expect(() => buildGuideDraftInput({ ...base(), abilityTags: ['memorize'] })).toThrow()
    expect(() => buildGuideDraftInput({ ...base(), island: 9 })).toThrow()
    expect(() => buildGuideDraftInput(null)).toThrow()
  })
})

const draft = (island: number): PlayGuidePack => ({
  version: 1, grade: 'B', island, learnKo: '씨앗이 자란다',
  question: { promptKo: '무엇이 나올까?', pictures: [0, 1], answer: 1, evidencePages: [1] },
  misconception: { childEn: 'Seeds eat food?', parentKo: '정말일까?', evidencePages: [1] },
  moments: {
    open: { parentKo: 'a', parentTipKo: 'b', en: 'c', pipKo: 'd', answer: { kind: 'pick', pictures: [0, 1] } },
    point: { parentKo: 'a', parentTipKo: 'b', en: 'c', pipKo: 'd', answer: { kind: 'pick', pictures: [1, 2] } },
  },
})

describe('applyDraftRules', () => {
  it('근거가 맞으면 섬 4 이상에서 남긴다', () => {
    const r = applyDraftRules(draft(5), { pageCount: 3 })
    expect(r.dropped).toEqual([])
    expect(r.candidates).toBe(2)
    expect(r.guide.question).toBeDefined()
    expect(r.guide.misconception).toBeDefined()
  })

  it('근거 쪽이 없거나 범위 밖이면 버린다', () => {
    const d = draft(5)
    d.question!.evidencePages = []
    d.misconception!.evidencePages = [9]
    const r = applyDraftRules(d, { pageCount: 3 })
    expect(r.guide.question).toBeUndefined()
    expect(r.guide.misconception).toBeUndefined()
    expect(r.dropped).toEqual(['question.no_evidence', 'misconception.no_evidence'])
    expect(d.question).toBeDefined() // 원본 보존
  })

  it('정답이 보기 밖이면 질문을 버린다', () => {
    const d = draft(5)
    d.question!.answer = 2
    expect(applyDraftRules(d, { pageCount: 3 }).dropped).toContain('question.bad_pictures')
  })

  it('섬 1~3: 헷갈리는 생각을 버리고 짚기를 열기 그림 다시 찾기로 맞춘다', () => {
    const r = applyDraftRules(draft(3), { pageCount: 3 })
    expect(r.guide.misconception).toBeUndefined()
    expect(r.dropped).toEqual(['misconception.island_rule', 'point.find_again'])
    expect(r.guide.moments?.point?.answer).toEqual({ kind: 'pick', pictures: [0, 1] })
  })
})
