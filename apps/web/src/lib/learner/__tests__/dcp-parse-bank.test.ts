// apps/web/src/lib/learner/__tests__/dcp-parse-bank.test.ts
// 교재 은행 꼭지 파서 — parseItem 에 밑줄 고르기(vocab_choice)만 더한다. 일반 parseItem 은 그대로 vocab_choice 를 거른다.
import { describe, expect, it } from 'vitest'

import { parseBankItem, parseItem } from '../dcp-parse'

const marks = ['improve', 'reduce', 'rise', 'stable', 'clear'].map((word, i) => ({ word, label: '①②③④⑤'[i], sentenceIdx: i }))
const vocab = {
  id: 'v1',
  type: 'vocab_choice',
  paragraph_idx: 901,
  payload: {
    sentences: ['Rules improve trust.', 'Fees reduce demand.', 'Prices rise fast.', 'Markets stay stable.', 'The goal is clear.'],
    underlines: marks,
  },
}

describe('parseBankItem', () => {
  it('vocab_choice 를 밑줄 고르기 문항으로 낸다(묻는 말 · 밑줄 다섯 · 문단 번호)', () => {
    const it0 = parseBankItem(vocab)
    expect(it0?.type).toBe('vocab_choice')
    expect(it0?.paragraphIdx).toBe(901)
    expect(it0 && 'underlines' in it0.payload ? it0.payload.underlines.map((u) => u.word) : null).toEqual(['improve', 'reduce', 'rise', 'stable', 'clear'])
  })
  it('일반 parseItem 은 여전히 vocab_choice 를 거른다(일반 채점이 아직 받지 않는다)', () => {
    expect(parseItem(vocab)).toBeNull()
  })
  it('밑줄이 그 문장에 없거나 다섯이 아니면 거른다 · 다른 교재 유형도 거른다', () => {
    expect(parseBankItem({ ...vocab, payload: { ...vocab.payload, underlines: marks.slice(0, 4) } })).toBeNull()
    expect(parseBankItem({ ...vocab, payload: { ...vocab.payload, underlines: marks.map((m, i) => (i === 0 ? { ...m, word: 'absent' } : m)) } })).toBeNull()
    expect(parseBankItem({ ...vocab, type: 'grammar_choice' })).toBeNull()
  })
  it('선택지 유형은 parseItem 과 같다', () => {
    const topic = { id: 't1', type: 'topic', paragraph_idx: 0, payload: { passage: 'A text.', choices: ['a', 'b', 'c', 'd', 'e'], stem_ko: '주제는?' } }
    expect(parseBankItem(topic)).toEqual(parseItem(topic))
  })
})
