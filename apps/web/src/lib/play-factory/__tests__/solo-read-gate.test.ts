// apps/web/src/lib/play-factory/__tests__/solo-read-gate.test.ts
// 계약 판 19 §46 — 혼자 읽기 관문(낭독 없이 열린 바다 · AI 한 번) · evalOpenBook 고름 · 재고(열린 바다에만) 회귀.
import { describe, expect, it } from 'vitest'
import { aiOnce, readDevGates, readSoloReadLayer, soloReadGate, type AiJudge, type SoloReadGateInput, type SoloReadLayer } from '../open-book-gate'
import { bookPagesSha, readAloudQuestionsSha } from '../open-book-sha'
import { evalOpenBook } from '../open-book-eval'
import { bandsOf, devOpenOf, devOpenForIsland, unmet, type StockBook } from '../band-stock'

const j = (sha: string, verdict: 'agree' | 'reject' = 'agree', model = 'claude-opus-5-5', actor = 'claude-solo-read-judge-r30'): AiJudge => ({ kind: 'ai_review', model, actor, at: '2026-12-27T12:00:00Z', verdict, sha })
const ills = [{ idx: 0, url: 'https://x/0.webp', alt: 'Mia has a red kite.' }, { idx: 1, url: 'https://x/1.webp', alt: 'The kite flies up high.' }, { idx: 2, url: 'https://x/2.webp', alt: 'Mia runs to the park.' }]
const pages = ills.map((i) => ({ text: i.alt, image: true }))
const pagesSha = bookPagesSha(ills.map((i) => ({ text: i.alt, url: i.url })))
const questions = [{ prompt_ko: '연이 높이 나는 그림은 무엇인가요?', choices: [0, 1], answer: 1, evidence: { illustration: 1, basis: 'text' as const, quote: 'The kite flies up high.' } }]
const qSha = readAloudQuestionsSha(questions)
const layer: SoloReadLayer = { version: 1, bands: ['open'], questions, question_judges: [j(qSha)], text_picture_judges: [j(pagesSha)], usage_judges: [j(pagesSha)], point_only: ['kite'], sound: 'waiting' }
const base = (): SoloReadGateInput => ({ kidsRightsOk: true, pages, layer, questionsSha: qSha, pagesSha, premeetWords: ['kite'] })

describe('aiOnce — AI 한 번', () => {
  it('현재 sha 의 agree 하나면 된다 · 같은 sha 의 reject 가 있으면 아니다 · 낡은 sha 는 세지 않는다', () => {
    expect(aiOnce([j('s')], 's')).toBe(true)
    expect(aiOnce([j('s'), j('s', 'reject', 'gpt-6-codex', 'codex')], 's')).toBe(false)
    expect(aiOnce([j('old')], 's')).toBe(false)
    expect(aiOnce([{ ...j('s'), kind: 'human' as never }], 's')).toBe(false)
    expect(aiOnce([j('s')], null)).toBe(false)
  })
})

describe('soloReadGate — 낭독 없이', () => {
  it('모두 채우면 통과(낭독 칸이 없어도)', () => expect(soloReadGate(base())).toEqual({ ok: true, reasons: [] }))
  it('조건마다 따로 막는다', () => {
    expect(soloReadGate({ ...base(), kidsRightsOk: false }).reasons).toEqual(['kids_rights'])
    expect(soloReadGate({ ...base(), layer: { ...layer, bands: ['moon'] } }).reasons).toEqual(['usage'])
    expect(soloReadGate({ ...base(), layer: { ...layer, bands: [] } }).reasons).toEqual(['usage'])
    // 56차 §69: 섬 구간(자체 유닛 이야기)도 혼자 읽기 쓰임 구간이다
    expect(soloReadGate({ ...base(), layer: { ...layer, bands: ['5-6'] } })).toEqual({ ok: true, reasons: [] })
    expect(soloReadGate({ ...base(), layer: { ...layer, usage_judges: [] } }).reasons).toEqual(['usage'])
    expect(soloReadGate({ ...base(), layer: { ...layer, point_only: [] } }).reasons).toEqual(['premeet.point_only'])
    expect(soloReadGate({ ...base(), layer: { ...layer, text_picture_judges: [j(pagesSha, 'reject')] } }).reasons).toEqual(['text_picture'])
    expect(soloReadGate({ ...base(), layer: { ...layer, questions: [] } }).reasons).toContain('question.none')
    const q2 = [{ ...questions[0], prompt_ko: '연은 어디에 있나요?' }]
    expect(soloReadGate({ ...base(), layer: { ...layer, questions: q2 }, questionsSha: readAloudQuestionsSha(q2) }).reasons).toEqual(['question.ai_once'])
    expect(soloReadGate({ ...base(), pages: [pages[0], { text: 'x', image: false }, pages[2]] }).reasons).toContain('pages.image_missing')
  })
})

