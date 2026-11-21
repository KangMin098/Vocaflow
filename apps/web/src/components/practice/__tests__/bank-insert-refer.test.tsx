// apps/web/src/components/practice/__tests__/bank-insert-refer.test.tsx
// 교재 새 유형 받을 준비(B · 2026-11-21) — 문장 넣기(insert · 원장 길 900) · 지칭(long_reference + referents).
// 꼭지 파서(parseBankItem) → 화면(DcpInsertItem · DcpChoiceItem) → 지도 유형 → 칸 대응을 한 줄로 본다. 채점(bank_grade_item)은 DB 에 이미 분기가 있다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { DcpChoicePayload, DcpInsertPayload } from '@/lib/learner/dcp'

const actions = vi.hoisted(() => ({ gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() }))
vi.mock('@/lib/learner/dcp-actions', () => actions)

import { FACTORY_TYPE, itemTypesForCell, typeLabel } from '@/lib/csat/map/v5/bank'
import { parseBankItem, parseItem } from '@/lib/learner/dcp-parse'
import { ledgerInsertSlots, parseReferentMarks, splitByMarks } from '@/lib/learner/dcp-referents'

import { DcpChoiceItem, DcpInsertItem } from '../DcpItems'

const SENT = ['S0 first.', 'S1 a.', 'S2 b.', 'S3 c.', 'S4 d.', 'S5 e.', 'S6 f.']
const insertRow = (paragraph_idx: number) => ({ id: 'n1', type: 'insert', paragraph_idx, payload: { remaining: SENT, insert_sentence: 'X given.', gap_count: 8 } })

const PASSAGE =
  'Mira got off the tram. She paused under its awning, weary. Then she turned down the alley.\n\nA woman looked up. The woman shook her head, bent over her pots. Mira sat with her satchel on the gravel. When the tram came she got on without one glimpse.'
const CHOICES = ['She paused under its awning', 'she turned down the alley', 'bent over her pots', 'with her satchel on the gravel', 'she got on without one glimpse']
const REFS = [
  { label: '(a)', expression: 'She' },
  { label: '(b)', expression: 'she' },
  { label: '(c)', expression: 'her' },
  { label: '(d)', expression: 'her' },
  { label: '(e)', expression: 'she' },
]
const referRow = { id: 'r1', type: 'long_reference', paragraph_idx: 902, payload: { passage: PASSAGE, choices: CHOICES, stem_ko: '밑줄 친 (a)~(e) 중에서 가리키는 대상이 나머지 넷과 다른 것은?', referents: REFS } }

describe('문장 넣기 — 원장 길(900)은 ①~⑤ 다섯 자리만', () => {
  it('ledgerInsertSlots: 900 만 1..min(5,n) · 그 밖은 null', () => {
    expect(ledgerInsertSlots(900, 7)).toEqual([1, 2, 3, 4, 5])
    expect(ledgerInsertSlots(900, 3)).toEqual([1, 2, 3])
    expect(ledgerInsertSlots(1012, 7)).toBeNull()
  })
  it('parseBankItem 은 slots 를 붙이고 · 일반 parseItem 은 그대로(모든 자리)', () => {
    expect((parseBankItem(insertRow(900))?.payload as DcpInsertPayload).slots).toEqual([1, 2, 3, 4, 5])
    expect((parseItem(insertRow(900))?.payload as DcpInsertPayload).slots).toBeUndefined()
    expect((parseBankItem(insertRow(1012))?.payload as DcpInsertPayload).slots).toBeUndefined()
  })
  it('화면은 자리 버튼 다섯(①~⑤)만 · 문장 일곱은 다 보인다', () => {
    const p = parseBankItem(insertRow(900))!.payload as DcpInsertPayload
    const html = renderToStaticMarkup(<DcpInsertItem payload={p} submitting={false} onSubmit={() => {}} />)
    expect(html.match(/위치에 삽입|자리에 삽입/g)?.length).toBe(5)
    for (const l of ['①', '②', '③', '④', '⑤']) expect(html).toContain(`${l} 자리에 삽입`)
    for (const s of SENT) expect(html).toContain(s)
  })
  it('slots 없는 문항은 예전처럼 모든 자리(n+1)', () => {
    const p = parseBankItem(insertRow(1012))!.payload as DcpInsertPayload
    const html = renderToStaticMarkup(<DcpInsertItem payload={p} submitting={false} onSubmit={() => {}} />)
    expect(html.match(/번째 위치에 삽입/g)?.length).toBe(SENT.length + 1)
  })
})

