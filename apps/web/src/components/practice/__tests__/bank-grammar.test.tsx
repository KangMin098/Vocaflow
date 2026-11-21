// apps/web/src/components/practice/__tests__/bank-grammar.test.tsx
// 교재 어법 5밑줄(grammar_choice · 수능 29번 꼴 · B② 2026-11-21) — 꼭지 파서 → 밑줄 화면 → 지도 유형 · 칸 대응 · 이름표.
// 채점은 bank_grade_item 의 밑줄 분기(vocab_choice · irrelevant)에 grammar_choice 를 더해야 한다(DB · 초안 _f/B_GRAMMAR_READY.md).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const actions = vi.hoisted(() => ({ gradeDcpItem: vi.fn(), recordDcpErrorCause: vi.fn() }))
vi.mock('@/lib/learner/dcp-actions', () => actions)

import { FACTORY_TYPE, itemTypesForCell, typeLabel } from '@/lib/csat/map/v5/bank'
import { parseBankItem, parseItem } from '@/lib/learner/dcp-parse'
import { gradeUnderlineChoice, type DcpUnderlinePayload } from '@/lib/learner/dcp-underline'

import { DcpUnderlineChoiceItem } from '../DcpItems'

/** 개발 DB grammar_choice 실측 모양(sentences · underlines{word,label,sentenceIdx,tokenIdx} · answer_key{position,original,rule,explanation_ko}) */
const row = {
  id: 'g1',
  type: 'grammar_choice',
  paragraph_idx: 903,
  payload: {
    sentences: ['The US has stood as a reference point.', 'This collectives are organized loosely.', 'They provide training that helps.', 'It is a network.', 'It took an hour.'],
    underlines: [
      { word: 'a', label: '①', sentenceIdx: 0, tokenIdx: 5 },
      { word: 'This', label: '②', sentenceIdx: 1, tokenIdx: 0 },
      { word: 'that', label: '③', sentenceIdx: 2, tokenIdx: 3 },
      { word: 'a', label: '④', sentenceIdx: 3, tokenIdx: 2 },
      { word: 'an', label: '⑤', sentenceIdx: 4, tokenIdx: 2 },
    ],
  },
}

describe('어법 5밑줄 — grammar_choice', () => {
  it('parseBankItem 이 밑줄 문항으로 낸다 · 묻는 말은 어법 · 일반 parseItem 은 거른다', () => {
    const it0 = parseBankItem(row)!
    expect(it0.type).toBe('grammar_choice')
    const p = it0.payload as DcpUnderlinePayload
    expect(p.underlines.map((u) => u.label)).toEqual(['①', '②', '③', '④', '⑤'])
    expect(p.stemKo).toBe('다음 글의 밑줄 친 부분 중, 어법상 틀린 것은?')
    expect(parseItem(row)).toBeNull()
  })
  it('화면: 지문 속 밑줄 다섯(같은 낱말 a 는 tokenIdx 자리) + ①~⑤ 라디오 다섯', () => {
    const p = parseBankItem(row)!.payload as DcpUnderlinePayload
    const html = renderToStaticMarkup(<DcpUnderlineChoiceItem payload={p} submitting={false} onSubmit={() => {}} />)
    expect(html.match(/<u /g)?.length).toBe(5)
    expect(html.match(/role="radio"/g)?.length).toBe(5)
    expect(html).toContain('aria-label="② This"')
    // 첫 문장의 a(tokenIdx 5)가 ① — 앞의 낱말 as 는 밑줄 밖
    expect(html).toContain('<span>as</span><span> </span><span class="whitespace-nowrap"><sup class="mr-[1px] font-mono text-[10px] font-[700] text-[var(--p)]" aria-hidden="true">①</sup>')
  })
  it('채점 규칙: 고른 번호 = answer_key.position', () => {
    expect(gradeUnderlineChoice({ position: 2 }, { choice: 2 })).toBe(true)
    expect(gradeUnderlineChoice({ position: 2 }, { choice: 1 })).toBe(false)
  })
  it('지도: R-GRAMMAR · 이름표 「어법」 · S2-D3 에만 닿는다(평가원 · 학년 평균 모두)', () => {
    expect(FACTORY_TYPE.grammar_choice).toBe('R-GRAMMAR')
    expect(typeLabel('grammar_choice')).toBe('어법')
    expect(itemTypesForCell('S2-D3')).toContain('grammar_choice')
    // 학년 학평 평균(byBasis)으로 재도 세 기준 모두 S2-D3 하나 — 단계 규칙(FACTORY_TYPE_LEVELS) 불필요
    for (const basis of ['g1', 'g2', 'kice3'] as const) {
      expect(['S2-D2', 'S2-D3', 'S2-D4'].map((c) => itemTypesForCell(c as never, { basis, byBasis: true }).includes('grammar_choice'))).toEqual([false, true, false])
    }
    expect(itemTypesForCell('S2-D2')).not.toContain('grammar_choice')
    expect(itemTypesForCell('S2-D4')).not.toContain('grammar_choice')
  })
})
