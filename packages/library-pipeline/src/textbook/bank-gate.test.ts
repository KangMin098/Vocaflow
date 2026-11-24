// packages/library-pipeline/src/textbook/bank-gate.test.ts
import { describe, expect, it } from 'vitest'
import {
  blindPayload,
  composeBankProduct,
  judgeBankItem,
  judgeOptionsOnly,
  optionsOnlyPayload,
  type OptionsOnlyRecord,
  passageBand,
  rejectBankReviewRow,
  reviewTextBroken,
  stableOrder,
  type BankCandidate,
  type BankJudgeInput,
  type BankReviewRow,
} from './bank-gate'

const D = 'a'.repeat(64)
const D2 = 'b'.repeat(64)
const review = (persona: string, over: Partial<BankReviewRow> = {}): BankReviewRow => ({
  persona,
  verdict: 'pass',
  checked: ['근거 확인'],
  reviewer_model: persona === 'analyst' ? 'claude' : 'codex',
  reviewer_session: `s-${persona}`,
  blind_answer: persona === 'setter' ? 3 : null,
  reviewed_digest: D,
  ...over,
})
const base = (over: Partial<BankJudgeInput> = {}): BankJudgeInput => ({
  sourceEligible: true,
  sourceOriginal: true,
  formatPass: true,
  maker: { model: 'claude', session: 's-make' },
  answer: 3,
  currentDigest: D,
  reviews: [review('setter'), review('analyst'), review('tutor')],
  ...over,
})

describe('judgeBankItem — 일곱 조건', () => {
  it('모두 참이면 admitted', () => {
    const j = judgeBankItem(base())
    expect(j.state).toBe('admitted')
    expect(Object.values(j.conditions).every(Boolean)).toBe(true)
  })
  it('① 원천 부적격 → rejected', () => {
    const j = judgeBankItem(base({ sourceEligible: false }))
    expect(j.state).toBe('rejected')
    expect(j.conditions[1]).toBe(false)
  })
  it('② 자체 작성이 아님 → rejected', () => {
    expect(judgeBankItem(base({ sourceOriginal: false })).state).toBe('rejected')
  })
  it('③ 형식 관문 실패 → rejected', () => {
    expect(judgeBankItem(base({ formatPass: false })).state).toBe('rejected')
  })
  it('④ 만든 쪽 기록 없음 → held', () => {
    const j = judgeBankItem(base({ maker: { model: 'claude', session: '' } }))
    expect(j.state).toBe('held')
    expect(j.conditions[4]).toBe(false)
  })
  it('⑤ 한 역할이 revise → held · fail → rejected · 덜 봄 → in_review', () => {
    expect(judgeBankItem(base({ reviews: [review('setter'), review('analyst', { verdict: 'revise' }), review('tutor')] })).state).toBe('held')
    expect(judgeBankItem(base({ reviews: [review('setter'), review('analyst'), review('tutor', { verdict: 'fail' })] })).state).toBe('rejected')
    expect(judgeBankItem(base({ reviews: [review('setter'), review('analyst')] })).state).toBe('in_review')
  })
  it('⑥ 가림 답이 정답과 다르면 rejected · 출제자가 만든 쪽과 같은 모델이면 admitted 아님', () => {
    expect(judgeBankItem(base({ reviews: [review('setter', { blind_answer: 2 }), review('analyst'), review('tutor')] })).state).toBe('rejected')
    const same = judgeBankItem(base({ reviews: [review('setter', { reviewer_model: 'claude' }), review('analyst'), review('tutor')] }))
    expect(same.state).toBe('held')
    expect(same.conditions[6]).toBe(false)
  })
  it('⑦ 세 역할의 세션이 겹치거나 만든 세션이면 admitted 아님', () => {
    const dup = judgeBankItem(base({ reviews: [review('setter'), review('analyst', { reviewer_session: 's-setter' }), review('tutor')] }))
    expect(dup.state).toBe('held')
    expect(dup.conditions[7]).toBe(false)
    const maker = judgeBankItem(base({ reviews: [review('setter'), review('analyst', { reviewer_session: 's-make' }), review('tutor')] }))
    expect(maker.conditions[7]).toBe(false)
  })
  it('승인된 Codex 제작은 독립 세션 셋·가림 답·현재 판을 모두 확인한다', () => {
    const input = base({ maker: { model: 'codex', session: 's-make' }, reviews: ['setter', 'analyst', 'tutor'].map(p => review(p, { reviewer_model: 'codex' })), codexExecution: { digest: D, sessions: { setter: 's-setter', analyst: 's-analyst', tutor: 's-tutor' }, outputs: { blind: D, setter: D, analyst: D, tutor: D } } })
    expect(judgeBankItem(input).state).toBe('admitted')
    expect(rejectBankReviewRow(input.reviews[0], input.maker, input.codexExecution)).toBeNull()
    expect(judgeBankItem({ ...input, codexExecution: null }).state).toBe('held')
    expect(rejectBankReviewRow(input.reviews[0], input.maker)).toBe('setter_same_model_as_maker')
    expect(judgeBankItem({ ...input, codexExecution: { ...input.codexExecution!, digest: D2 } }).state).toBe('held')
    for (const persona of ['setter', 'analyst', 'tutor']) {
      const reviews = input.reviews.map(r => r.persona === persona ? { ...r, reviewer_session: 's-make' } : r)
      expect(judgeBankItem({ ...input, reviews }).state).toBe('held')
      expect(rejectBankReviewRow(reviews.find(r => r.persona === persona)!, input.maker)).toBe('reviewer_is_maker_session')
    }
    expect(judgeBankItem({ ...input, reviews: input.reviews.map(r => ({ ...r, reviewer_session: 'same' })) }).state).toBe('held')
    expect(judgeBankItem({ ...input, answer: 2 }).state).toBe('rejected')
    expect(judgeBankItem({ ...input, currentDigest: D2 }).state).toBe('in_review')
  })
  it('문항이 바뀌면(판이 다르면) 옛 판정은 세지 않는다 → in_review', () => {
    const j = judgeBankItem(base({ currentDigest: D2 }))
    expect(j.state).toBe('in_review')
    expect(j.reasons.some((r) => r.startsWith('stale_or_unknown_reviews'))).toBe(true)
  })
})

