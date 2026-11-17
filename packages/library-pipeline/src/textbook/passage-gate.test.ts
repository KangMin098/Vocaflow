// packages/library-pipeline/src/textbook/passage-gate.test.ts
import { describe, expect, it } from 'vitest'

import { checkGateHead, checkGateVerdict, currentGate, gateAllowsItems, gatePrompt, latestGate } from './passage-gate'

const KEY = 'a'.repeat(64)
const ok = { key: KEY, verdict: 'pass', reasons: [], fix: '', checked: ['사실 · 논리 · 문법을 차례로 확인했다.'] }
const reason = { kind: 'fact', quote: 'The sun orbits the earth.', note_ko: '태양이 지구를 돈다는 서술은 사실과 다르다.' }

describe('checkGateVerdict — 판정 하나의 꼴', () => {
  it('pass · light_fix · reject 의 바른 꼴은 통과', () => {
    expect(checkGateVerdict(ok)).toEqual([])
    expect(checkGateVerdict({ ...ok, verdict: 'light_fix', reasons: [reason], fix: '"orbits" 를 "is orbited by" 로 고친다.' })).toEqual([])
    expect(checkGateVerdict({ ...ok, verdict: 'reject', reasons: [reason] })).toEqual([])
  })
  it('pass 가 아닌데 이유가 없으면 · light_fix 에 고칠 것이 없으면 거부', () => {
    expect(checkGateVerdict({ ...ok, verdict: 'reject' })).toContain('pass 가 아닌데 이유가 없다')
    expect(checkGateVerdict({ ...ok, verdict: 'light_fix', reasons: [reason] })).toContain('light_fix 인데 고칠 것(fix)이 비었다')
    expect(checkGateVerdict({ ...ok, verdict: 'light_fix', reasons: [reason], fix: '"orbits" → "is orbited by"' })).toEqual([])
  })
  it('정해진 값 밖의 판정 · 갈래 · 한글 없는 설명 · 확인 기록 없음 · 해시 아닌 열쇠를 거부', () => {
    expect(checkGateVerdict({ ...ok, verdict: 'maybe' })).toEqual(['verdict 가 pass · light_fix · reject 가 아니다'])
    expect(checkGateVerdict({ ...ok, verdict: 'reject', reasons: [{ ...reason, kind: 'style' }] })).toContain('이유의 갈래(kind)가 정해진 값이 아니다: style')
    expect(checkGateVerdict({ ...ok, verdict: 'reject', reasons: [{ ...reason, note_ko: 'wrong fact' }] })).toContain('이유 설명(note_ko)에 한글이 없다')
    expect(checkGateVerdict({ ...ok, checked: ['checked'] })).toContain('확인 기록(checked)이 비었거나 한글이 없다')
    expect(checkGateVerdict({ ...ok, key: 'abc' })).toContain('key 가 지문 해시가 아니다')
  })
})

describe('checkGateHead', () => {
  it('모델 · 세션 · 목록이 있어야 한다', () => {
    expect(checkGateHead({ reviewer_model: 'codex', reviewer_session: 's', items: [] })).toEqual([])
    expect(checkGateHead({ reviewer_model: '', reviewer_session: 's', items: [] })).toEqual(['reviewer_model 이 비었다'])
    expect(checkGateHead(null)).toEqual(['판정 파일이 객체가 아니다'])
  })
})

describe('latestGate · gateAllowsItems — 지금 판정이 pass 일 때만 문항을 만든다', () => {
  const rows = [
    { passage_sha256: KEY, created_at: '2026-11-17T10:00:00Z', verdict: 'reject' },
    { passage_sha256: KEY, created_at: '2026-11-17T12:00:00Z', verdict: 'pass' },
    { passage_sha256: 'b'.repeat(64), created_at: '2026-11-17T13:00:00Z', verdict: 'light_fix' },
  ]
  it('같은 지문의 가장 늦은 행이 지금 판정', () => {
    expect(latestGate(rows, KEY)?.verdict).toBe('pass')
    expect(latestGate(rows, 'c'.repeat(64))).toBeNull()
  })
  it('판정 없음 · light_fix · reject 는 문항을 만들지 않는다', () => {
    expect(gateAllowsItems(latestGate(rows, KEY))).toBe(true)
    expect(gateAllowsItems(latestGate(rows, 'b'.repeat(64)))).toBe(false)
    expect(gateAllowsItems(null)).toBe(false)
  })
})

describe('gatePrompt — 지문만 · 폴더 밖 금지 · 기준 다섯', () => {
  it('입력 · 출력 · 세션을 말하고 다섯 갈래를 다 적는다', () => {
    const p = gatePrompt('chunk-01.passage.json', 'chunk-01.passage.out.json', 'codex-passage-01-x')
    for (const s of ['chunk-01.passage.json', 'chunk-01.passage.out.json', 'codex-passage-01-x', 'fact', 'unsupported_conclusion', 'contradiction', 'broken_sentence', 'grammar', '폴더 밖']) expect(p).toContain(s)
  })
})

describe('currentGate — 두 모델 교차(S35)', () => {
  const row = (model: string, verdict: string, at: string, key = KEY) => ({ passage_sha256: key, created_at: at, verdict, reviewer_model: model })
  it('둘 다 reject 일 때만 reject · 둘 다 pass 면 pass · 한쪽만 걸면 light_fix', () => {
    expect(currentGate([row('codex', 'reject', '1'), row('claude', 'reject', '2')], KEY)?.verdict).toBe('reject')
    expect(currentGate([row('codex', 'reject', '1'), row('claude', 'pass', '2')], KEY)?.verdict).toBe('light_fix')
    expect(currentGate([row('codex', 'pass', '1'), row('claude', 'reject', '2')], KEY)?.verdict).toBe('light_fix')
    expect(currentGate([row('codex', 'light_fix', '1'), row('claude', 'reject', '2')], KEY)?.verdict).toBe('light_fix')
    expect(currentGate([row('codex', 'pass', '1'), row('claude', 'pass', '2')], KEY)).toEqual({ verdict: 'pass', byModel: { codex: 'pass', claude: 'pass' }, crossed: true })
  })
  it('모델마다 가장 늦은 행 · 한 모델뿐이면 그 판정 · 없으면 null', () => {
    expect(currentGate([row('codex', 'pass', '1'), row('codex', 'reject', '3'), row('Claude', 'reject', '2')], KEY)?.verdict).toBe('reject')
    expect(currentGate([row('codex', 'reject', '1')], KEY)).toEqual({ verdict: 'reject', byModel: { codex: 'reject' }, crossed: false })
    expect(currentGate([row('codex', 'reject', '1', 'b'.repeat(64))], KEY)).toBeNull()
    expect(gateAllowsItems(currentGate([row('codex', 'pass', '1'), row('claude', 'light_fix', '2')], KEY))).toBe(false)
  })
})
