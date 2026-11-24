// packages/library-pipeline/src/textbook/bank-gate.ts
//
// **교재 은행 뼈대(K1 · K2)의 판단 — 순수 함수만.** DB 를 읽고 쓰는 것은 scripts/textbook/bank-*.mjs 다.
// 설계: vocaflow-csat-redesign-20261114/F1_DESIGN_bank-skeleton.md §3 · _f/A_REDESIGN_supply.md §1~§2
//
// K1 — 한 문항이 은행에 들어가는 조건 일곱(F1 §3 K1):
//   ① 원글 원천 적격 ② 원글이 자체 작성 ③ 형식 관문(checkDrainItem) ④ 만든 쪽(모델 · 세션) 기록
//   ⑤ 세 역할 통과 · 지금 판 ⑥ 다른 모델(또는 2026-11-23 승인 Codex 독립 세션) · 가림 답 = 정답 ⑦ 세 역할이 서로 다른 세션
//   (그리고 만든 세션은 검수하지 않는다 — ⑦ 에 함께 묶는다.)
// K2 — 품목 엮기: admitted 문항에서 단원 × 꼭지 × 문항을 결정론으로 · 한 품목 안에 같은 글 두 번 없음.

import { createHash } from 'node:crypto'

export const BANK_PERSONAS = ['setter', 'analyst', 'tutor'] as const
export type BankPersona = (typeof BANK_PERSONAS)[number]
export const BANK_VERDICTS = ['pass', 'revise', 'fail'] as const
export type BankVerdict = (typeof BANK_VERDICTS)[number]
export const BANK_STATES = ['candidate', 'in_review', 'admitted', 'held', 'rejected', 'retired'] as const
export type BankState = (typeof BANK_STATES)[number]

/** 검수 기록 한 행(csat_item_reviews 의 은행 쪽 열 포함). */
export interface BankReviewRow {
  persona: string
  verdict: string
  checked?: readonly unknown[] | null
  findings?: readonly unknown[] | null
  reviewer_model?: string | null
  reviewer_session?: string | null
  blind_answer?: number | null
  reviewed_digest?: string | null
}

export interface BankJudgeInput {
  sourceEligible: boolean
  sourceOriginal: boolean
  formatPass: boolean
  maker: { model?: string | null; session?: string | null }
  /** 문항의 정답 번호(answer_key.answer). */
  answer: number | null
  /** 지금 문항의 검수 판(reviewDigest(payload, answer_key)). */
  currentDigest: string
  reviews: readonly BankReviewRow[]
  codexExecution?: CodexExecutionProof | null
  /** K1 선지만 풀이 관문. 없으면 보지 않는다(면제 유형). required 면 두 차례 기록이 다 있어야 admitted. */
  optionsOnly?: { solved: boolean; complete: boolean; required: boolean } | null
}

export interface BankJudgement {
  state: Extract<BankState, 'in_review' | 'admitted' | 'held' | 'rejected'>
  /** 조건 번호(1~7)별 통과 여부. */
  conditions: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, boolean>
  reasons: string[]
}

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase()

export interface CodexExecutionProof {
  digest: string
  sessions: Record<BankPersona, string>
  outputs: Record<BankPersona | 'blind', string>
}

export function codexExecutionMatches(proof: CodexExecutionProof | null | undefined, digest: string, reviews: readonly BankReviewRow[]): boolean {
  return !!proof && proof.digest === digest &&
    ['blind', ...BANK_PERSONAS].every(p => /^[0-9a-f]{64}$/.test(proof.outputs?.[p as keyof CodexExecutionProof['outputs']] ?? '')) &&
    BANK_PERSONAS.every(p => !!norm(proof.sessions?.[p]) && reviews.some(r => r.persona === p && norm(r.reviewer_model) === 'codex' && r.reviewed_digest === digest && r.reviewer_session === proof.sessions[p])) &&
    new Set(BANK_PERSONAS.map(p => norm(proof.sessions[p]))).size === 3
}

