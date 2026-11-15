// apps/web/src/lib/csat/map/v5/vocab-check.ts
//
// 「짧은 확인」 첫 도구 — 어휘 확인(S10 1단계 · 설계서 §0-보2 · 정본 §2-7). 순수 함수(시각 주입 · DB 없음).
//   · 채점 → 빈도대별 사실 + 「지문 낱말 중 아는 비율」 의 **범위**(한 숫자로 말하지 않는다) → 방법 제안 → 2주 뒤 다시 권함 · 앞 결과와 나란히.
//   · 계산과 기준값은 트랙 A 의 것을 그대로 쓴다(`check-tools/compute` — 재료 판본에 묶인 기준값 · 찍기 보정 · 구간).
//   · **결과는 1층 칸 상태 · 채울 칸 · 전망의 재료가 아니다.** 지도 계산 쪽(cells · gap · compose · load)은 이 모듈을 부르지 않는다.
//   · 말하는 방식: 기준에 견준 사실과 폭. 학습자를 평가하는 말을 만들지 않는다.
//   · 칸별로 다르게 말하지 않는다 — 기준은 「평가원 독해 지문 전체」 하나다(트랙 A RESULT_FORMAT §2).

import { estimateKnownShare, VOCAB_REFERENCE, VOCAB_STRATA, type VocabEstimate, type VocabStratumId } from '../../check-tools/compute'
import { BASELINE } from './plan'
import { recheckDue, recheckOn } from './short-check'

/** 「모르겠어요」 — 찍지 않고 고르는 보기. 틀린 것과 따로 센다(찍기 보정) */
export const DONT_KNOW = 0
export interface VocabKey { id: string; stratum: VocabStratumId; answer: number }
export interface VocabResponse { ref: string; choice: number; correct: boolean }
export interface VocabStratumCount { stratum: VocabStratumId; asked: number; correct: number; dontKnow: number }
export interface VocabResult { kind: 'vocab'; perStratum: VocabStratumCount[]; estimate: VocabEstimate }

/** 채점 — 서버가 한다(정답은 화면으로 가지 않는다). 답하지 않은 문항은 「모르겠어요」 로 센다 */
export function scoreVocab(keys: readonly VocabKey[], answers: Readonly<Record<string, number>>, optionsPerItem = 4): { responses: VocabResponse[]; result: VocabResult } {
  const responses = keys.map((k): VocabResponse => {
    const c = answers[k.id]
    const choice = Number.isInteger(c) && c >= 1 && c <= optionsPerItem ? c : DONT_KNOW
    return { ref: k.id, choice, correct: choice === k.answer }
  })
  const by = new Map(responses.map((r) => [r.ref, r]))
  const perStratum = VOCAB_STRATA.map((s): VocabStratumCount => {
    const mine = keys.filter((k) => k.stratum === s.id).map((k) => by.get(k.id)!)
    return { stratum: s.id, asked: mine.length, correct: mine.filter((r) => r.correct).length, dontKnow: mine.filter((r) => r.choice === DONT_KNOW).length }
  })
  return { responses, result: { kind: 'vocab', perStratum, estimate: estimateKnownShare(perStratum, optionsPerItem) } }
}

export const STRATUM_LABEL: Record<VocabStratumId, string> = { c1k: '1천 대역(기능어를 뺀 낱말)', b2k: '2천 대역', b3k: '3천 대역', b4k: '4천 대역', b5k: '5천 대역', b6_10k: '6천~1만 대역' }
const weightOf = (id: VocabStratumId) => VOCAB_STRATA.find((s) => s.id === id)!.weight
const pct = (x: number) => Math.round(x * 100)
/** 비중을 말하는 문장 — 1% 미만이면 「1%가 안 돼요」 */
const shareText = (w: number) => (w < 0.01 ? '1%가 안 돼요' : `약 ${pct(w)}%예요`)

