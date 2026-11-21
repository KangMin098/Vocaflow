// apps/web/src/components/practice/__tests__/bank-new-types.test.tsx
// 작업 A 의 새 교재 유형 둘(2026-11-20) — 무관한 문장(irrelevant · R6-D2) · 글의 순서 다섯 선지형(order_choice · R2-D1 · R2-D2).
// 꼭지 파서(parseBankItem) → 선택지 화면(DcpChoiceItem · 정답 공개) → 지도 유형 → 칸 대응을 한 줄로 본다.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { DcpChoicePayload, DcpGradeOk } from '@/lib/learner/dcp'

const actions = vi.hoisted(() => ({ gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() }))
vi.mock('@/lib/learner/dcp-actions', () => actions)

import { FACTORY_TYPE, fitOf, itemTypesForCell, itemTypesNearCell, typeLabel } from '@/lib/csat/map/v5/bank'
import { IRRELEVANT_STEM_KO, parseBankItem, parseItem } from '@/lib/learner/dcp-parse'
import { CHOICE_DCP_TYPES, isBankChoiceDcpType, isClassifiedDcpType } from '@/lib/learner/dcp-types'

import { DcpChoiceItem, passageParagraphs } from '../DcpItems'
import { DcpRevisitView } from '../DcpPlayer'

const ORDER_CHOICES = ['(A) - (C) - (B)', '(B) - (A) - (C)', '(B) - (C) - (A)', '(C) - (A) - (B)', '(C) - (B) - (A)']
const orderRow = {
  id: 'o1',
  type: 'order_choice',
  paragraph_idx: 903,
  payload: {
    passage: 'Cities grow when roads open.\n\n(A) Later, shops follow the traffic.\n\n(B) First, people move closer to the road.\n\n(C) Finally, the town becomes a city.',
    intro: 'Cities grow when roads open.',
    parts: { A: 'Later, shops follow the traffic.', B: 'First, people move closer to the road.', C: 'Finally, the town becomes a city.' },
    choices: ORDER_CHOICES,
    stem_ko: '주어진 글 다음에 이어질 글의 순서로 가장 적절한 것은?',
  },
}
const SENTENCES = ['Sleep helps memory.', 'During sleep the brain replays the day.', 'Bananas are rich in potassium.', 'This replay makes memories stronger.', 'So students should sleep well before tests.']
const irrelevantRow = { id: 'i1', type: 'irrelevant', paragraph_idx: 902, payload: { intro: 'Scientists study why we sleep.', sentences: SENTENCES } }

describe('parseBankItem — 새 유형 둘', () => {
  it('order_choice 는 선택지 문항(passage · 고정 선지 다섯 · 묻는 말)으로 받는다', () => {
    const it0 = parseBankItem(orderRow)
    expect(it0?.type).toBe('order_choice')
    expect(it0?.paragraphIdx).toBe(903)
    const p = it0?.payload as DcpChoicePayload
    expect(p.choices).toEqual(ORDER_CHOICES)
    expect(p.passage).toContain('(B) First')
    expect(CHOICE_DCP_TYPES).toContain('order_choice')
  })
  it('일반 parseItem 은 order_choice 를 버린다 — grade_dcp_item 이 모른다(은행 채점만)', () => {
    expect(parseItem(orderRow)).toBeNull()
  })
  it('irrelevant 는 {intro, sentences[5]} → 지문(①~⑤ 붙인 한 문단) · 선택지 다섯 문장', () => {
    const it0 = parseBankItem(irrelevantRow)
    expect(it0?.type).toBe('irrelevant')
    expect(isBankChoiceDcpType(it0?.type)).toBe(true)
    const p = it0?.payload as DcpChoicePayload
    expect(p.stemKo).toBe(IRRELEVANT_STEM_KO)
    expect(p.choices).toEqual(SENTENCES)
    expect(p.passage.startsWith('Scientists study why we sleep. ① Sleep helps memory. ② During')).toBe(true)
    expect(p.passage).toContain('⑤ So students')
    expect(parseItem(irrelevantRow)).toBeNull()
    expect(isClassifiedDcpType('irrelevant')).toBe(true)
  })
  it('irrelevant 꼴이 어긋나면 거른다(문장 넷 · 빈 문장 · intro 없음)', () => {
    expect(parseBankItem({ ...irrelevantRow, payload: { ...irrelevantRow.payload, sentences: SENTENCES.slice(0, 4) } })).toBeNull()
    expect(parseBankItem({ ...irrelevantRow, payload: { ...irrelevantRow.payload, sentences: [...SENTENCES.slice(0, 4), ' '] } })).toBeNull()
    expect(parseBankItem({ ...irrelevantRow, payload: { sentences: SENTENCES } })).toBeNull()
  })
})