/** 2026-11-23 사용자 승인: Codex 제작·검수는 별도 프로세스/세션으로 한다. 다른 모델의 기존 계약은 유지한다. */
function independentSetterModel(model: unknown, makerModel: unknown, codexExecution = false): boolean {
  const reviewer = norm(model)
  const maker = norm(makerModel)
  return Boolean(reviewer && maker) && (reviewer !== maker || (maker === 'codex' && codexExecution))
}

/**
 * 검수 기록을 은행 상태로 옮긴다.
 *   - 지금 판의 판정이 셋 다 없으면 `in_review`(아직 덜 봤다 · 낡은 판정은 세지 않는다).
 *   - 지금 판에 `fail` 이 있거나 가림 답이 정답과 다르면 `rejected`.
 *   - 지금 판에 `revise` 가 있으면 `held`(고쳐 세 역할을 다시 받는다).
 *   - 일곱 조건이 모두 참이면 `admitted`. 그 밖(기록 결함 — 모델 · 세션 · 가림 답 없음 등)은 `held`.
 */
export function judgeBankItem(input: BankJudgeInput): BankJudgement {
  const reasons: string[] = []
  const makerModel = norm(input.maker.model)
  const makerSession = norm(input.maker.session)

  const current = input.reviews.filter(
    (r) => typeof r.reviewed_digest === 'string' && r.reviewed_digest === input.currentDigest,
  )
  const byPersona = new Map<string, BankReviewRow>()
  for (const r of current) if ((BANK_PERSONAS as readonly string[]).includes(r.persona)) byPersona.set(r.persona, r)
  const setter = byPersona.get('setter')

  const c1 = input.sourceEligible
  const c2 = input.sourceOriginal
  const c3 = input.formatPass
  const c4 = Boolean(makerModel && makerSession)
  const allThree = BANK_PERSONAS.every((p) => byPersona.has(p))
  const c5 =
    allThree &&
    BANK_PERSONAS.every((p) => {
      const r = byPersona.get(p)!
      return r.verdict === 'pass' && Array.isArray(r.checked) && r.checked.some((x) => String(x).trim())
    })
  const blindOk = setter != null && input.answer != null && Number(setter.blind_answer) === Number(input.answer)
  const executionVerified = codexExecutionMatches(input.codexExecution, input.currentDigest, current)
  const c6 = setter != null && independentSetterModel(setter.reviewer_model, makerModel, executionVerified) && blindOk
  const sessions = BANK_PERSONAS.map((p) => norm(byPersona.get(p)?.reviewer_session))
  const models = BANK_PERSONAS.map((p) => norm(byPersona.get(p)?.reviewer_model))
  const c7 =
    allThree &&
    sessions.every(Boolean) &&
    models.every(Boolean) &&
    new Set(sessions).size === 3 &&
    !sessions.includes(makerSession)

  if (!c1) reasons.push('source_not_eligible')
  if (!c2) reasons.push('source_not_original')
  if (!c3) reasons.push('format_gate_failed')
  if (!c4) reasons.push('maker_not_recorded')
  if (!allThree) reasons.push(`reviews_missing:${BANK_PERSONAS.filter((p) => !byPersona.has(p)).join(',')}`)
  else if (!c5) reasons.push('reviews_not_all_pass')
  if (setter && !blindOk) reasons.push('blind_answer_mismatch')
  if (setter && !independentSetterModel(setter.reviewer_model, makerModel, executionVerified)) reasons.push('setter_same_model_as_maker')
  if (allThree && !c7) reasons.push('reviewer_sessions_not_independent')
  const stale = input.reviews.length - current.length
  if (stale > 0) reasons.push(`stale_or_unknown_reviews:${stale}`)

  // 선지만 풀이는 진단만(2026-11-21 보정: 기출 38/40 · F 좋은 문항 8/8 이 풀림 — 가르지 못한다). 상태를 바꾸지 않는다.
  const conditions = { 1: c1, 2: c2, 3: c3, 4: c4, 5: c5, 6: c6, 7: c7 } as BankJudgement['conditions']
  const verdicts = [...byPersona.values()].map((r) => r.verdict)
  let state: BankJudgement['state']
  if (!c1 || !c2 || !c3) state = 'rejected'
  else if (verdicts.includes('fail') || (setter != null && setter.blind_answer != null && !blindOk)) state = 'rejected'
  else if (verdicts.includes('revise')) state = 'held'
  else if (!allThree) state = 'in_review'
  else if (Object.values(conditions).every(Boolean)) state = 'admitted'
  else state = 'held'
  return { state, conditions, reasons }
}