export interface VocabSays {
  /** 빈도대별 사실 — 이 도구의 주된 결과 */
  strata: { stratum: VocabStratumId; label: string; asked: number; correct: number; dontKnow: number; text: string }[]
  /** 지문 낱말 중 아는 비율 — 범위로만(문항이 없는 대역이 있으면 말하지 않는다) */
  range: string | null
  /** 참고선 설명 — 연구에서 쓰이는 값이라는 것 · 이 시험에서 확인된 값이 아니라는 것 · 이 문항 수로는 가르지 못한다는 것 */
  reference: string
}
export function vocabSays(r: VocabResult): VocabSays {
  const strata = r.perStratum.filter((s) => s.asked > 0).map((s) => ({
    ...s, label: STRATUM_LABEL[s.stratum],
    text: `${STRATUM_LABEL[s.stratum]} 낱말 ${s.asked}개 중 ${s.correct}개의 뜻을 골랐어요${s.dontKnow ? `(「모르겠어요」 ${s.dontKnow}개)` : ''} — 이 대역은 평가원 독해 지문 낱말의 ${shareText(weightOf(s.stratum))}`,
  }))
  const e = r.estimate
  return {
    strata,
    range: e.status === 'ok' ? `평가원 독해 지문의 낱말 가운데 뜻을 아는 것은 약 ${pct(e.low)}~${pct(e.high)}% 사이로 봐요. ${e.asked}개로 본 것이라 폭이 넓고, 한 숫자로는 말할 수 없어요.` : null,
    reference: `연구에서는 글의 낱말 가운데 ${pct(VOCAB_REFERENCE.minimal)}%(최소) · ${pct(VOCAB_REFERENCE.adequate)}%(넉넉)를 아는 것이 읽기의 참고선으로 쓰여요. 다른 나라 · 다른 시험에서 나온 값이고 이 시험에서 확인된 값이 아니에요. 이 문항 수로는 그 선을 넘었는지 가를 수 없어요.`,
  }
}

/** 앞 결과와 나란히 — 변화를 평가하지 않고 두 번의 사실을 나란히 놓는다. 재료 판본이 다르면 견주지 않는다 */
export interface VocabCompare { comparable: boolean; note: string; rows: { stratum: VocabStratumId; label: string; before: string; after: string }[]; rangeBefore: string | null; rangeAfter: string | null }
export function vocabCompare(prior: { result: VocabResult; setId: string; materialRev: string }, now: { result: VocabResult; setId: string; materialRev: string }): VocabCompare {
  if (prior.materialRev !== now.materialRev) return { comparable: false, note: '기준이 되는 재료의 판이 달라 앞 결과와 나란히 놓지 않아요.', rows: [], rangeBefore: null, rangeAfter: null }
  const cell = (s: VocabStratumCount | undefined) => (s && s.asked > 0 ? `${s.asked}개 중 ${s.correct}개` : '—')
  const range = (e: VocabEstimate) => (e.status === 'ok' ? `약 ${pct(e.low)}~${pct(e.high)}%` : null)
  return {
    comparable: true,
    note: prior.setId === now.setId
      ? '같은 낱말 묶음으로 다시 한 것이라, 낱말을 기억해서 맞힌 것이 섞였을 수 있어요. 두 범위가 겹치면 달라졌다고 말하기 어려워요.'
      : '다른 낱말 묶음으로 다시 한 것이에요. 두 범위가 겹치면 달라졌다고 말하기 어려워요.',
    rows: VOCAB_STRATA.map((s) => ({ stratum: s.id, label: STRATUM_LABEL[s.id], before: cell(prior.result.perStratum.find((x) => x.stratum === s.id)), after: cell(now.result.perStratum.find((x) => x.stratum === s.id)) })),
    rangeBefore: range(prior.result.estimate), rangeAfter: range(now.result.estimate),
  }
}

// ── 방법 제안(METHOD_MAP 의 어휘 방법 — 「기초를 매일 조금씩」 쪽) ──
/** 근거 수준 — 화면에서는 출처 미대조 · 관행 · 가정을 가르지 않고 「아직 검증되지 않은 방법」 으로 묶어 말한다(S10 §1-2). verified 는 검수 세션이 원문을 대조한 뒤에만 쓴다 */
export type EvidenceLevel = 'verified' | 'unchecked_source' | 'practice' | 'assumption'
export const evidenceText = (e: EvidenceLevel): string => (e === 'verified' ? '연구 근거가 있는 방법' : '아직 검증되지 않은 방법')
export interface BasicsMethod { id: string; label: string; how: string; perDay: string; evidence: EvidenceLevel }
export const VOCAB_METHODS: readonly BasicsMethod[] = [
  { id: 'vocab_spaced', label: '낱말 간격 복습', how: '놓친 대역의 낱말을 고르고 → 뜻을 가리고 떠올려 보고 → 하루 · 사흘 · 한 주 뒤에 다시 떠올려요', perDay: `하루 ${BASELINE.dailyBasicsMinutes}분`, evidence: 'unchecked_source' },
]
export const vocabMethodOf = (id: string | null | undefined): BasicsMethod | null => VOCAB_METHODS.find((m) => m.id === id) ?? null