describe('화면 — 문단 · (A)(B)(C) · 정답 공개', () => {
  it('passageParagraphs: 빈 줄로 문단을 나누고 머리 (A)(B)(C) 를 뗀다 · 빈 줄 없으면 한 문단 그대로', () => {
    expect(passageParagraphs(orderRow.payload.passage)).toEqual([
      { label: null, body: 'Cities grow when roads open.' },
      { label: '(A)', body: 'Later, shops follow the traffic.' },
      { label: '(B)', body: 'First, people move closer to the road.' },
      { label: '(C)', body: 'Finally, the town becomes a city.' },
    ])
    expect(passageParagraphs('One line.\nSame paragraph.')).toEqual([{ label: null, body: 'One line.\nSame paragraph.' }])
  })
  it('order_choice: 주어진 글과 (A)(B)(C) 가 따로 문단으로 · 머리는 굵게 · 선지 다섯', () => {
    const item = parseBankItem(orderRow)!
    const html = renderToStaticMarkup(<DcpChoiceItem payload={item.payload as DcpChoicePayload} submitting={false} onSubmit={() => {}} />)
    expect(html.match(/<p class="font-body text-\[13px\] leading-\[1\.75\]/g)).toHaveLength(4)
    expect(html).toContain('<strong class="font-[700]">(A) </strong>Later, shops follow the traffic.')
    expect(html).toContain('<strong class="font-[700]">(C) </strong>')
    expect(html.match(/role="radio"/g)).toHaveLength(5)
    expect(html).toContain('(C) - (B) - (A)')
  })
  it('irrelevant: 묻는 말 · ①~⑤ 지문 · 다섯 문장 선지', () => {
    const item = parseBankItem(irrelevantRow)!
    const html = renderToStaticMarkup(<DcpChoiceItem payload={item.payload as DcpChoicePayload} submitting={false} onSubmit={() => {}} />)
    expect(html).toContain(IRRELEVANT_STEM_KO)
    expect(html).toContain('③ Bananas are rich in potassium.')
    expect(html.match(/role="radio"/g)).toHaveLength(5)
  })
  it('irrelevant 오답 공개는 answer_key.position 의 문장을 정답으로 보인다', () => {
    const item = parseBankItem(irrelevantRow)!
    const wrong: DcpGradeOk = { ok: true, correct: false, attemptId: 'a1', answerKey: { position: 3, rationale_ko: '바나나 이야기는 잠과 기억의 흐름에서 벗어난다.' } }
    const html = renderToStaticMarkup(<DcpRevisitView entry={{ item, result: wrong, submitted: { choice: 1 } }} items={[item]} onBack={() => {}} />)
    expect(html).toContain('정답')
    expect(html).toContain('Bananas are rich in potassium.')
    expect(html).toContain('아쉬워요')
  })
})

describe('지도 — 유형 → 칸 · 이름표', () => {
  it('order_choice 는 R-ORDER(R2) · 「글의 순서」 · R2-D1 · R2-D2 에 닿고 R2-D3 · R2-D4 에는 정확히 닿지 않는다', () => {
    expect(FACTORY_TYPE.order_choice).toBe('R-ORDER')
    expect(typeLabel('order_choice')).toBe('글의 순서')
    expect(typeLabel('order')).toBe('순서')
    expect(itemTypesForCell('R2-D1')).toContain('order_choice')
    expect(itemTypesForCell('R2-D2')).toContain('order_choice')
    expect(itemTypesForCell('R2-D3')).not.toContain('order_choice')
    expect(itemTypesForCell('R2-D4')).not.toContain('order_choice')
    expect(itemTypesNearCell('R2-D3')).toContain('order_choice') // 한 단계 이웃(D2)
    expect(itemTypesNearCell('R2-D4')).not.toContain('order_choice')
  })
  it('order_choice 교재는 R2-D1 · R2-D2 에 정확히(exact) 붙고 R2-D3 에는 쉬운 쪽 이웃이다', () => {
    const o = { basis: 'kice3' as const, mapTask: 'R2', itemTypes: ['order_choice'] }
    expect(fitOf(o, 'kice3', 'R2-D1')?.fit).toBe('exact')
    expect(fitOf(o, 'kice3', 'R2-D2')?.fit).toBe('exact')
    expect(fitOf(o, 'kice3', 'R2-D3')?.fit).toBe('easier')
    expect(fitOf(o, 'kice3', 'R2-D4')).toBeNull()
  })
  it('irrelevant 는 R-IRRELEVANT(R6) · R6-D2 · 「무관한 문장」', () => {
    expect(FACTORY_TYPE.irrelevant).toBe('R-IRRELEVANT')
    expect(typeLabel('irrelevant')).toBe('무관한 문장')
    expect(itemTypesForCell('R6-D2')).toContain('irrelevant')
  })
})
