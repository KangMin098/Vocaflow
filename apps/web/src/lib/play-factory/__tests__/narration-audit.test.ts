// apps/web/src/lib/play-factory/__tests__/narration-audit.test.ts
// 계약 판 16 — 낭독 듣기 판정 관문(narrationAuditGate) · 뜻 가르기(classifyMismatch) · clips_sha.
import { describe, expect, it } from 'vitest'
import { NARRATION_SCHEMA } from '@/lib/play-content/narration'
import type { PlayBookBundleElements } from '../book-bundle'
import { bundleSha256 } from '../book-bundle-hash'
import { auditClips, classifyMismatch, clipsSha, isRunnerModel, narrationAuditGate, readNarrationAudit, NARRATION_AUDIT_SCHEMA, type NarrationAuditRecord } from '../narration-audit'

const h = (c: string) => c.repeat(64)
const clip = (sha: string) => ({ url: `https://x/${sha.slice(0, 4)}.wav`, sha256: sha, seconds: 1.2, model: 'gemini-3.8-flash-tts', voice: 'Sulafat', style: 's', made_at: 't' })
const elements = (over: { story?: boolean; extra?: boolean } = {}) => ({
  narration_v2: {
    schema: NARRATION_SCHEMA,
    direction: {},
    sentences: [
      { id: 'p01s1', page: 1, text: 'He can sleep.', clear: clip(h('a')), ...(over.story ? { story: clip(h('b')) } : {}) },
      { id: 'p02s1', page: 2, text: 'Three cats.', clear: clip(h('c')) },
      { id: 'p03s1', page: 3, text: 'No clip here.' },
      ...(over.extra ? [{ id: 'p04s1', page: 4, text: 'More.', clear: clip(h('d')) }] : []),
    ],
  },
})
const SHA = h('e')
const record = (el: unknown, over: Partial<NarrationAuditRecord> = {}): NarrationAuditRecord => {
  const n = auditClips(el).length
  return {
    schema: NARRATION_AUDIT_SCHEMA, model: 'gemini-3.7-flash', served_models: ['gemini-3.7-flash'], runner_model: 'gemini-3.8-flash-tts',
    elements_sha256: SHA, clips_sha: clipsSha(el), sets: ['clear', 'story'], clips: n, heard: n,
    meaning_changes: [], name_only: [], at: 't', tool: 'test', ...over,
  }
}

describe('clipsSha · auditClips', () => {
  it('클립 있는 (문장, 벌)만 — 클립 없는 문장은 빼고 story 벌도 센다', () => {
    expect(auditClips(elements()).map((c) => `${c.id}/${c.set}`)).toEqual(['p01s1/clear', 'p02s1/clear'])
    expect(auditClips(elements({ story: true })).map((c) => `${c.id}/${c.set}`)).toEqual(['p01s1/clear', 'p01s1/story', 'p02s1/clear'])
  })
  it('문장 차례가 바뀌어도 같고, 클립 sha 하나가 바뀌면 다르다', () => {
    const a = elements({ story: true })
    const b = structuredClone(a)
    b.narration_v2.sentences.reverse()
    expect(clipsSha(b)).toBe(clipsSha(a))
    expect(clipsSha(a)).toMatch(/^[0-9a-f]{64}$/)
    const c = structuredClone(a)
    ;(c.narration_v2.sentences[1] as Record<string, unknown>).clear = clip(h('f'))
    expect(clipsSha(c)).not.toBe(clipsSha(a))
    expect(clipsSha(elements())).not.toBe(clipsSha(a))
  })
  it('낭독 칸이 없으면 빈 목록의 sha', () => {
    expect(auditClips({})).toEqual([])
    expect(clipsSha({})).toBe(clipsSha({ narration_v2: null }))
  })
})

describe('classifyMismatch — 뜻 가르기', () => {
  it("can ↔ can't = 부정어(뜻 바뀜)", () => {
    const k = classifyMismatch('He can sleep.', "He can't sleep.")
    expect(k.kinds).toContain('negation')
    expect(k.meaning).toBe(true)
  })
  it('수가 바뀌면 뜻 바뀜(숫자·수 낱말 섞어도 같은 값은 같음)', () => {
    expect(classifyMismatch('PYRAMID 5.', 'Pyramid four.').kinds).toContain('number')
    expect(classifyMismatch('I see 3 cats.', 'I see three cats!').kinds).not.toContain('number')
  })
  it('다른 문장(글 낱말 절반 미만) = 뜻 바뀜', () => {
    const k = classifyMismatch('The red kite flies high.', 'Gappu went to the market.')
    expect(k.kinds).toContain('wrong_sentence')
    expect(k.meaning).toBe(true)
  })
  it('이름만 어긋남은 실패가 아니다', () => {
    const k = classifyMismatch('Here comes Gappu the dog.', 'Here comes Gapu the dog.', ['Gappu'])
    expect(k.kinds).toEqual(['name'])
    expect(k.names_missing).toEqual(['Gappu'])
    expect(k.meaning).toBe(false)
  })
})

describe('isRunnerModel', () => {
  it('러너 계열 · 별칭 · runner_model 과 같음 · 빈 값', () => {
    expect(isRunnerModel('gemini-3.8-flash')).toBe(true)
    expect(isRunnerModel('models/gemini-3.8-flash-001')).toBe(true)
    expect(isRunnerModel('gemini-flash-latest')).toBe(true)
    expect(isRunnerModel('x-tts', 'x-tts')).toBe(true)
    expect(isRunnerModel('')).toBe(true)
    expect(isRunnerModel('gemini-3.7-flash', 'gemini-3.8-flash-tts')).toBe(false)
    expect(isRunnerModel('gemini-pro-latest')).toBe(false)
  })
})