describe('rejectBankReviewRow', () => {
  const maker = { model: 'claude', session: 's-make' }
  it('정상 행은 받는다', () => {
    expect(rejectBankReviewRow(review('setter'), maker)).toBeNull()
    expect(rejectBankReviewRow(review('analyst'), maker)).toBeNull()
  })
  it('빈 모델 · 세션 · 만든 세션 · 도장 pass · 가림 답 없음 · 같은 모델 출제자 · 판 없음을 거른다', () => {
    expect(rejectBankReviewRow(review('tutor', { reviewer_model: '' }), maker)).toBe('reviewer_model_missing')
    expect(rejectBankReviewRow(review('tutor', { reviewer_session: '' }), maker)).toBe('reviewer_session_missing')
    expect(rejectBankReviewRow(review('tutor', { reviewer_session: 's-make' }), maker)).toBe('reviewer_is_maker_session')
    expect(rejectBankReviewRow(review('tutor', { checked: [] }), maker)).toBe('pass_without_checked')
    expect(rejectBankReviewRow(review('setter', { blind_answer: null }), maker)).toBe('setter_blind_answer_missing')
    expect(rejectBankReviewRow(review('setter', { reviewer_model: 'claude' }), maker)).toBe('setter_same_model_as_maker')
    expect(rejectBankReviewRow(review('tutor', { reviewed_digest: null }), maker)).toBe('digest_missing')
    expect(rejectBankReviewRow(review('nobody'), maker)).toMatch(/^persona_unknown/)
  })
})

describe('blindPayload', () => {
  it('정답 · 해설을 지운다', () => {
    const p = blindPayload({ passage: 'x', choices: ['a'], answer: 2, rationale_ko: 'r', explanation_ko: 'e' })
    expect(p).toEqual({ passage: 'x', choices: ['a'] })
  })
})

const cands = (type: string, n: number, articlePrefix = type): BankCandidate[] =>
  Array.from({ length: n }, (_, i) => ({ item_id: `${type}-${i}`, type, article_id: `${articlePrefix}-a${i}`, digest: D }))

