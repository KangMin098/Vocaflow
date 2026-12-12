// apps/web/src/components/csat/goal/__tests__/goal-bw19-23-focus-copy.test.tsx
//
// 작업 F B-W19 · B-W23.
//   B-W19 저장마다 초점이 문서 처음으로 갔다 — 다시 읽는 저장(기준 · 목표 · 응답지 · 점수)은 저장한 구역 제목을 적어 두고 다시 연 뒤 그 제목으로,
//         다시 읽지 않는 계획 저장 · 다시 세우기는 계획 제목으로, 꼭지 「제출」 뒤는 해설 제목으로(DcpPlayer 의 기존 feedbackFocus).
//   B-W23 「…추정한 교재이에요」 → 「…교재예요」(FIT_SHORT 네 값이 모두 「교재」 로 끝난다).
import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { FOCUS_KEY, focusSection, rememberFocus, restoreFocus } from '../GoalReachScreen'

const SRC = fs.readFileSync(path.resolve(__dirname, '../GoalReachScreen.tsx'), 'utf8')
const RUNNER = fs.readFileSync(path.resolve(__dirname, '../BankLessonRunner.tsx'), 'utf8')

function store() {
  const m = new Map<string, string>()
  return { m, setItem: (k: string, v: string) => { m.set(k, v) }, getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => { m.delete(k) } }
}
function doc(ids: string[]) {
  const focused: string[] = []
  const attrs = new Map<string, string>()
  const el = (id: string) => ({ id, hasAttribute: (a: string) => attrs.has(`${id}:${a}`), setAttribute: (a: string, v: string) => { attrs.set(`${id}:${a}`, v) }, focus: () => focused.push(id) })
  return { focused, attrs, getElementById: (id: string) => (ids.includes(id) ? el(id) : null) } as unknown as Pick<Document, 'getElementById'> & { focused: string[]; attrs: Map<string, string> }
}

describe('B-W19 — 다시 읽은 뒤 저장한 구역으로', () => {
  it('적어 둔 구역 제목에 초점 · 한 번 쓰면 지운다 · 제목은 그때만 tabindex=-1', () => {
    const s = store(), d = doc(['rec-h'])
    rememberFocus('rec-h', s)
    expect(s.m.get(FOCUS_KEY)).toBe('rec-h')
    expect(restoreFocus(s, d)).toBe('rec-h')
    expect(d.focused).toEqual(['rec-h'])
    expect(d.attrs.get('rec-h:tabindex')).toBe('-1')
    expect(s.m.has(FOCUS_KEY)).toBe(false)
    expect(restoreFocus(s, d)).toBeNull() // 다음에 그냥 열면 아무것도 하지 않는다
  })
  it('적어 둔 것이 없거나 · 그 제목이 화면에 없거나 · 저장소가 막혀도 던지지 않는다', () => {
    expect(restoreFocus(store(), doc(['rec-h']))).toBeNull()
    const s = store(); rememberFocus('gone-h', s)
    expect(restoreFocus(s, doc(['rec-h']))).toBeNull()
    const broken = { setItem: () => { throw new Error('blocked') }, getItem: () => { throw new Error('blocked') }, removeItem: () => {} }
    expect(() => rememberFocus('rec-h', broken)).not.toThrow()
    expect(restoreFocus(broken, doc(['rec-h']))).toBeNull()
  })
  it('저장 경로마다 구역: 기준 basis-h · 목표 goal-h · 응답지 · 딸린 정보 · 점수 rec-h · 화면이 열리면 되살림', () => {
    expect(SRC).toContain("reload('basis-h')")
    expect(SRC).toContain("reload('goal-h')")
    expect(SRC.split("reload('rec-h')").length - 1).toBe(3)
    expect(SRC).not.toMatch(/[^.]reload\(\)/) // 구역 없는 다시 읽기는 남지 않았다(window.location.reload 만)
    expect(SRC).toContain("if (restoreFocus() === 'evidence-path-h')")
  })
  it('계획 저장 · 다시 세우기 뒤 계획 제목으로(다시 읽지 않음)', () => {
    const d = doc(['plan-h'])
    expect(focusSection('plan-h', d)).toBe('plan-h')
    expect(d.focused).toEqual(['plan-h'])
    expect(SRC.split("focusSection('plan-h')").length - 1).toBe(2)
  })
  it('꼭지 「제출」 뒤 해설 제목으로 — DcpPlayer feedbackFocus 를 켠다', () => {
    expect(RUNNER).toContain('backFresh feedbackFocus doneCopy={doneCopy}')
  })
})

describe('B-W23 — 「교재예요」', () => {
  it('넣은 교재 곁 말이 「교재이에요」 를 만들지 않는다', () => {
    expect(SRC).not.toContain('}이에요. AI 검수만')
    expect(SRC.split('}예요. AI 검수만 거쳤어요.').length - 1).toBe(2)
    const fit = /const FIT_SHORT[^=]*= \{([^}]+)\}/.exec(SRC)![1]
    for (const v of fit.match(/'[^']+'/g)!) expect(v.endsWith("교재'")).toBe(true)
  })
})
