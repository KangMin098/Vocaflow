// apps/web/src/lib/play-factory/__tests__/guide-draft-input.test.ts
import { describe, expect, it } from 'vitest'

import { guideReadiness, type PlayGuidePack } from '../guide-pack'
import { DRAFT_FIXES, DraftInputError, applyDraftRules, buildGuideDraftInput, classifyLoop, draftPageNotes } from '../guide-draft-input'
import { momentsFromLoop } from '../guide-templates'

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

const pg = (texts: [string, string][]) => texts.map(([text, alt], page) => ({ page, text, alt }))

describe('classifyLoop', () => {
  it('수 낱말·How many·그림 속 셀 것 → find_count, 신호와 사유를 남긴다', () => {
    const r = classifyLoop({ island: 1, pages: pg([['How many legs?', 'two birds on a branch'], ['Two legs. Four legs.', 'three dogs']]) })
    expect(r.kind).toBe('find_count')
    expect(r.signals.some((s) => s.startsWith('how_many'))).toBe(true)
    expect(r.signals.some((s) => s.startsWith('alt_countable'))).toBe(true)
    expect(r.reason).toMatch(/find_count/)
  })

  it('모양 낱말·되풀이 틀 → sort_pattern(섬 2)', () => {
    const pages = pg([['Cube cat is a cube.', 'a cube'], ['Cube cat sees a cone.', 'a cone'], ['Cube cat and cone cat.', 'same shape']])
    const r = classifyLoop({ island: 2, pages })
    expect(r.kind).toBe('sort_pattern')
    expect(r.signals.some((s) => s.startsWith('repeated_frame'))).toBe(true)
  })

  it('섬보다 높은 유형은 고르지 않는다 — 같은 본문이 섬 1 에서는 find_count', () => {
    const pages = pg([['The long snake is longer.', ''], ['The tall tree is taller. First, then last.', '']])
    expect(classifyLoop({ island: 3, pages }).kind).toBe('compare_order')
    expect(classifyLoop({ island: 1, pages }).kind).toBe('find_count')
  })

  it('신호가 없으면 find_count 기본과 그 사유', () => {
    const r = classifyLoop({ island: 1, pages: pg([['Hello.', '']]) })
    expect(r.kind).toBe('find_count')
    expect(r.signals).toEqual([])
    expect(r.reason).toMatch(/신호 없음/)
  })
})

describe('draftPageNotes', () => {
  it('언제나 미확정, 세기는 항목 수를 count 로', () => {
    const n = draftPageNotes('find_count', 3, [{ label: 'leg', x: 0.1, y: 0.2 }, { label: 'leg', x: 0.3, y: 0.2 }])!
    expect(n.count).toBe(2)
    expect(n.confirmed_by).toBeUndefined()
    expect(n.confirmed_at).toBeUndefined()
    expect(draftPageNotes('why', 1, [])).toBeUndefined()
  })
})

/** 2판 초안: 고리 → 근거 쪽 → 주석(미확정) → 고리에서 세 순간. */
const loopDraft = (island = 1): PlayGuidePack => {
  const loop = { kind: 'find_count' as const, question_en: 'How many legs?', options: [2, 4, 6], evidence_page: 2, check: { method: 'tap_count' as const, answer: 4 }, estimate_scored: false as const }
  return {
    version: 1, grade: 'B', island, learnKo: '다리를 세어 봐요', loop, linkKind: 'find',
    page_notes: draftPageNotes('find_count', 2, [1, 2, 3, 4].map((i) => ({ label: 'leg', x: i / 5, y: 0.5 }))),
    moments: momentsFromLoop(loop, { thing: 'legs', thingKo: '다리' }, 'find').moments,
  }
}