describe('composeBankProduct', () => {
  const spec = { unitTypes: ['topic', 'main_point'], lessonsPerUnit: 4, itemsPerLesson: 2, seed: 'S' }
  it('2 단원 × 4 꼭지 × 2 문항 = 16 · 같은 글 되풀이 없음', () => {
    const out = composeBankProduct(spec, [...cands('topic', 12), ...cands('main_point', 12)])
    expect(out.shortfall).toEqual([])
    expect(out.articleIds).toHaveLength(16)
    expect(new Set(out.articleIds).size).toBe(16)
    expect(out.units.map((u) => u.item_type)).toEqual(['topic', 'main_point'])
  })
  it('결정론 — 입력 순서가 달라도 같은 결과', () => {
    const a = [...cands('topic', 12), ...cands('main_point', 12)]
    const x = composeBankProduct(spec, a)
    const y = composeBankProduct(spec, [...a].reverse())
    expect(x).toEqual(y)
  })
  it('같은 글에서 나온 두 유형의 문항이 한 품목에 둘 다 들어가지 않는다', () => {
    const shared: BankCandidate[] = [...cands('topic', 10, 'g'), ...cands('main_point', 10, 'g')]
    const out = composeBankProduct(spec, shared)
    expect(new Set(out.articleIds).size).toBe(out.articleIds.length)
    expect(out.shortfall.length).toBeGreaterThan(0)
  })
  it('먼저 실을 문항(판 교체)은 결정론 차례와 상관없이 실리고 빈 자리만 다른 문항으로 채운다(S48)', () => {
    const all = [...cands('topic', 12), ...cands('main_point', 12)]
    const keep = new Set(['topic-11', 'topic-10', 'main_point-11'])
    const out = composeBankProduct({ ...spec, preferItems: keep }, all)
    const ids = out.units.flatMap((u) => u.lessons.flatMap((l) => l.items.map((i) => i.item_id)))
    for (const k of keep) expect(ids).toContain(k)
    expect(ids).toHaveLength(16)
    expect(out.shortfall).toEqual([])
  })
  it('모자라면 채우지 않고 shortfall 에 적는다 · 다른 자리가 쓴 글을 뺀다', () => {
    const out = composeBankProduct({ ...spec, excludeArticles: new Set(['topic-a0', 'topic-a1']) }, [...cands('topic', 8), ...cands('main_point', 8)])
    expect(out.shortfall).toEqual([{ unit: 1, item_type: 'topic', need: 8, have: 6 }])
    expect(out.articleIds).not.toContain('topic-a0')
  })
})

describe('S27 — 깨진 지적문 · 닮은 소재 갈라 놓기', () => {
  it('글자는 있는데 한글이 없으면 깨진 출력이다', () => {
    expect(reviewTextBroken({ checked: ['??? "The tadpoles fled" ?? ???'], findings: [] })).toBe(true)
    expect(reviewTextBroken({ checked: [], findings: ['only English text'] })).toBe(true)
    expect(reviewTextBroken({ checked: ['오답 넷의 탈락 이유를 확인'], findings: ['"fled to a ditch" 는 지문과 다르다'] })).toBe(false)
    expect(reviewTextBroken({ checked: [], findings: [] })).toBe(false)
    expect(reviewTextBroken({ checked: [], findings: [{ note: '선지 ② 가 약하다' }] })).toBe(false)
  })
  it('적재가 한글 없는 판정을 거른다', () => {
    const row = { persona: 'tutor', verdict: 'revise', checked: [], findings: ['?? ??? ??'], reviewer_model: 'codex', reviewer_session: 's-tutor', reviewed_digest: 'a'.repeat(64) }
    expect(rejectBankReviewRow(row, { model: 'claude', session: 's-maker' })).toBe('review_text_not_korean')
    expect(rejectBankReviewRow({ ...row, findings: ['해설이 지문과 다르다'] }, { model: 'claude', session: 's-maker' })).toBeNull()
  })
  it('함께 싣지 않을 글의 묶음에서는 하나만 실린다', () => {
    const cands = ['a', 'b', 'c', 'd'].map((x) => ({ item_id: 'i-' + x, type: 'topic', article_id: 'art-' + x, digest: 'd' }))
    const spec = { unitTypes: ['topic'], lessonsPerUnit: 1, itemsPerLesson: 3, seed: 's' }
    const free = composeBankProduct(spec, cands)
    expect(free.articleIds).toHaveLength(3)
    const apart = composeBankProduct({ ...spec, apartArticles: [['art-a', 'art-b', 'art-c']] }, cands)
    expect(apart.articleIds.filter((a) => ['art-a', 'art-b', 'art-c'].includes(a))).toHaveLength(1)
    expect(apart.shortfall).toEqual([{ unit: 1, item_type: 'topic', need: 3, have: 2 }])
  })
})

