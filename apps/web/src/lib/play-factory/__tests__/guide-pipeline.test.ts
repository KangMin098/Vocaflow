// apps/web/src/lib/play-factory/__tests__/guide-pipeline.test.ts
import { describe, expect, it } from 'vitest'

import type { PlayGuidePack } from '../guide-pack'
import { buildFeedbackBoard, buildGuidePipelineBoard, guidePipelineStage, guideRightsOk, type GuidePipelineBook, type GuidePipelineBundle } from '../guide-pipeline'

const book = (o: Partial<GuidePipelineBook> = {}): GuidePipelineBook => ({ id: 'b1', title: 'Book', status: 'published', license: 'CC BY 4.0', ageBand: 'kids', vLevel: 1, verdict: 'proceed', blocker: null, pageCount: 10, edition: null, ...o })

const moment = (k: 'open' | 'point' | 'link') => ({
  parentKo: '같이 볼까?', parentTipKo: '천천히', en: 'I see a cat.', pipKo: '핍이 물어요', laterLineKo: '나중에 한 줄',
  answer: k === 'link' ? ({ kind: 'did_it' } as const) : ({ kind: 'pick', pictures: [1, 2] } as const), replies: ['a', 'b', 'c'],
})
const voice = { open: 'o.mp3', point: 'p.mp3', link: 'l.mp3', pipOpen: 'po.mp3', pipPoint: 'pp.mp3', pipLink: 'pl.mp3' }
const guide = (o: Partial<PlayGuidePack> = {}): PlayGuidePack => ({
  version: 1, grade: 'B', island: 2, learnKo: '고양이를 안다', producer: 'u1',
  question: { promptKo: '어디?', pictures: [1, 2], answer: 1, evidencePages: [3] } as PlayGuidePack['question'],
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
  elements: { words: ['cat', 'dog', 'sun'], narration: [{ page: 0, audio: 'n.mp3' }], page_words: [{ page: 0, text: 'x', words: ['cat'] }], motto_questions: [q, q, q], guide: g } as GuidePipelineBundle['elements'],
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
  })
})