describe('applyDraftRules 2판', () => {
  it('고리 초안은 남고, 주석은 미확정이라 관문 사유는 page_notes.unconfirmed', () => {
    const r = applyDraftRules(loopDraft(), { pageCount: 5 })
    expect(r.dropped).toEqual([])
    expect(r.candidates).toBe(1)
    expect(r.guide.loop).toBeDefined()
    const miss = guideReadiness(r.guide, { pageCount: 5 }).missing
    expect(miss).toContain('page_notes.unconfirmed')
    expect(miss.some((m) => m.endsWith('free_question'))).toBe(false)
  })

  it('순간별 자유 질문을 걷고 기록한다(고침)', () => {
    const d = loopDraft()
    d.moments!.open!.answer = { kind: 'pick', pictures: [0, 1] }
    d.moments!.point!.answer = { kind: 'pick', pictures: [1, 2] }
    d.moments!.link!.answer = { kind: 'pick', pictures: [1, 2] }
    const r = applyDraftRules(d, { pageCount: 5 })
    expect(r.dropped).toEqual(['moments.open.free_question', 'moments.point.free_question', 'moments.link.free_question'])
    expect(r.dropped.every((x) => DRAFT_FIXES.has(x))).toBe(true)
    expect(r.guide.moments?.open?.answer).toBeUndefined()
    expect(r.guide.moments?.link?.answer).toEqual({ kind: 'did_it' })
    expect(d.moments!.open!.answer).toBeDefined() // 원본 보존
  })

  it('초안에 확정 표시가 있으면 걷는다', () => {
    const d = loopDraft()
    d.page_notes!.confirmed_by = 'u1'
    d.page_notes!.confirmed_at = '2026-12-15T00:00:00Z'
    const r = applyDraftRules(d, { pageCount: 5 })
    expect(r.dropped).toContain('page_notes.confirm_stripped')
    expect(r.guide.page_notes?.confirmed_by).toBeUndefined()
  })

  it('근거 쪽이 범위 밖이면 고리와 주석을 버린다', () => {
    const r = applyDraftRules(loopDraft(), { pageCount: 2 })
    expect(r.dropped).toEqual(['loop.no_evidence', 'page_notes.no_loop_page'])
    expect(r.guide.loop).toBeUndefined()
    expect(r.guide.page_notes).toBeUndefined()
  })

  it('섬보다 높은 고리 유형은 버린다', () => {
    const d = loopDraft()
    d.loop = { ...d.loop!, kind: 'compare_order', check: { method: 'side_by_side', answer: 'leg' } }
    expect(applyDraftRules(d, { pageCount: 5 }).dropped).toContain('loop.island_too_low')
  })
})

const legacy = (island: number): PlayGuidePack => ({
  version: 1, grade: 'B', island, learnKo: '씨앗이 자란다',
  question: { promptKo: '무엇이 나올까?', pictures: [0, 1], answer: 1, evidencePages: [1] },
  misconception: { childEn: 'Seeds eat food?', parentKo: '정말일까?', evidencePages: [1] },
})

describe('applyDraftRules 1판 재료(읽기만)', () => {
  it('근거가 맞으면 섬 4 이상에서 남긴다', () => {
    const r = applyDraftRules(legacy(5), { pageCount: 3 })
    expect(r.dropped).toEqual([])
    expect(r.candidates).toBe(2)
  })

  it('근거 쪽이 없거나 범위 밖이면 버리고, 정답이 보기 밖이면 질문을 버린다', () => {
    const d = legacy(5)
    d.question!.evidencePages = []
    d.misconception!.evidencePages = [9]
    expect(applyDraftRules(d, { pageCount: 3 }).dropped).toEqual(['question.no_evidence', 'misconception.no_evidence'])
    const e = legacy(5)
    e.question!.answer = 2
    expect(applyDraftRules(e, { pageCount: 3 }).dropped).toContain('question.bad_pictures')
  })

  it('섬 1~3 은 헷갈리는 생각을 두지 않는다', () => {
    expect(applyDraftRules(legacy(3), { pageCount: 3 }).dropped).toEqual(['misconception.island_rule'])
  })
})