/**
 * 지적문 · 확인 기록이 **글자는 있는데 한글이 한 자도 없다** = 깨진 출력(시범에서 Codex 가 쓴 16파일 가운데 6파일이
 * 한글을 전부 `?` 로 저장했다 — 판정 값은 온전해 적재를 통과했고 고쳐 쓰는 쪽이 지적을 읽지 못했다).
 * 검수 명세가 한국어라 정상 출력에는 한글이 반드시 있다. 글자가 아예 없는 것은 다른 규칙(pass_without_checked)이 본다.
 */
export function reviewTextBroken(row: Pick<BankReviewRow, 'checked' | 'findings'>): boolean {
  const text = [...(row.checked ?? []), ...(row.findings ?? [])].map((x) => (typeof x === 'string' ? x : JSON.stringify(x ?? ''))).join(' ')
  if (!/[A-Za-z?�가-힣]/.test(text)) return false
  return !/[가-힣]/.test(text)
}

/** 적재 때 한 판정 행을 거른다(빈 값을 넣지 않는다). 거르면 사유, 받으면 null. */
export function rejectBankReviewRow(row: BankReviewRow, maker: { model?: string | null; session?: string | null }, codexExecution?: CodexExecutionProof | null): string | null {
  if (!(BANK_PERSONAS as readonly string[]).includes(row.persona)) return `persona_unknown:${row.persona || '빈 값'}`
  if (!(BANK_VERDICTS as readonly string[]).includes(row.verdict)) return `verdict_unknown:${row.verdict || '빈 값'}`
  if (!norm(row.reviewer_model)) return 'reviewer_model_missing'
  if (!norm(row.reviewer_session)) return 'reviewer_session_missing'
  if (norm(row.reviewer_session) === norm(maker.session)) return 'reviewer_is_maker_session'
  if (row.verdict === 'pass' && !(Array.isArray(row.checked) && row.checked.some((x) => String(x).trim())))
    return 'pass_without_checked'
  if (reviewTextBroken(row)) return 'review_text_not_korean'
  if (row.persona === 'setter') {
    const proven = codexExecution?.digest === row.reviewed_digest && codexExecution?.sessions?.setter === row.reviewer_session &&
      /^[0-9a-f]{64}$/.test(codexExecution?.outputs?.blind ?? '') && /^[0-9a-f]{64}$/.test(codexExecution?.outputs?.setter ?? '')
    if (!independentSetterModel(row.reviewer_model, maker.model, proven)) return 'setter_same_model_as_maker'
    const b = Number(row.blind_answer)
    if (!Number.isInteger(b) || b < 1 || b > 5) return 'setter_blind_answer_missing'
  }
  if (!(typeof row.reviewed_digest === 'string' && /^[0-9a-f]{64}$/.test(row.reviewed_digest))) return 'digest_missing'
  return null
}

/** 출제자 가림판 — 정답 · 해설 · 근거를 지운다. 지문 · 발문 · 선지만 남긴다. */
export function blindPayload(payload: Record<string, unknown> | null | undefined): Record<string, unknown> {
  const p = { ...(payload ?? {}) }
  for (const k of ['answer', 'answer_key', 'rationale_ko', 'explanation_ko', 'evidence_quotes']) delete p[k]
  return p
}

/** 같은 입력 → 같은 차례(해시 정렬). */
export function stableOrder<T>(xs: readonly T[], key: (x: T) => string, seed: string): T[] {
  const h = (s: string) => createHash('sha256').update(`${seed}:${s}`).digest('hex')
  return [...xs].map((x) => ({ x, k: h(key(x)) })).sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0)).map((e) => e.x)
}

export interface BankCandidate {
  item_id: string
  type: string
  article_id: string
  digest: string
  vl_avg?: number | null
  sent_avg?: number | null
}

