// apps/web/src/lib/play-factory/__tests__/guide-pipeline.test.ts
import { describe, expect, it } from 'vitest'

import type { PlayGuidePack } from '../guide-pack'
import { buildFeedbackBoard, buildGuidePipelineBoard, guidePipelineStage, guideRightsOk, type GuidePipelineBook, type GuidePipelineBundle } from '../guide-pipeline'

const book = (o: Partial<GuidePipelineBook> = {}): GuidePipelineBook => ({ id: 'b1', title: 'Book', status: 'published', license: 'CC BY 4.0', ageBand: 'kids', vLevel: 1, verdict: 'proceed', blocker: null, pageCount: 10, edition: null, ...o })

const moment = (k: 'open' | 'point' | 'link') => ({
  parentKo: k === 'point' ? '3쪽 고양이를 세어 볼까?' : '같이 볼까?', parentTipKo: '천천히', en: k === 'open' ? 'How many cats?' : 'I see a cat.', pipKo: '핍이 물어요', laterLineKo: '나중에 한 줄',
  ...(k === 'link' ? { answer: { kind: 'did_it' } as const } : {}), replies: ['a', 'b', 'c'],
})
const voice = { open: 'o.mp3', point: 'p.mp3', link: 'l.mp3', pipOpen: 'po.mp3', pipPoint: 'pp.mp3', pipLink: 'pl.mp3' }
const guide = (o: Partial<PlayGuidePack> = {}): PlayGuidePack => ({
  version: 1, grade: 'B', island: 2, learnKo: '고양이를 안다', producer: 'u1',
  loop: { kind: 'find_count', question_en: 'How many cats?', options: [2, 3, 4], evidence_page: 3, check: { method: 'tap_count', answer: 3 }, estimate_scored: false },
  page_notes: { page: 3, items: [{ label: 'cat', x: 10, y: 20 }, { label: 'cat', x: 40, y: 20 }, { label: 'cat', x: 70, y: 20 }], count: 3, confirmed_by: 'u1', confirmed_at: '2026-12-15T00:00:00Z' },
  linkKind: 'find', moments: { open: moment('open'), point: moment('point'), link: moment('link') } as PlayGuidePack['moments'], voice: voice as PlayGuidePack['voice'],
  reviews: [
    { role: 'english', actor: 'u2', revision: 1, decision: 'approved', similarityOk: true },
    { role: 'tone_safety', actor: 'u3', revision: 1, decision: 'approved', safetyChecklist: true },
  ] as PlayGuidePack['reviews'],
  ...o,
})
const q = { promptAudio: 'q.mp3', choices: [{ image: 'a', imageAlt: 'a' }, { image: 'b', imageAlt: 'b' }], answer: 'a' }
const bundle = (g: PlayGuidePack | undefined = guide(), o: Partial<GuidePipelineBundle> = {}): GuidePipelineBundle => ({
  status: 'approved', revision: 1,
  elements: { words: ['cat', 'dog', 'sun'], narration: [{ page: 1, audio: 'n.mp3' }], page_words: [{ page: 1, text: 'x', words: ['cat'] }], motto_questions: [q, q, q], guide: g } as GuidePipelineBundle['elements'],
  ...o,
})

