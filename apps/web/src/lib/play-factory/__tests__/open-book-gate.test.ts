// apps/web/src/lib/play-factory/__tests__/open-book-gate.test.ts
import { describe, expect, it } from 'vitest'
import { aiAgreed, readAloudGate, readDevGates, walkGate, type AiJudge, type ReadAloudGateInput, type ReadAloudLayer, type WalkGateInput } from '../open-book-gate'
import { bookPagesSha, readAloudQuestionsSha, walkLayerSha, walkPointsSha } from '../open-book-sha'

const j = (model: string, actor: string, sha: string, verdict: 'agree' | 'reject' = 'agree'): AiJudge => ({ kind: 'ai_review', model, actor, at: '2026-12-22T00:00:00Z', verdict, sha })
const pages = [{ text: 'I see a cat.', image: true }, { text: 'The cat can hop.', image: true }, { text: 'Hop, cat, hop!', image: true }]
const urls = pages.map((p, i) => ({ text: p.text, url: `https://x/${i}.webp` }))
const pagesSha = bookPagesSha(urls)
const questions = [{ prompt_ko: '고양이가 뛰는 그림은?', choices: [0, 1], answer: 1, evidence: { illustration: 1, basis: 'text' as const } }]
const qSha = readAloudQuestionsSha(questions)
const layer: ReadAloudLayer = { version: 1, questions, question_judges: [j('claude-opus-5-5', 'claude-a', qSha), j('gpt-6-codex', 'codex-b', qSha)], text_picture_judges: [j('claude-opus-5-5', 'claude-a', pagesSha), j('gpt-6-codex', 'codex-b', pagesSha)], point_only: ['hop'] }
const base = (): ReadAloudGateInput => ({ kidsRightsOk: true, usageDevOk: true, pages, narration: { sentences: 3, clearDone: 3, storyDone: 0 }, narrationTextMismatch: [], layer, questionsSha: qSha, pagesSha, premeetWords: ['hop'], premeetWithClip: [] })

describe('aiAgreed — 두 AI 일치', () => {
  it('서로 다른 행위자·모델 계열 둘이어야 한다', () => {
    expect(aiAgreed([j('claude-opus-5-5', 'a', 's'), j('gpt-6-codex', 'b', 's')], 's')).toBe(true)
    expect(aiAgreed([j('claude-opus-5-5', 'a', 's'), j('claude-sonnet-5-5', 'b', 's')], 's')).toBe(false)
    expect(aiAgreed([j('claude-opus-5-5', 'a', 's'), j('gpt-6-codex', 'a', 's')], 's')).toBe(false)
  })
  it('낡은 해시는 세지 않고 같은 해시의 거부가 있으면 아니다', () => {
    expect(aiAgreed([j('claude-opus-5-5', 'a', 'old'), j('gpt-6-codex', 'b', 's')], 's')).toBe(false)
    expect(aiAgreed([j('claude-opus-5-5', 'a', 's'), j('gpt-6-codex', 'b', 's'), j('gemini-3', 'c', 's', 'reject')], 's')).toBe(false)
  })
  it('사람 판정 모양(kind 가 ai_review 아님)은 세지 않는다', () => {
    expect(aiAgreed([{ ...j('claude-opus-5-5', 'a', 's'), kind: 'human' as never }, j('gpt-6-codex', 'b', 's')], 's')).toBe(false)
  })
})

describe('readAloudGate — 조건 일곱', () => {
  it('모두 채우면 통과(이끎 없이)', () => {
    expect(readAloudGate(base())).toEqual({ ok: true, reasons: [] })
  })
  it('각 조건이 따로 막는다', () => {
    expect(readAloudGate({ ...base(), kidsRightsOk: false }).reasons).toEqual(['kids_rights'])
    expect(readAloudGate({ ...base(), pages: [pages[0], { text: 'x', image: false }, pages[2]] }).reasons).toContain('pages.image_missing')
    expect(readAloudGate({ ...base(), narration: { sentences: 3, clearDone: 2, storyDone: 3 } }).reasons).toEqual(['narration.clear_all'])
    expect(readAloudGate({ ...base(), narrationTextMismatch: ['p02s1'] }).reasons).toEqual(['narration.text_mismatch'])
    expect(readAloudGate({ ...base(), clipFileMismatch: ['p01s1'] }).reasons).toEqual(['narration.file_hash'])
    expect(readAloudGate({ ...base(), usageDevOk: false }).reasons).toEqual(['usage'])
    expect(readAloudGate({ ...base(), layer: { ...layer, questions: [] }, questionsSha: readAloudQuestionsSha([]) }).reasons).toContain('question.none')
    expect(readAloudGate({ ...base(), layer: { ...layer, point_only: [] } }).reasons).toEqual(['premeet.clip_or_point'])
    expect(readAloudGate({ ...base(), premeetWithClip: ['hop'], layer: { ...layer, point_only: [] } }).reasons).toEqual([])
    expect(readAloudGate({ ...base(), pagesSha: bookPagesSha([...urls.slice(0, 2), { text: 'Hop, cat!', url: urls[2].url }]) }).reasons).toEqual(['text_picture'])
  })
  it('질문을 고치면 일치가 낡는다 · 근거가 정답 그림이 아니면 모양 실패', () => {
    const q2 = [{ ...questions[0], prompt_ko: '고양이가 어디 있나요?' }]
    expect(readAloudGate({ ...base(), layer: { ...layer, questions: q2 }, questionsSha: readAloudQuestionsSha(q2) }).reasons).toEqual(['question.ai_agree'])
    const bad = [{ ...questions[0], evidence: { illustration: 0, basis: 'text' as const } }]
    expect(readAloudGate({ ...base(), layer: { ...layer, questions: bad } }).reasons).toContain('question.shape')
  })
})

