// apps/web/src/lib/csat/cause-probe/__tests__/build.test.ts
import { describe, expect, it } from 'vitest'

import { buildProbeSet, CLOSED_KINDS, SCREEN_MISMATCH_REASON, complexity, EVIDENCE_IS_ANSWER_TYPES, HINT_MIN_STEPS, NO_RELATION_STEP_TYPES, hintStepLeaks, trimLeakyHint, type ProbeSource } from '../build'

const MEANINGS: Record<string, string> = { secrecy: '비밀', supply: '공급', demand: '수요', profitability: '수익성', commodities: '상품' }
const base = (over: Partial<ProbeSource> = {}): ProbeSource => ({
  itemId: 'X#31',
  typeId: 'R-BLANK',
  stem: '다음 빈칸에 들어갈 말로 가장 적절한 것은?',
  sentences: [
    'These firms made it their business to know the state of supply and demand in both regions.',
    'Because this information was the key to ____, these firms worked in relative secrecy.',
    'They benefited from the appearance of commodities futures markets, which allowed them to fix prices before the grain was shipped.',
    'Short one here.',
    'Access to information helped them easily cover the risks of price changes over time.',
    'Much of the trade was carried out within a single firm operating in several countries.',
    'Few outsiders ever learned how these arrangements actually worked in practice.',
  ],
  choices: ['profitability of their trade', 'unification of the markets', 'innovation in new systems', 'regulation by the states', 'cooperation with rivals'],
  answer: 1,
  requiredVocab: ['secrecy', 'supply', 'commodities', 'profitability', 'made it their business', 'tariff'],
  evidenceSentences: [1, 2],
  evidenceQuote: 'these firms made it their business to know the state of supply and demand in both',
  evidenceReasoning: '양쪽 시장의 차이를 아는 정보가 이득의 원천이라 비밀로 한다',
  distractors: [
    { n: 2, whyTempting: 'single firm 이 통합처럼 읽힌다', howToReject: '통합은 비밀로 할 이유가 아니다' },
    { n: 3, whyTempting: null, howToReject: '시장을 만든 것이 아니다' },
  ],
  meaningOf: (w) => MEANINGS[w.toLowerCase()] ?? null,
  ...over,
})
const kinds = (s: ReturnType<typeof buildProbeSet>) => s.minis.map((m) => m.kind)

