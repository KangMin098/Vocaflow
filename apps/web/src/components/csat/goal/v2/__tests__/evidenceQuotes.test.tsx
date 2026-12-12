// @vitest-environment happy-dom
// apps/web/src/components/csat/goal/v2/__tests__/evidenceQuotes.test.tsx
// 정답 근거 구절 — 뽑기 규칙(공용 모듈) · 누설 방지(풀기 전 쓰지 않음) · 자료 없음 동작 · 틀린 뒤 선 한 줄
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'

/** 작은 그리기 도우미 — 저장소 테스트와 같은 createRoot + act */
function render(node: ReactNode) {
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  act(() => root.render(node))
  const q = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  return {
    container: host,
    getByTestId: (id: string) => { const el = q(id); if (!el) throw new Error(`없음: ${id}`); return el },
    queryByTestId: q,
    unmount: () => { act(() => root.unmount()); host.remove() },
  }
}
const fireEvent = { click: (el: HTMLElement) => act(() => { el.click() }) }

import { DcpPlayer } from '@/components/practice/DcpPlayer'
import type { DcpChoicePayload, DcpItem } from '@/lib/learner/dcp'
import { evidenceQuotesOf, readEvidenceQuotes } from '@/lib/csat/evidence-quotes'
import { evidenceOf, lessonStage, linkOf, linkRoute, LINK_GUTTER_MIN } from '../StagedChoice'

const P = 'People often praise speed. But a river that runs too fast carves no valley. Depth needs time to settle. So we should slow down.'
const pay: DcpChoicePayload = { passage: P, choices: ['가', '나', '다', '라', '마'], stemKo: '밑줄 친 부분이 의미하는 바는?', underline: 'a river that runs too fast carves no valley', summarySentence: null }
const EXP = '정답 ④. 앞 문장의 "praise speed"와 뒤 문장의 "Depth needs time to settle"이 대조된다. 오답: ①은 \'slow down\'만 보고 고른 것이다. ②·③은 강의 문자 그대로의 뜻이다. ⑤는 "not in passage"를 말한다.'
const item: DcpItem = { id: 'i-imp', type: 'implication', paragraphIdx: 0, payload: pay }

describe('뽑기 규칙', () => {
  it('정답 까닭 쪽은 choice null · 선지 조각은 그 번호 · 지문에 없는 인용은 뺀다', () => {
    const ev = evidenceQuotesOf(EXP, P)
    expect(ev).toEqual([
      { quote: 'praise speed', choice: null, start: P.indexOf('praise speed'), end: P.indexOf('praise speed') + 12 },
      { quote: 'Depth needs time to settle', choice: null, start: P.indexOf('Depth'), end: P.indexOf('Depth') + 26 },
      { quote: 'slow down', choice: 1, start: P.indexOf('slow down'), end: P.indexOf('slow down') + 9 },
    ])
    for (const q of ev) expect(P.slice(q.start, q.end)).toBe(q.quote)
  })
  it('낱말 중간은 맞지 않는다 · 영어 글자가 없으면 뺀다 · 못 자르는 해설은 전부 정답 까닭', () => {
    expect(evidenceQuotesOf('정답은 "peed"다.', P)).toEqual([])
    expect(evidenceQuotesOf('정답은 "12"다.', 'a 12 b')).toEqual([])
    expect(evidenceQuotesOf('그냥 "slow down"이라 한다.', P).map((x) => x.choice)).toEqual([null])
  })
  it('저장된 자료는 지문 자리 글자를 다시 재서 맞는 줄만 믿는다', () => {
    const at = P.indexOf('slow down')
    expect(readEvidenceQuotes([{ quote: 'slow down', choice: 2, start: at, end: at + 9 }, { quote: 'slow up', choice: 3, start: at, end: at + 7 }, { quote: 'x', choice: 9, start: 0, end: 1 }], P))
      .toEqual([{ quote: 'slow down', choice: 2, start: at, end: at + 9 }])
    expect(readEvidenceQuotes(undefined, P)).toBeNull()
  })
  it('저장된 자료가 있으면 그것, 없으면 같은 규칙으로 해설에서', () => {
    expect(evidenceOf({ answer: 4, rationale_ko: EXP, evidence_quotes: [] }, P)).toEqual([])
    expect(evidenceOf({ answer: 4, rationale_ko: EXP }, P)).toEqual(evidenceQuotesOf(EXP, P))
    expect(evidenceOf({ answer: 4 }, P)).toEqual([])
  })
  it('잇는 카드: 정답의 까닭 → 정답 · 내가 고른 선지 → 그 선지 구절이 있을 때만', () => {
    const ev = evidenceQuotesOf(EXP, P)
    expect(linkOf(ev, 'why', 1)?.role).toBe('answer')
    expect(linkOf(ev, 'mine', 1)?.quote.quote).toBe('slow down')
    expect(linkOf(ev, 'mine', 2)).toBeNull()
    expect(linkOf(ev, 'pair', 1)).toBeNull()
    expect(linkOf([], 'why', 1)).toBeNull()
  })
})