describe('narrationAuditGate', () => {
  const el = elements({ story: true })
  it('다른 모델 · 전수 · 같은 sha · 뜻 어긋남 0 → 통과 (이름만 어긋남·클립 없는 문장은 까닭 아님)', () => {
    const r = record(el, { name_only: [{ id: 'p02s1', set: 'clear', text: 'Three cats.', heard: 'x', kinds: ['name'] }] })
    expect(narrationAuditGate(r, el, SHA)).toEqual({ ok: true, reasons: [] })
  })
  it('기록 없음 → audit_missing · 모양이 아님 → audit_invalid', () => {
    expect(narrationAuditGate(null, el, SHA)).toEqual({ ok: false, reasons: ['narration.audit_missing'] })
    expect(narrationAuditGate(undefined, el, SHA).reasons).toEqual(['narration.audit_missing'])
    expect(narrationAuditGate({ broken: true }, el, SHA).reasons).toEqual(['narration.audit_invalid'])
    expect(readNarrationAudit({ ...record(el), schema: 'narration-audit/0' })).toBeNull()
  })
  it('elements_sha256 이 다르거나 clips_sha 가 다르면 audit_stale', () => {
    expect(narrationAuditGate(record(el, { elements_sha256: h('9') }), el, SHA).reasons).toEqual(['narration.audit_stale'])
    const changed = structuredClone(el)
    ;(changed.narration_v2.sentences[0] as Record<string, unknown>).clear = clip(h('7'))
    expect(narrationAuditGate(record(el), changed, SHA).reasons).toEqual(['narration.audit_stale'])
  })
  it('발행 표시(release)만 더해진 꾸러미는 발행 전 기록으로 통과 — 다른 칸이 바뀌면 여전히 audit_stale', () => {
    const before = bundleSha256(el as unknown as PlayBookBundleElements)
    const released = { ...structuredClone(el), release: 'dev' }
    const after = bundleSha256(released as unknown as PlayBookBundleElements)
    expect(after).not.toBe(before)
    expect(narrationAuditGate(record(el, { elements_sha256: before }), released, after).ok).toBe(true)
    const edited = { ...structuredClone(released), title: 'changed' }
    expect(narrationAuditGate(record(el, { elements_sha256: before }), edited, bundleSha256(edited as unknown as PlayBookBundleElements)).reasons).toEqual(['narration.audit_stale'])
  })
  it('요청 모델이 러너 계열이면 audit_same_model', () => {
    for (const model of ['gemini-3.8-flash', 'gemini-flash-latest', 'gemini-3.8-flash-tts']) {
      expect(narrationAuditGate(record(el, { model, served_models: [model] }), el, SHA).reasons).toEqual(['narration.audit_same_model'])
    }
  })
  it('요청은 다른 모델이어도 응답 modelVersion(served_models) 중 하나라도 러너 계열이면 audit_same_model', () => {
    expect(narrationAuditGate(record(el, { served_models: ['gemini-3.7-flash', 'gemini-3.8-flash'] }), el, SHA).reasons).toEqual(['narration.audit_same_model'])
    expect(narrationAuditGate(record(el, { served_models: ['gemini-flash-latest'] }), el, SHA).reasons).toEqual(['narration.audit_same_model'])
  })
  it('served_models 가 없거나 비면 다른 모델이 들었다고 볼 수 없다 → audit_same_model', () => {
    expect(narrationAuditGate(record(el, { served_models: [] }), el, SHA).reasons).toEqual(['narration.audit_same_model'])
    const { served_models: _s, ...old } = record(el)
    void _s
    expect(narrationAuditGate(old, el, SHA).reasons).toEqual(['narration.audit_same_model'])
  })
  it('다 듣지 않음(표본) · 꾸러미의 벌을 기록이 빼먹음 → audit_partial', () => {
    expect(narrationAuditGate(record(el, { heard: 2 }), el, SHA).reasons).toEqual(['narration.audit_partial'])
    expect(narrationAuditGate(record(el, { sets: ['clear'] }), el, SHA).reasons).toEqual(['narration.audit_partial'])
    expect(narrationAuditGate(record(el, { clips: 2, heard: 2 }), el, SHA).reasons).toEqual(['narration.audit_partial'])
  })
  it('뜻이 바뀐 어긋남이 하나라도 있으면 audit_meaning', () => {
    const r = record(el, { meaning_changes: [{ id: 'p01s1', set: 'clear', text: 'He can sleep.', heard: "He can't sleep.", kinds: ['negation'] }] })
    expect(narrationAuditGate(r, el, SHA)).toEqual({ ok: false, reasons: ['narration.audit_meaning'] })
  })
  it('까닭은 겹쳐 모두 낸다', () => {
    const r = record(el, { elements_sha256: h('9'), model: 'gemini-3.8-flash', heard: 0, meaning_changes: [{ id: 'p01s1', set: 'clear', text: 'a', heard: null, kinds: ['download_fail'] }] })
    expect(narrationAuditGate(r, el, SHA).reasons).toEqual(['narration.audit_stale', 'narration.audit_same_model', 'narration.audit_partial', 'narration.audit_meaning'])
  })
})