describe('buildProbeSet(probe-7)', () => {
  it('빈칸 문항 — 낱말 · 문장 · 근거 · 대조 · 지칭을 만들고 단순 발문은 발문 미니 문항을 내지 않는다', () => {
    const s = buildProbeSet(base())
    expect(kinds(s)).toEqual(['vocab', 'sentence', 'evidence', 'contrast', 'ref'])
    expect(s.skipped).toEqual([{ kind: 'stem', reason: '단순 발문' }])
    expect(s.rev).toBe('probe-7')
  })
  it('문장 — 근거 문장이 아니라 그 곁의 가장 복잡한 문장을 겨냥한다(밑줄 · 빈칸 문장 제외)', () => {
    const m = buildProbeSet(base()).minis.find((x) => x.kind === 'sentence')!
    expect(m.target.sentence).toBe(3) // 1 · 2 는 근거, 4 는 짧다
    expect(complexity('They benefited from markets, which allowed them to fix prices.')).toBe(10 + 6)
  })
  it('근거 — 인용문이 그 번호의 문장에 있을 때만, 오답 보기는 근거와 그 이웃을 피한다', () => {
    const m = buildProbeSet(base()).minis.find((x) => x.kind === 'evidence')!
    expect(m.reuse).toBe('judge-first-evidence')
    expect(m.options[m.answer! - 1]).toBe('1번 문장')
    expect(m.options).not.toContain('2번 문장')
    expect(m.options).not.toContain('3번 문장') // 근거(2)의 이웃
    const off = buildProbeSet(base({ evidenceQuote: 'a phrase that is nowhere in those sentences at all' }))
    expect(off.skipped.find((x) => x.kind === 'evidence')?.reason).toContain('인용문')
    expect(buildProbeSet(base({ typeId: 'R-GRAMMAR' })).skipped.find((x) => x.kind === 'evidence')?.reason).toContain('뜻을 묻는 유형')
  })
  it('낱말 — 지문에 없는 낱말 · 선지와 어근이 같은 낱말 · 구는 빼고, 뜻은 글 채우기가 정한다', () => {
    const m = buildProbeSet(base()).minis.find((x) => x.kind === 'vocab')!
    expect(m.status).toBe('needs_authoring')
    expect(['secrecy', 'supply', 'commodities']).toContain(m.target.word) // profitability(선지) · tariff(지문에 없음) · 구 제외
    const none = buildProbeSet(base({ requiredVocab: ['profitability', 'tariff'] }))
    expect(none.skipped.find((x) => x.kind === 'vocab')).toBeTruthy()
  })
  it('본 문항의 답을 흘리는 유형은 만들지 않는다', () => {
    const order = buildProbeSet(base({ typeId: 'R-ORDER', stem: '주어진 글 다음에 이어질 글의 순서로 가장 적절한 것은?' }))
    expect(kinds(order)).toEqual(['vocab', 'sentence', 'ref'])
    expect(order.hints!.lastStep).toBe(4) // 자리 유형은 마지막(논리 관계) 단계를 두지 않는다
    expect(order.hints!.steps[1].status).toBe('needs_authoring') // 근거 범위 대신 단서의 종류
    const refer = buildProbeSet(base({ typeId: 'X-REFER', stem: '밑줄 친 (a)~(e) 중에서 가리키는 대상이 나머지 넷과 다른 것은?' }))
    expect(kinds(refer)).toEqual(['sentence', 'stem'])
    const fact = buildProbeSet(base({ typeId: 'X-FACT', stem: '윗글에 관한 내용으로 적절하지 않은 것은?' }))
    expect(fact.skipped.find((x) => x.kind === 'contrast')?.reason).toContain('참 진술')
    expect(buildProbeSet(base({ typeId: 'R-NOTICE', stem: '안내문의 내용과 일치하지 않는 것은?' })).hints).toBeNull()
  })
  it('발문 — 부정형 · 복합 요구에만, 보기 셋(바른 요구 · 극성 뒤집기 · 대상 바꾸기)', () => {
    const neg = buildProbeSet(base({ typeId: 'X-FACT', stem: '윗글에 관한 내용으로 적절하지 않은 것은?' })).minis.find((x) => x.kind === 'stem')!
    expect(neg.status).toBe('ready')
    expect(neg.options).toHaveLength(3)
    expect(neg.options[neg.answer! - 1]).toBe('글의 내용과 맞지 않는 것 하나')
    expect(neg.target).toEqual({ polarity: 'negative', demand: 'not-match' })
    const pair = buildProbeSet(base({ typeId: 'R-SUMMARY', stem: '다음 글의 내용을 한 문장으로 요약하고자 한다. 빈칸 (A), (B)에 들어갈 말로 가장 적절한 것은?' })).minis.find((x) => x.kind === 'stem')!
    expect(pair.target.demand).toBe('pair')
  })
  it('근거는 닫힌 종류다 · 근거 문장이 곧 정답인 유형(주장 · 요지 · 주제 · 제목 · 빈칸 · 요약)의 힌트는 3단계에서 끝난다', () => {
    expect(CLOSED_KINDS.has('evidence')).toBe(true)
    expect([...EVIDENCE_IS_ANSWER_TYPES].sort()).toEqual(['R-BLANK', 'R-CLAIM', 'R-GIST', 'R-SUMMARY', 'R-TITLE', 'R-TOPIC', 'X-BLANK', 'X-TITLE'])
    for (const typeId of EVIDENCE_IS_ANSWER_TYPES) {
      const h = buildProbeSet(base({ typeId })).hints!
      expect(h.lastStep, typeId).toBe(3)
      expect(h.steps.map((x) => x.n), typeId).toEqual([1, 2, 3])
    }
    // 목적 · 심경은 4단계(문장 해석)까지 — 관계 설명만 두지 않는다
    expect(buildProbeSet(base({ typeId: 'R-PURPOSE', stem: '다음 글의 목적으로 가장 적절한 것은?' })).hints!.steps).toHaveLength(4)
    expect(buildProbeSet(base({ typeId: 'R-MOOD' })).hints!.lastStep).toBe(4)
    // 함축 의미 · 장문 내용 불일치는 5단계(관계 설명)를 두지 않는다 — 4단계까지
    expect([...NO_RELATION_STEP_TYPES].sort()).toEqual(['R-FACT', 'R-IMPLY', 'X-FACT'])
    for (const typeId of NO_RELATION_STEP_TYPES) expect(buildProbeSet(base({ typeId })).hints!.steps.map((x) => x.n), typeId).toEqual([1, 2, 3, 4])
    // 뜻을 묻는 그 밖의 유형(두 칸 빈칸 등 — probe-6 부터 내용 일치는 4단계)은 5단계
    expect(buildProbeSet(base({ typeId: 'R-BLANK2' })).hints!.lastStep).toBe(5)
  })
  it('마지막 단계 자동 거르기 — 정답 선지의 내용어가 크게 겹치면 그 단계만 버린다(3단계 아래로는 줄이지 않는다)', () => {
    // 우리말 선지: 조사 · 어미가 달라도 같은 낱말로 본다
    expect(hintStepLeaks('이 문장은 성공하려면 인내심을 길러야 한다는 뜻이에요.', '성공하기 위해서는 인내심을 길러야 한다.')).toBe(true)
    expect(hintStepLeaks('사람들은 무언가가 하룻밤 사이에 일어나기를 기대한다는 뜻이에요.', '성공하기 위해서는 인내심을 길러야 한다.')).toBe(false)
    // 영어 선지: 힌트 글에 그 영어 표현이 그대로 실렸을 때
    expect(hintStepLeaks('정보가 profitability of their trade 의 열쇠였다는 뜻이에요.', 'profitability of their trade')).toBe(true)
    expect(hintStepLeaks('이 정보가 이득의 열쇠였다는 뜻이에요.', 'profitability of their trade')).toBe(false)
    // 선지가 자리 · 기호면 판정하지 않는다
    expect(hintStepLeaks('(B) 다음에 (A) 가 온다는 뜻이에요.', '(B) - (A) - (C)')).toBe(false)
    expect(hintStepLeaks('아무 글', null)).toBe(false)
    const steps = [1, 2, 3, 4, 5].map((n) => ({ n, text: n === 5 ? '성공하려면 인내심을 길러야 한다는 관계예요.' : `단계 ${n}` }))
    expect(trimLeakyHint(steps, '성공하기 위해서는 인내심을 길러야 한다.')).toEqual({ steps: steps.slice(0, 4), trimmedFrom: 5 })
    expect(trimLeakyHint(steps, '안락함보다 도전을 택해야 한다.')).toEqual({ steps, trimmedFrom: null })
    // 이미 3단계면 더 줄이지 않는다
    const three = steps.slice(0, 3).map((x, i) => (i === 2 ? { ...x, text: '성공하려면 인내심을 길러야 한다.' } : x))
    expect(HINT_MIN_STEPS).toBe(3)
    expect(trimLeakyHint(three, '성공하기 위해서는 인내심을 길러야 한다.').trimmedFrom).toBeNull()
  })
  it('근거 번호가 문장 범위 밖이면 문장 · 근거 · 지칭 · 힌트를 만들지 않는다', () => {
    const s = buildProbeSet(base({ evidenceSentences: [9, 12] }))
    expect(kinds(s)).toEqual(['vocab', 'contrast'])
    expect(s.hintSkip).toBe('근거 문장 번호가 문장 단위 범위 밖')
  })
  it('힌트 — 뜻을 묻는 유형은 다섯 단계(① ② 는 자료만으로), 같은 입력이면 같은 결과', () => {
    const h = buildProbeSet(base({ typeId: 'R-BLANK2' })).hints!
    expect(h.steps.map((x) => x.status)).toEqual(['ready', 'ready', 'needs_authoring', 'needs_authoring', 'needs_authoring'])
    expect(h.steps[1].text).toBe('1번 ~ 3번 문장 사이에 답의 근거가 있어요.')
    expect(h.lastStep).toBe(5)
    expect(buildProbeSet(base())).toEqual(buildProbeSet(base()))
  })
  it('힌트 ② — 범위가 지문 전체면 근거 문장만으로 좁히고, 그래도 전체면 단서의 종류(글 채우기)로 바꾼다(probe-5)', () => {
    const four = base({ typeId: 'R-BLANK2', sentences: base().sentences.slice(0, 4) })
    // 근거 [2,3] → 여유 포함 1~4 = 지문 전체 → 근거만 2~3
    expect(buildProbeSet({ ...four, evidenceSentences: [2, 3] }).hints!.steps[1].text).toBe('2번 ~ 3번 문장 사이에 답의 근거가 있어요.')
    // 근거 [1,4] → 좁혀도 전체 → ② 는 글 채우기
    const whole = buildProbeSet({ ...four, evidenceSentences: [1, 4] }).hints!
    expect(whole.steps[1]).toMatchObject({ n: 2, status: 'needs_authoring', text: null })
    expect(whole.lastStep).toBe(5)
    // 전체가 아니면 예전 그대로(여유 한 문장)
    expect(buildProbeSet(base({ typeId: 'R-BLANK2', evidenceSentences: [3] })).hints!.steps[1].text).toBe('2번 ~ 4번 문장 사이에 답의 근거가 있어요.')
  })
  it('probe-7 — 문장 번호가 화면 문장 지도와 다르면 번호를 쓰는 것(문장 · 지칭 · 근거 · 힌트)을 만들지 않는다', () => {
    const s = buildProbeSet(base({ sentencesMatchScreen: false }))
    expect(kinds(s)).toEqual(['vocab', 'contrast'])
    expect(s.skipped.filter((x) => x.reason === SCREEN_MISMATCH_REASON).map((x) => x.kind)).toEqual(['sentence', 'evidence', 'ref'])
    expect(s.hints).toBeNull()
    expect(s.hintSkip).toBe(SCREEN_MISMATCH_REASON)
    // 생략 · true 는 예전 그대로
    expect(buildProbeSet(base({ sentencesMatchScreen: true }))).toEqual(buildProbeSet(base()))
  })
})
