// apps/web/src/lib/csat/cause-probe/__tests__/build.test.ts
import { describe, expect, it } from 'vitest'

import { buildProbeSet, type ProbeSource } from '../build'

const MEANINGS: Record<string, string> = { secrecy: '비밀', supply: '공급', demand: '수요', profit: '이익' }
const base = (over: Partial<ProbeSource> = {}): ProbeSource => ({
  itemId: 'X#31',
  typeId: 'R-BLANK',
  sentences: [
    'These firms made it their business to know the state of supply and demand in both regions.',
    'Because this information was the key to ____, these firms worked in relative secrecy.',
    'Short one.',
    'They benefited from the appearance of commodities futures markets in the nineteenth century.',
    'Access to information helped them easily cover the risks of price changes over time.',
    'Much of the trade was carried out within a single firm operating in several countries.',
  ],
  choices: ['profitability of their trade', 'unification of the markets', 'innovation in new systems', 'regulation by the states', 'cooperation with rivals'],
  answer: 1,
  requiredVocab: ['secrecy', 'supply', 'made it their business'],
  evidenceSentences: [1, 2],
  evidenceReasoning: '양쪽 시장의 차이를 아는 정보가 이득의 원천이라 비밀로 한다',
  distractors: [
    { n: 2, whyTempting: 'single firm 이 통합처럼 읽힌다', howToReject: '통합은 비밀로 할 이유가 아니다' },
    { n: 3, whyTempting: null, howToReject: '시장을 만든 것이 아니다' },
  ],
  meaningOf: (w) => MEANINGS[w.toLowerCase()] ?? null,
  otherMeanings: ['용기', '속도', '정원', '의무', '기억'],
  ...over,
})

describe('buildProbeSet', () => {
  it('빈칸 문항 — 네 종류를 모두 만들고, 낱말 · 근거는 바로 쓸 수 있다', () => {
    const s = buildProbeSet(base())
    expect(s.minis.map((m) => [m.kind, m.status])).toEqual([['vocab', 'ready'], ['sentence', 'needs_authoring'], ['evidence', 'ready'], ['contrast', 'needs_authoring']])
    const v = s.minis[0]
    expect(v.options).toHaveLength(4)
    expect(v.options[v.answer! - 1]).toBe(MEANINGS[String(v.target.word)])
    const e = s.minis[2]
    expect(e.reuse).toBe('judge-first-evidence')
    expect(e.options[e.answer! - 1]).toBe('1번 문장')
    expect(e.options).not.toContain('2번 문장') // 다른 근거 문장은 오답 보기로 쓰지 않는다
    expect(s.minis[3].target.option).toBe(2) // 끌리는 이유가 적힌 선지
  })
  it('같은 입력이면 같은 결과(씨앗이 문항 id)', () => {
    expect(buildProbeSet(base())).toEqual(buildProbeSet(base()))
  })
  it('본 문항의 답을 흘리는 경우는 만들지 않고 사유를 남긴다', () => {
    const order = buildProbeSet(base({ typeId: 'R-ORDER' }))
    expect(order.skipped.map((x) => x.kind)).toEqual(['evidence', 'contrast'])
    expect(order.hints!.steps[1].status).toBe('needs_authoring') // 근거 범위가 곧 답의 자리
    const vocabType = buildProbeSet(base({ typeId: 'R-VOCAB' }))
    expect(vocabType.skipped.map((x) => x.kind)).toEqual(['vocab', 'contrast'])
    const fact = buildProbeSet(base({ typeId: 'X-FACT' }))
    expect(fact.skipped.find((x) => x.kind === 'contrast')?.reason).toContain('참 진술')
    // 선지에 나온 낱말은 뜻 보기에서 뺀다
    const leak = buildProbeSet(base({ requiredVocab: ['profitability'], meaningOf: () => '수익성' }))
    expect(leak.skipped.find((x) => x.kind === 'vocab')).toBeTruthy()
  })
  it('자료가 없으면 빈 문항 대신 사유', () => {
    const s = buildProbeSet(base({ sentences: [], evidenceSentences: [], requiredVocab: [], distractors: [] }))
    expect(s.minis).toEqual([])
    expect(s.skipped).toHaveLength(4)
    expect(s.hints).toBeNull()
    expect(s.hintSkip).toBe('정답 근거 문장 번호 없음')
  })
  it('힌트 다섯 단계 — ① 없음 ② 근거 범위 ③ 낱말 뜻은 자료에서, ④ ⑤ 는 글을 써야 한다', () => {
    const h = buildProbeSet(base()).hints!
    expect(h.steps.map((x) => x.status)).toEqual(['ready', 'ready', 'ready', 'needs_authoring', 'needs_authoring'])
    expect(h.steps[1].text).toBe('1번 ~ 3번 문장 사이에 답의 근거가 있어요.')
    expect(h.steps[2].text).toBe('secrecy: 비밀 · supply: 공급')
    expect(h.steps[3].target?.sentence).toBe(1)
  })
})