describe('evalOpenBook — 혼자 읽기 층', () => {
  const book = { license_ok: true, age_band: 'kids', illustrations: ills }
  it('낭독 없는 꾸러미 + solo_read 층 → kind solo_read 통과', () => {
    const r = evalOpenBook({ premeet: { words: [{ word: 'kite' }] }, solo_read: layer }, book, false, { wordClip: () => null })
    expect(r).toEqual({ kind: 'solo_read', ok: true, reasons: [] })
  })
  it('층이 없으면 읽어 줄 책 관문 그대로', () => {
    const r = evalOpenBook({ premeet: { words: [{ word: 'kite' }] } }, book, false, { wordClip: () => null })
    expect(r.kind).toBe('read_aloud')
    expect(r.ok).toBe(false)
  })
  it('readSoloReadLayer 는 모양이 아니면 null · 소리 표시 기본 waiting', () => {
    expect(readSoloReadLayer({ solo_read: { version: 2, questions: [] } })).toBeNull()
    expect(readSoloReadLayer({ solo_read: { ...layer, sound: undefined } })?.sound).toBe('waiting')
  })
  it('개발 발행 관문 표시에 solo_read 를 읽는다', () => {
    expect(readDevGates({ release: 'dev', dev_gates: ['solo_read'] })).toEqual(['solo_read'])
  })
})

describe('재고 — 혼자 읽기 책은 열린 바다에만', () => {
  const sb = (over: Partial<StockBook> = {}): StockBook => ({
    bookId: 'b1', title: 'Kite', island: 5, status: 'draft', release: 'dev', ageBand: 'kids', licenseOk: true, narration: null, usage: null, seaStage: 2, wordCount: 18,
    open: { kind: 'solo_read', ok: true, reasons: [] }, devGates: ['solo_read'], meaningLemmas: ['kite'], premeetWords: ['kite'], nameWords: ['mia'], ...over,
  })
  it('섬 단계가 있어도 열린 바다 줄에만 들고 개발에서 열린다', () => {
    expect(bandsOf(sb())).toEqual(['ra_sea'])
    expect(unmet(sb(), 'dev')).toEqual([])
    const [d] = devOpenOf([sb()])
    expect(d).toMatchObject({ kind: 'solo_read', narrationSets: [], usageBands: ['open'], groups: ['라'] })
    expect(devOpenForIsland([d], 5)).toEqual([])
  })
  it('관문으로 개발 발행되지 않았으면 gate 로 막힌다', () => {
    expect(unmet(sb({ devGates: [] }), 'dev')).toEqual(['gate'])
  })
})

describe('56차 §69 — 섬 구간 혼자 읽기(섬 4~6 자체 유닛 이야기 · 소리 전)', () => {
  const sb = (over: Partial<StockBook> = {}): StockBook => ({
    bookId: 'u1', title: 'Help Me Find a Crayon', island: 4, status: 'draft', release: 'dev', ageBand: 'kids', licenseOk: true, narration: null, usage: null, seaStage: null, wordCount: 40,
    open: { kind: 'solo_read', ok: true, reasons: [] }, soloBands: ['3-4'], devGates: ['solo_read'], meaningLemmas: ['crayon'], premeetWords: [], nameWords: [], ...over,
  })
  it('그 섬 구간 줄에 들고 그 섬 아이에게만 고를 수 있다(열린 바다에는 들지 않는다)', () => {
    expect(bandsOf(sb())).toEqual(['da'])
    const [d] = devOpenOf([sb()])
    expect(d).toMatchObject({ kind: 'solo_read', narrationSets: [], usageBands: ['3-4'], groups: ['다'] })
    expect(devOpenForIsland([d], 4)).toHaveLength(1)
    expect(devOpenForIsland([d], 5)).toEqual([])
    expect(devOpenForIsland([d], 3)).toEqual([])
  })
  it('섬 6 책은 5-6 구간 · 라(섬 6) 줄', () => {
    const [d] = devOpenOf([sb({ island: 6, soloBands: ['5-6'] })])
    expect(bandsOf(sb({ island: 6, soloBands: ['5-6'] }))).toEqual(['ra_island'])
    expect(devOpenForIsland([d], 6)).toHaveLength(1)
  })
  it('층 구간이 그 섬과 맞지 않으면 어느 섬 줄에도 들지 않는다', () => {
    expect(bandsOf(sb({ island: 4, soloBands: ['5-6'] }))).toEqual([])
  })
  it('운영 기준으로는 열리지 않는다(낭독 조건 그대로)', () => {
    expect(unmet(sb({ release: 'prod', status: 'approved' }), 'prod')).toContain('narration')
  })
})