export interface BankProductSpec {
  /** 단원마다의 유형(단원 하나 = 유형 하나). 길이 = 단원 수. */
  unitTypes: readonly string[]
  lessonsPerUnit: number
  itemsPerLesson: number
  seed: string
  /** 같은 자리의 다른 품목이 이미 쓴 글(자리 사이 겹침 금지). */
  excludeArticles?: ReadonlySet<string>
  /** 한 품목에 함께 싣지 않을 글의 묶음(닮은 소재 — 서로 단서가 된다). 묶음마다 하나만 실린다. */
  apartArticles?: readonly (readonly string[])[]
  /**
   * 먼저 실을 문항(S48 판 교체): 옛 판에서 그대로 남길 문항 — 단원마다 이 문항들을 결정론 차례보다 앞에 둔다.
   * 그래서 새 판은 남길 문항을 모두 싣고, 빈 자리만 다른 문항으로 채운다(옛 판과 다른 문항 수 = 바꾼 수).
   */
  preferItems?: ReadonlySet<string>
}

export interface ComposedProduct {
  units: { no: number; item_type: string; lessons: { no: number; items: BankCandidate[] }[] }[]
  articleIds: string[]
  shortfall: { unit: number; item_type: string; need: number; have: number }[]
}

/**
 * 품목 엮기. 단원마다 그 유형의 후보를 결정론 차례로 늘어놓고, 품목 전체에서 **같은 글을 두 번 쓰지 않게** 꼭지를 채운다.
 * 모자라면 억지로 채우지 않고 shortfall 에 적는다(그 품목은 열지 않는다).
 */
export function composeBankProduct(spec: BankProductSpec, candidates: readonly BankCandidate[]): ComposedProduct {
  const used = new Set<string>(spec.excludeArticles ?? [])
  const usedItems = new Set<string>()
  const units: ComposedProduct['units'] = []
  const shortfall: ComposedProduct['shortfall'] = []
  spec.unitTypes.forEach((type, ui) => {
    const need = spec.lessonsPerUnit * spec.itemsPerLesson
    const ordered = stableOrder(
      candidates.filter((c) => c.type === type),
      (c) => c.item_id,
      `${spec.seed}:u${ui + 1}`,
    )
    const prefer = spec.preferItems
    const pool = prefer?.size ? [...ordered.filter((c) => prefer.has(c.item_id)), ...ordered.filter((c) => !prefer.has(c.item_id))] : ordered
    const picked: BankCandidate[] = []
    for (const c of pool) {
      if (picked.length >= need) break
      if (used.has(c.article_id) || usedItems.has(c.item_id)) continue
      if ((spec.apartArticles ?? []).some((g) => g.includes(c.article_id) && g.some((a) => a !== c.article_id && used.has(a)))) continue
      picked.push(c)
      used.add(c.article_id)
      usedItems.add(c.item_id)
    }
    if (picked.length < need) shortfall.push({ unit: ui + 1, item_type: type, need, have: picked.length })
    const lessons = Array.from({ length: spec.lessonsPerUnit }, (_, li) => ({
      no: li + 1,
      items: picked.slice(li * spec.itemsPerLesson, (li + 1) * spec.itemsPerLesson),
    }))
    units.push({ no: ui + 1, item_type: type, lessons })
  })
  const articleIds = units.flatMap((u) => u.lessons.flatMap((l) => l.items.map((i) => i.article_id)))
  return { units, articleIds, shortfall }
}

/** 기준별 지문 수준 범위(낱말 수준 평균 — LEVEL · BANK §6-6). */
export const BANK_BASIS_RANGE: Record<'g1' | 'g2' | 'kice3', readonly [number, number]> = {
  g1: [2.38, 3.12],
  g2: [2.6, 3.5],
  kice3: [2.6, 3.5],
}

/** 품목의 지문 수준: 실린 글의 낱말 수준 평균의 가운데 값으로 아래 · 범위 안 · 위. */
export function passageBand(basis: keyof typeof BANK_BASIS_RANGE, values: readonly number[]): {
  band: 'below' | 'in' | 'above'
  median: number | null
} {
  const xs = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b)
  if (!xs.length) return { band: 'in', median: null }
  const m = xs.length % 2 ? xs[(xs.length - 1) / 2]! : (xs[xs.length / 2 - 1]! + xs[xs.length / 2]!) / 2
  const [lo, hi] = BANK_BASIS_RANGE[basis]
  return { band: m < lo ? 'below' : m > hi ? 'above' : 'in', median: Math.round(m * 1000) / 1000 }
}