describe('stableOrder · passageBand', () => {
  it('씨앗이 같으면 같은 차례', () => {
    expect(stableOrder(['a', 'b', 'c'], (x) => x, 's')).toEqual(stableOrder(['c', 'a', 'b'], (x) => x, 's'))
  })
  it('기준 범위로 아래 · 범위 안 · 위', () => {
    expect(passageBand('g1', [2.0, 2.1, 2.2]).band).toBe('below')
    expect(passageBand('kice3', [3.0, 3.1, 3.3]).band).toBe('in')
    expect(passageBand('kice3', [3.6, 3.7]).band).toBe('above')
    expect(passageBand('g1', []).median).toBeNull()
  })
})

describe('K1 선지만 풀이 — 진단만', () => {
  const rec = (pass: string, answer: number, over: Partial<OptionsOnlyRecord> = {}): OptionsOnlyRecord => ({ pass, answer, reviewer_model: 'claude', reviewer_session: `s-oo-${pass}`, digest: D, ...over })
  it('면제 유형 · 선지 없음은 null, 선지형은 지문을 싣지 않는다', () => {
    expect(optionsOnlyPayload('insert', { choices: ['a', 'b'] }, 'options')).toBeNull()
    expect(optionsOnlyPayload('vocab_choice', { choices: ['a', 'b'] }, 'options')).toBeNull()
    const p = optionsOnlyPayload('topic', { passage: 'One. Two is last.', stem_ko: '주제', choices: ['a', 'b', 'c', 'd', 'e'], underline: null }, 'options')!
    expect(p).toEqual({ stem_ko: '주제', choices: ['a', 'b', 'c', 'd', 'e'] })
    expect(optionsOnlyPayload('topic', { passage: 'One. Two is "last."', choices: ['a', 'b'] }, 'last_sentence')!.last_sentence).toBe('Two is "last."')
  })
  it('맞힌 차례는 solvedBy 진단 · solved 는 늘 false · 못 고름(0) · 낡은 판 · 만든 세션은 세지 않는다', () => {
    const j = (rs: OptionsOnlyRecord[]) => judgeOptionsOnly(rs, { answer: 3, currentDigest: D, makerSession: 's-make' })
    expect(j([rec('options', 1), rec('last_sentence', 3)])).toMatchObject({ solved: false, solvedBy: ['last_sentence'], complete: true })
    expect(j([rec('options', 0), rec('last_sentence', 2)])).toMatchObject({ solved: false, complete: true })
    expect(j([rec('options', 3, { digest: D2 })])).toMatchObject({ solved: false, complete: false })
    expect(j([rec('options', 3, { reviewer_session: 's-make' })]).solvedBy).toEqual([])
  })
  it('선지만 풀이는 상태를 바꾸지 않는다(풀려도 · 기록이 덜 차도 admitted)', () => {
    expect(judgeBankItem(base({ optionsOnly: { solved: true, complete: true, required: false } }))).toMatchObject({ state: 'admitted', reasons: [] })
    expect(judgeBankItem(base({ optionsOnly: { solved: false, complete: false, required: true } })).state).toBe('admitted')
    expect(judgeBankItem(base({ optionsOnly: { solved: false, complete: true, required: true } })).state).toBe('admitted')
    expect(judgeBankItem(base({ optionsOnly: null })).state).toBe('admitted')
  })
})