describe('지칭 — long_reference + referents', () => {
  it('parseReferentMarks: 다섯이 차례로 성립하면 표시 · 하나라도 어긋나면 null', () => {
    expect(parseReferentMarks(PASSAGE, CHOICES, REFS)?.map((m) => m.label)).toEqual(['(a)', '(b)', '(c)', '(d)', '(e)'])
    expect(parseReferentMarks(PASSAGE, [...CHOICES.slice(0, 4), 'not in passage'], REFS)).toBeNull()
    expect(parseReferentMarks(PASSAGE, CHOICES, REFS.map((r, i) => (i === 2 ? { ...r, expression: 'him' } : r)))).toBeNull()
    expect(parseReferentMarks(PASSAGE, [CHOICES[1]!, CHOICES[0]!, ...CHOICES.slice(2)], REFS)).toBeNull() // 차례가 뒤바뀜
    expect(parseReferentMarks(PASSAGE, CHOICES, null)).toBeNull()
  })
  it('splitByMarks: 지칭어만 표시 · 이어 붙이면 원문 그대로', () => {
    const marks = parseReferentMarks(PASSAGE, CHOICES, REFS)!
    const [p1, p2] = PASSAGE.split('\n\n') as [string, string]
    const a = splitByMarks(p1, marks, 0)
    const b = splitByMarks(p2, marks, a.next)
    expect(a.next).toBe(2)
    expect(b.next).toBe(5)
    expect(a.segments.map((s) => s.text).join('')).toBe(p1)
    expect(b.segments.map((s) => s.text).join('')).toBe(p2)
    expect([...a.segments, ...b.segments].filter((s) => s.mark).map((s) => `${s.mark!.label}${s.text}`)).toEqual(['(a)She', '(b)she', '(c)her', '(d)her', '(e)she'])
    // (c) 는 「shook her head」 의 her 가 아니라 구절 「bent over her pots」 안의 her
    const c = b.segments.findIndex((s) => s.mark?.label === '(c)')
    expect(b.segments[c - 1]!.text.endsWith('bent over ')).toBe(true)
  })
  it('parseBankItem: 선택지 「(a) She」 꼴 · 지문 표시 · 채점 번호는 그대로(1..5)', () => {
    const it0 = parseBankItem(referRow)!
    const p = it0.payload as DcpChoicePayload
    expect(it0.type).toBe('long_reference')
    expect(p.choices).toEqual(['(a) She', '(b) she', '(c) her', '(d) her', '(e) she'])
    const html = renderToStaticMarkup(<DcpChoiceItem payload={p} submitting={false} onSubmit={() => {}} />)
    expect(html).toContain('data-testid="referent-passage"')
    expect(html.match(/<u /g)?.length).toBe(5)
  })
  it('짧은 글 지칭 refer 도 같은 꼴(밑줄 다섯 · 선지 (a)~(e)) — 판정 20:45', () => {
    const it0 = parseBankItem({ ...referRow, type: 'refer' })!
    const p = it0.payload as DcpChoicePayload
    expect(p.choices).toEqual(['(a) She', '(b) she', '(c) her', '(d) her', '(e) she'])
    const html = renderToStaticMarkup(<DcpChoiceItem payload={p} submitting={false} onSubmit={() => {}} />)
    expect(html.match(/<u /g)?.length).toBe(5)
  })
  it('표시가 성립 안 하면 예전 그대로(문항을 잃지 않는다)', () => {
    const it0 = parseBankItem({ ...referRow, payload: { ...referRow.payload, referents: undefined } })!
    expect((it0.payload as DcpChoicePayload).choices).toEqual(CHOICES)
    expect((it0.payload as DcpChoicePayload).marks ?? null).toBeNull()
  })
})

describe('칸 대응 · 이름표', () => {
  it('long_reference → X-REFER(R1) · insert → R-INSERT(R2) · 이름 「지칭」 「문장 넣기」', () => {
    expect(FACTORY_TYPE.long_reference).toBe('X-REFER')
    expect(FACTORY_TYPE.insert).toBe('R-INSERT')
    expect(typeLabel('long_reference')).toBe('지칭')
    expect(typeLabel('insert')).toBe('문장 넣기')
  })
  it('기준별로 짧은 글 지칭 refer 는 R1-D1 · 장문 long_reference 는 R1-D2(단계 규칙 · 판정 20:45) · 넣기는 R2 칸 하나에 정확히 붙는다', () => {
    const cells = ['R1-D1', 'R1-D2', 'R1-D3', 'R2-D1', 'R2-D2', 'R2-D3', 'R2-D4'] as const
    const at = (t: string) => cells.filter((c) => itemTypesForCell(c).includes(t))
    expect(at('refer')).toEqual(['R1-D1'])
    expect(at('long_reference')).toEqual(['R1-D2'])
    expect(at('insert')).toHaveLength(1)
    expect(at('insert')[0]!.startsWith('R2-')).toBe(true)
    for (const basis of ['g1', 'g2'] as const) {
      const byBasis = cells.filter((c) => itemTypesForCell(c, { basis, byBasis: true }).includes('long_reference'))
      expect(byBasis).toEqual(['R1-D2'])
      expect(cells.filter((c) => itemTypesForCell(c, { basis, byBasis: true }).includes('refer'))).toEqual(['R1-D1'])
    }
  })
})