describe('자료 스크립트(evidence-quotes-derive.mjs) — 같은 공용 규칙', () => {
  it('판정 줄 · 보고서', async () => {
    // 저장소 뿌리의 .mjs 스크립트(타입 없음 — any 로 읽는다)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mod: any = await import('../../../../../../../../scripts/textbook/evidence-quotes-derive.mjs')
    const rows = [
      { id: 'a', type: 'implication', payload: { passage: P }, answer_key: { answer: 4, rationale_ko: EXP } },
      { id: 'b', type: 'blank', payload: { passage: P }, answer_key: { answer: 1, explanation_ko: '정답 ①. 지문에 근거 없음.', rationale_ko: '"slow down"' } },
      { id: 'c', type: 'blank', payload: { passage: P }, answer_key: { answer: 1 } },
    ].map((r) => mod.deriveRow(r))
    expect(rows[0].evidence_quotes).toEqual(evidenceQuotesOf(EXP, P))
    expect(rows[0].split).toBe(true)
    expect(rows[1].evidence_quotes).toEqual([]) // explanation_ko 가 먼저(화면과 같은 순서)
    expect(rows[2].has_explanation).toBe(false)
    const rep = mod.reportOf(rows)
    expect(rep.items).toBe(3)
    expect(rep.with_explanation).toBe(2)
    expect(rep.split).toEqual({ n: 1, pct_of_explained: 50 })
    expect(rep.matched.n).toBe(1)
    expect(rep.by_type.blank.items).toBe(2)
    expect(rep.sample.map((s: { id: string }) => s.id)).toEqual(['a'])
  })
})

describe('누설 방지 — 풀기 전에는 절대 쓰지 않는다', () => {
  it('풀기 전 화면에 선 · 잇는 카드 · 구절 표시가 없다', () => {
    const html = renderToStaticMarkup(<DcpPlayer items={[item]} stage={lessonStage()} />)
    expect(html).toContain('staged-guide')
    expect(html).not.toContain('staged-link')
    expect(html).not.toContain('staged-quote')
  })
  it('풀기 전(answer) 쪽 소스는 근거 자료를 읽지 않는다', () => {
    const src = readFileSync(join(__dirname, '..', 'StagedChoice.tsx'), 'utf8')
    const answerPart = src.slice(src.indexOf('answer: (item, ctx)'), src.indexOf('wrong: (item, ctx)'))
    expect(answerPart).not.toMatch(/evidence|answerKey|answer_key/)
    const staged = src.slice(src.indexOf('function StagedAnswer'), src.indexOf('type Chunk'))
    expect(staged).not.toMatch(/evidence|answerKey|answer_key|EvidenceLine/)
  })
})

describe('틀린 뒤 — 구절과 카드를 선 한 줄로', () => {
  const wrong = (key: Record<string, unknown>, mine = 1) => lessonStage().wrong!(item, { result: { ok: true, correct: false, attemptId: 'a', answerKey: key }, submitted: { choice: mine }, causes: <p>칩</p>, next: <button type="button">다음 문항</button> })
  it('첫 덩어리(나란히)에는 선이 없다', () => {
    const html = renderToStaticMarkup(<>{wrong({ answer: 4, rationale_ko: EXP })}</>)
    expect(html).not.toContain('staged-link"')
    expect(html).not.toContain('staged-link-card')
  })
  it('정답의 까닭 → 정답 카드와 선 · 내가 고른 선지 → 그 선지 카드와 선', () => {
    const r = render(<>{wrong({ answer: 4, rationale_ko: EXP })}</>)
    fireEvent.click(r.getByTestId('staged-advance'))
    expect(r.getByTestId('staged-link-card').getAttribute('data-role')).toBe('answer')
    expect(r.getByTestId('staged-link').getAttribute('data-at')).toBe(String(P.indexOf('praise speed')))
    expect(r.container.querySelector(`[data-testid="staged-quote"][data-start="${P.indexOf('praise speed')}"]`)).not.toBeNull()
    fireEvent.click(r.getByTestId('staged-advance'))
    expect(r.getByTestId('staged-link-card').getAttribute('data-role')).toBe('mine')
    expect(r.getByTestId('staged-link').getAttribute('data-at')).toBe(String(P.indexOf('slow down')))
    r.unmount()
  })
  it('자료가 없으면(인용이 지문에 없음) 선 · 카드 없이 지금처럼', () => {
    const r = render(<>{wrong({ answer: 4, rationale_ko: '정답 ④. 대조가 핵심이다. 오답: ①은 반대다.' })}</>)
    fireEvent.click(r.getByTestId('staged-advance'))
    expect(r.queryByTestId('staged-link')).toBeNull()
    expect(r.queryByTestId('staged-link-card')).toBeNull()
    r.unmount()
  })
  it('내가 고른 선지에 구절이 없으면 그 덩어리에는 선이 없다', () => {
    const r = render(<>{wrong({ answer: 4, rationale_ko: EXP }, 5)}</>)
    fireEvent.click(r.getByTestId('staged-advance'))
    fireEvent.click(r.getByTestId('staged-advance'))
    expect(r.getByTestId('staged-wrong').getAttribute('data-chunk')).toBe('mine')
    expect(r.queryByTestId('staged-link')).toBeNull()
    r.unmount()
  })
})

describe('근거 선 경로 — 꺾은선 · 왼쪽 바깥 여백', () => {
  it('구절 아래 → 여백 가운데 → 세로 → 카드 왼쪽 변 가운데', () => {
    const r = linkRoute({ left: 100, width: 40, bottom: 50 }, 20, 0, { left: 20, top: 200, height: 60 })!
    expect(r.d).toBe('M120 50 V54 H10 V230 H20')
    expect(r.end).toEqual({ x: 20, y: 230 })
  })
  it('여백이 12px 미만이면 선 없음(번호표로 대신)', () => {
    expect(LINK_GUTTER_MIN).toBe(12)
    expect(linkRoute({ left: 100, width: 40, bottom: 50 }, 11, 0, { left: 11, top: 200, height: 60 })).toBeNull()
  })
})
