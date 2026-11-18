// apps/web/src/lib/csat/map/v5/__tests__/bank-vocab.test.ts
//
// LONG_B 1단계 — 교재 은행 꼭지가 어휘 vocab_choice(밑줄 다섯 중 하나)를 화면 문항으로 받는다. 공장 연습(parseItem)은 그대로 거른다.
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => null }))

import { parseItem } from '@/lib/learner/dcp-parse'

import { bankItemOf } from '../bank-server'

const sentences = ['Suppose a forgery is indistinguishable from an original.', 'Viewers cannot tell them apart.', 'Explaining the wrong is easier than it appears.', 'The economic answer is true and insufficient.', 'One account appeals to history.']
const underlines = [
  { word: 'indistinguishable', label: '①', sentenceIdx: 0 },
  { word: 'apart', label: '②', sentenceIdx: 1 },
  { word: 'easier', label: '③', sentenceIdx: 2 },
  { word: 'insufficient', label: '④', sentenceIdx: 3 },
  { word: 'history', label: '⑤', sentenceIdx: 4 },
]
const row = (payload: unknown) => ({ id: 'e8f967f4-464e-44b0-9c6a-44b19fc5fd50', type: 'vocab_choice', paragraph_idx: 901, payload })

describe('교재 꼭지의 어휘 문항(bankItemOf)', () => {
  it('밑줄 다섯이 맞으면 밑줄 화면 문항 — 묻는 말 포함', () => {
    const it0 = bankItemOf(row({ sentences, underlines }))
    expect(it0).toMatchObject({ type: 'vocab_choice', paragraphIdx: 901, payload: { stemKo: '밑줄 친 낱말 중 문맥상 쓰임이 적절하지 않은 것은?' } })
    expect((it0!.payload as { underlines: unknown[] }).underlines).toHaveLength(5)
  })
  it('꼴이 맞지 않으면 빼고(밑줄 넷 · 문장에 없는 낱말) — 공장 연습의 parseItem 은 여전히 교재용으로 거른다', () => {
    expect(bankItemOf(row({ sentences, underlines: underlines.slice(0, 4) }))).toBeNull()
    expect(bankItemOf(row({ sentences, underlines: underlines.map((u, i) => (i === 2 ? { ...u, word: 'harder' } : u)) }))).toBeNull()
    expect(parseItem(row({ sentences, underlines }))).toBeNull()
  })
  it('다른 유형은 parseItem 그대로', () => {
    const choice = { id: 'x', type: 'topic', paragraph_idx: 0, payload: { passage: 'p', choices: ['a', 'b', 'c', 'd', 'e'], stem_ko: '주제는?' } }
    expect(bankItemOf(choice)).toEqual(parseItem(choice))
  })
})