describe('walkGate — 그림 산책', () => {
  const wp = [{ text: '', image: true }, { text: '', image: true }]
  const points = [{ illustration: 0, word: 'dog' }, { illustration: 1, word: 'ball' }]
  const s = walkPointsSha(points)
  const w = (): WalkGateInput => ({ kidsRightsOk: true, usageDevOk: true, pages: wp, layer: { version: 1, points, judges: [j('claude-opus-5-5', 'a', s), j('gpt-6-codex', 'b', s)] }, walkSha: s })
  it('쪽마다 하나 · 두 AI 일치면 통과(낭독·질문 없이)', () => expect(walkGate(w())).toEqual({ ok: true, reasons: [] }))
  it('빠진 쪽은 막고 판권 쪽은 뺀다', () => {
    expect(walkGate({ ...w(), layer: { ...w().layer!, points: points.slice(0, 1) } }).reasons).toContain('walk.points')
    expect(walkGate({ ...w(), pages: [...wp, { text: 'Story by X', image: true }], excluded: [2] }).ok).toBe(true)
    expect(walkGate({ ...w(), usageDevOk: false, kidsRightsOk: false }).reasons).toEqual(['kids_rights', 'usage'])
  })
  it('「가리킬 것 없음」 쪽 — 두 AI 가 그 쪽까지 묶은 해시로 통과, 쪽 수의 1/4 까지', () => {
    const p5 = Array.from({ length: 5 }, () => ({ text: '', image: true }))
    const pts = [0, 1, 2, 4].map((i) => ({ illustration: i, word: 'cat' }))
    const lay = { version: 1 as const, points: pts, no_point: [3] }
    const sh = walkLayerSha(lay)
    const ok: WalkGateInput = { kidsRightsOk: true, usageDevOk: true, pages: p5, layer: { ...lay, judges: [j('claude-opus-5-5', 'a', sh), j('gpt-6-codex', 'b', sh)] }, walkSha: sh }
    expect(walkGate(ok)).toEqual({ ok: true, reasons: [] })
    expect(sh).not.toBe(walkPointsSha(pts))
    expect(walkLayerSha({ points: pts })).toBe(walkPointsSha(pts))
    // 판정이 no_point 없는 해시에 묶였으면 두 AI 일치가 아니다
    expect(walkGate({ ...ok, layer: { ...ok.layer!, judges: [j('claude-opus-5-5', 'a', walkPointsSha(pts)), j('gpt-6-codex', 'b', walkPointsSha(pts))] } }).reasons).toEqual(['walk.ai_agree'])
    // 그 쪽에 가리킬 것을 함께 두면 막는다
    expect(walkGate({ ...ok, layer: { ...ok.layer!, points: [...pts, { illustration: 3, word: 'dog' }] } }).reasons).toContain('walk.points')
    // 1/4 를 넘으면 막는다(5쪽 → 1쪽까지)
    expect(walkGate({ ...ok, layer: { ...ok.layer!, points: pts.slice(0, 3), no_point: [3, 4] } }).reasons).toContain('walk.no_point')
    // 없는 쪽 번호
    expect(walkGate({ ...ok, layer: { ...ok.layer!, no_point: [9] } }).reasons).toContain('walk.no_point')
  })
})

describe('readDevGates', () => {
  it('옛 개발 발행(칸 없음)은 이끎 꾸러미가 있을 때만 이끎 관문, dev 가 아니면 빈 배열', () => {
    expect(readDevGates({ release: 'dev', guide: {} })).toEqual(['guide'])
    expect(readDevGates({ release: 'dev' })).toEqual([])
    expect(readDevGates({ release: 'dev', dev_gates: null, guide: {} })).toEqual([])
    expect(readDevGates({ release: 'dev', dev_gates: 'guide', guide: {} })).toEqual([])
    expect(readDevGates({ release: 'dev', dev_gates: ['read_aloud'] })).toEqual(['read_aloud'])
    expect(readDevGates({ dev_gates: ['read_aloud'] })).toEqual([])
  })
})