describe('guidePipelineStage', () => {
  it('제외·막힘 → 1, 권리 → 2', () => {
    expect(guidePipelineStage(book({ verdict: 'exclude' }), null).stage).toBe(1)
    expect(guidePipelineStage(book({ blocker: '쪽 그림 없음' }), null).stage).toBe(1)
    expect(guidePipelineStage(book({ license: 'CC BY-NC 4.0' }), null).stage).toBe(2)
    expect(guidePipelineStage(book({ license: null }), null).stage).toBe(2)
  })
  it('쓰임·등급 → 3', () => {
    expect(guidePipelineStage(book({ verdict: 'check' }), null).stage).toBe(3)
    expect(guidePipelineStage(book({ ageBand: null }), null).stage).toBe(3)
    expect(guidePipelineStage(book({ vLevel: 3 }), bundle()).stage).toBe(3)
    expect(guidePipelineStage(book(), null).stage).toBe(3)
    const noGuide = bundle(); delete noGuide.elements.guide
    expect(guidePipelineStage(book(), noGuide).stage).toBe(3)
  })
  it('낱말 → 4, 본문 재료 → 5', () => {
    const b4 = bundle(); b4.elements.words = ['cat']
    expect(guidePipelineStage(book(), b4).stage).toBe(4)
    const b5 = bundle(); b5.elements.narration = []
    expect(guidePipelineStage(book(), b5).stage).toBe(5)
  })
  it('초안 → 6, 검수 → 7, 소리 → 8', () => {
    expect(guidePipelineStage(book(), bundle(guide({ learnKo: '' }))).stage).toBe(6)
    const noLoop = guidePipelineStage(book(), bundle(guide({ loop: undefined })))
    expect(noLoop.stage).toBe(6)
    expect(noLoop.why).toContain('loop')
    const g = guide(); g.page_notes = { ...g.page_notes!, confirmed_by: undefined }
    const unconfirmed = guidePipelineStage(book(), bundle(g))
    expect(unconfirmed.stage).toBe(7)
    expect(unconfirmed.why).toContain('사람 쪽 주석 확정 대기')
    const ai = guide(); ai.page_notes = { ...ai.page_notes!, confirmed_kind: 'ai_review' }
    expect(guidePipelineStage(book(), bundle(ai)).why).toContain('AI 확정만')
    expect(guidePipelineStage(book(), bundle(guide({ reviews: [] }))).stage).toBe(7)
    expect(guidePipelineStage(book(), bundle(guide({ voice: {} as PlayGuidePack['voice'] }))).stage).toBe(8)
  })
  it('발행 → 9, 제공 중 → 10', () => {
    expect(guidePipelineStage(book({ status: 'ready' }), bundle()).stage).toBe(9)
    expect(guidePipelineStage(book(), bundle(guide(), { status: 'in_review' })).stage).toBe(9)
    expect(guidePipelineStage(book(), bundle()).stage).toBe(10)
  })
  it('원문 V2 이상이어도 판 승인이면 넘어간다', () => {
    expect(guidePipelineStage(book({ vLevel: 3, edition: 'approved' }), bundle()).stage).toBe(10)
  })
})

describe('guideRightsOk', () => {
  it('CC BY·CC0·퍼블릭 도메인만', () => {
    expect(guideRightsOk('CC BY 4.0')).toBe(true)
    expect(guideRightsOk('CC0')).toBe(true)
    expect(guideRightsOk('Public Domain')).toBe(true)
    expect(guideRightsOk('CC BY-ND 4.0')).toBe(false)
    expect(guideRightsOk('All rights reserved')).toBe(false)
  })
})

describe('buildGuidePipelineBoard · buildFeedbackBoard', () => {
  it('단계 수와 레벨별 A·B 재고를 센다', () => {
    const board = buildGuidePipelineBoard([
      { book: book({ id: 'a' }), bundle: bundle() },
      { book: book({ id: 'b', status: 'ready' }), bundle: bundle() },
      { book: book({ id: 'c', license: null }), bundle: null },
    ])
    expect(board.counts[10]).toBe(1)
    expect(board.counts[9]).toBe(1)
    expect(board.counts[2]).toBe(1)
    expect(board.stock[1].B).toEqual({ served: 1, inPipe: 1, target: 45 })
    expect(board.stock[1].A.target).toBe(6)
    const fb = buildFeedbackBoard(board.rows)
    expect(fb.byBook).toHaveLength(2)
    expect(fb.byBook.every(s => s.status === 'unmeasured')).toBe(true)
    expect(fb.byLevel.map(s => s.key)).toEqual(['2'])
    expect(fb.byType.map(s => s.key)).toEqual(['find'])
    expect(fb.byLoop.map(s => s.key)).toEqual(['find_count'])
  })
  it('고리 유형별 재고 — 꾸러미 고리(제공·진행)와 책 판정(후보)', () => {
    const board = buildGuidePipelineBoard([
      { book: book({ id: 'a' }), bundle: bundle() },
      { book: book({ id: 'b', status: 'ready' }), bundle: bundle() },
      { book: book({ id: 'c', loop: { kind: 'sort_pattern', lowest_island: 2, signals: [], status: 'draft' } }), bundle: null },
      { book: book({ id: 'd', license: null, loop: { kind: 'compare_order', lowest_island: 3, signals: [], status: 'draft' } }), bundle: null },
    ])
    const by = Object.fromEntries(board.loopStock.map(l => [l.kind, l]))
    expect(board.loopStock.map(l => [l.kind, l.island])).toEqual([['find_count', 1], ['sort_pattern', 2], ['compare_order', 3]])
    expect(by.find_count).toMatchObject({ served: 1, inPipe: 1, candidates: 0, target: 51, shortage: 49 })
    expect(by.sort_pattern).toMatchObject({ candidates: 1, shortage: 50 })
    expect(by.compare_order).toMatchObject({ candidates: 0, shortage: 51 }) // 권리 막힘은 세지 않는다
  })
})