/** 꼭지 예상 분(임시 규칙 — BANK §3: 문항당 4분). */
export const BANK_MINUTES_PER_ITEM = 4

// ── K1 선지만 풀이 관문(2026-11-21 · F 진단 「정답 = 지문 낱말 표면 대응 · 오답 = 절대어 · 화제 이탈 → 소거로 풀림」) ──
// 새 Claude 세션이 지문 없이 발문 + 선지만(1차) · 발문 + 선지 + 지문 마지막 문장(2차) 보고 푼다. 어느 쪽이든 맞히면 `rejected`(선지만으로 풀림).
// 선지가 없거나 선지가 지문에 묶인 유형은 면제한다.
export const OPTIONS_ONLY_EXEMPT_TYPES: ReadonlySet<string> = new Set(['insert', 'order', 'order_choice', 'irrelevant', 'long_reference', 'refer', 'vocab_choice', 'grammar_choice'])
export const OPTIONS_ONLY_PASSES = ['options', 'last_sentence'] as const
export type OptionsOnlyPass = (typeof OPTIONS_ONLY_PASSES)[number]

/** 지문의 마지막 문장(문장 끝 부호 기준 · 따옴표 · 괄호 포함). */
export function lastSentence(passage: unknown): string {
  const t = String(passage ?? '').replace(/\s+/g, ' ').trim()
  if (!t) return ''
  const parts = t.match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g) ?? [t]
  const s = parts.map((x) => x.trim()).filter(Boolean)
  return s[s.length - 1] ?? ''
}

/** 선지만 풀이판. 면제 유형 · 선지 없음이면 null. 지문 · 정답 · 해설은 싣지 않는다. */
export function optionsOnlyPayload(type: string, payload: Record<string, unknown> | null | undefined, pass: OptionsOnlyPass): Record<string, unknown> | null {
  if (OPTIONS_ONLY_EXEMPT_TYPES.has(type)) return null
  const p = payload ?? {}
  if (!Array.isArray(p.choices) || p.choices.length < 2) return null
  const out: Record<string, unknown> = { stem_ko: p.stem_ko ?? null, choices: p.choices }
  if (p.summary_sentence) out.summary_sentence = p.summary_sentence
  if (p.underline) out.underline = p.underline
  if (pass === 'last_sentence') out.last_sentence = lastSentence(p.passage)
  return out
}

export interface OptionsOnlyRecord {
  pass: string
  answer: number | null
  reviewer_model?: string | null
  reviewer_session?: string | null
  digest?: string | null
}

/**
 * 선지만 풀이 기록을 판정한다. 지금 판(digest)의 기록만 센다 · 만든 세션 · 모델 · 세션이 빈 기록은 세지 않는다.
 *   진단만(2026-11-21 보정: 기출 38/40 · F 좋은 문항 8/8 이 풀려 가르지 못함): solved 는 늘 false — 탈락시키지 않는다.
 *   solvedBy: 정답을 맞힌 차례(진단) · complete: 두 차례 기록이 다 있음 · answer 0 = 「못 고름」(맞힘 아님).
 */
export function judgeOptionsOnly(records: readonly OptionsOnlyRecord[], input: { answer: number | null; currentDigest: string; makerSession?: string | null }) {
  const valid = records.filter(
    (r) => r.digest === input.currentDigest && norm(r.reviewer_model) && norm(r.reviewer_session) && norm(r.reviewer_session) !== norm(input.makerSession) && (OPTIONS_ONLY_PASSES as readonly string[]).includes(r.pass),
  )
  const solvedBy = valid.filter((r) => input.answer != null && Number(r.answer) === Number(input.answer)).map((r) => r.pass)
  const complete = OPTIONS_ONLY_PASSES.every((p) => valid.some((r) => r.pass === p))
  return { solved: false, solvedBy, complete }
}