// ── 화면 한 벌(짧은 확인 쪽 — 지도 화면 한 벌과 따로 만든다) ──
export interface ShortCheckRow {
  id: number
  tool: string
  materialRev: string
  setId: string
  cell: string | null
  takenAt: string
  enteredAt: string
  skipped: boolean
  result: VocabResult | null
  methodChosen: string | null
}
export interface VocabCheckView { id: number; takenAt: string; setId: string; says: VocabSays; method: BasicsMethod | null }
export interface ShortChecksView {
  /** 저장 표를 읽었는가 — false 면 도구를 열지 않는다(「준비 중」) */
  available: boolean
  vocab: {
    latest: VocabCheckView | null
    prior: VocabCheckView | null
    compare: VocabCompare | null
    methods: readonly BasicsMethod[]
    /** 다시 권하는 날(방법을 한 주기 한 뒤) · 그날이 됐는가 */
    recheckOn: string | null
    recheckDue: boolean
    /** 다시 할 때 다른 낱말 묶음이 있는가 */
    freshSetLeft: boolean
    /** 계획의 「기초를 매일 조금씩」 줄에 반영된 방법(가장 최근에 고른 것) */
    basicsMethod: BasicsMethod | null
    skipped: number
  }
}
const isVocabResult = (v: unknown): v is VocabResult => !!v && typeof v === 'object' && (v as { kind?: unknown }).kind === 'vocab' && Array.isArray((v as { perStratum?: unknown }).perStratum)

export function shortChecksView(rows: readonly ShortCheckRow[] | null, asOf: string, vocabSetIds: readonly string[]): ShortChecksView {
  const empty = { latest: null, prior: null, compare: null, methods: VOCAB_METHODS, recheckOn: null, recheckDue: false, freshSetLeft: vocabSetIds.length > 0, basicsMethod: null, skipped: 0 }
  if (rows === null) return { available: false, vocab: empty }
  const mine = rows.filter((r) => r.tool === 'vocab_check' && Date.parse(r.takenAt) <= Date.parse(asOf)).sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt) || a.id - b.id)
  const done = mine.filter((r) => !r.skipped && isVocabResult(r.result))
  const view = (r: ShortCheckRow): VocabCheckView => ({ id: r.id, takenAt: r.takenAt, setId: r.setId, says: vocabSays(r.result!), method: vocabMethodOf(r.methodChosen) })
  const last = done.at(-1) ?? null, before = done.at(-2) ?? null
  const used = new Set(done.map((r) => r.setId))
  return {
    available: true,
    vocab: {
      latest: last ? view(last) : null, prior: before ? view(before) : null,
      compare: last && before ? vocabCompare({ result: before.result!, setId: before.setId, materialRev: before.materialRev }, { result: last.result!, setId: last.setId, materialRev: last.materialRev }) : null,
      methods: VOCAB_METHODS,
      recheckOn: last ? recheckOn(last.takenAt) : null, recheckDue: last ? recheckDue(last.takenAt, asOf) : false,
      freshSetLeft: vocabSetIds.some((s) => !used.has(s)),
      basicsMethod: [...done].reverse().map((r) => vocabMethodOf(r.methodChosen)).find((m) => m !== null) ?? null,
      skipped: mine.filter((r) => r.skipped).length,
    },
  }
}

/** 다음에 낼 묶음 — 아직 하지 않은 묶음이 먼저. 다 했으면 가장 오래전에 한 묶음을 다시 낸다(같은 묶음이라는 것을 결과에 적는다) */
export function pickVocabSet(setIds: readonly string[], doneInOrder: readonly string[]): { setId: string; repeat: boolean } | null {
  if (setIds.length === 0) return null
  const fresh = setIds.find((s) => !doneInOrder.includes(s))
  if (fresh) return { setId: fresh, repeat: false }
  const oldest = [...setIds].sort((a, b) => doneInOrder.lastIndexOf(a) - doneInOrder.lastIndexOf(b))[0]
  return { setId: oldest, repeat: true }
}
