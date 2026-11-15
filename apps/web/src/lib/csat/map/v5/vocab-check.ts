// apps/web/src/lib/csat/map/v5/vocab-check.ts
//
// 「짧은 확인」 — 어휘 확인(설계서 §0-보2 · 정본 §2-7). 순수 함수(시각 주입 · DB 없음).
//   · 결과 = 빈도대별 사실 + 「지문 낱말 중 아는 비율」 의 **범위**(한 숫자로 말하지 않는다) → 방법 제안 → 2주 뒤 다시 권함 · 앞 결과와 나란히.
//   · 채점 · 계산 · 기준값은 트랙 A 의 서버 함수가 낸다(`check-tools/server` gradeCheck → 문항별 정오 + VocabEstimate). 여기서는 그것을 말로 옮긴다.
//   · **결과는 1층 칸 상태 · 채울 칸 · 전망의 재료가 아니다.** 지도 계산 쪽(cells · gap · compose · load)은 이 모듈을 부르지 않는다.
//   · 말하는 방식: 기준에 견준 사실과 폭. 학습자를 평가하는 말을 만들지 않는다.
//   · 칸별로 다르게 말하지 않는다. 견주는 대상은 **학습자가 고른 기준의 독해 지문**이다(S14 · 트랙 A RESULT_FORMAT §7 — 낱말 묶음은 같고 층 가중치만 기준별).
//     기준이 다른 결과끼리는 나란히 놓지 않는다(기준 사이의 환산 없음).

import { estimateKnownShare, VOCAB_REFERENCE, VOCAB_STRATA, type CheckBasis, type VocabEstimate, type VocabStratumId } from '../../check-tools/compute'
import type { Basis } from './definition'
import { BASELINE } from './plan'

/** 지도의 기준 → 트랙 A 의 기준 키. 고3 · 수능 기준은 평가원 지문에 견준다 */
export const CHECK_BASIS: Record<Basis, CheckBasis> = { g1: 'hakpyeong_g1', g2: 'hakpyeong_g2', kice3: 'kice' }
/** 「~ 독해 지문」 앞에 붙는 이름 */
export const CHECK_BASIS_NAME: Record<Basis, string> = { g1: '고1 학력평가', g2: '고2 학력평가', kice3: '평가원' }
/** 저장된 결과의 기준 — 적혀 있지 않은 앞선 결과는 평가원 지문에 견준 것이다 */
export const basisOfResult = (r: { basis?: Basis }): Basis => r.basis ?? 'kice3'

/** 「모르겠어요」 — 찍지 않고 고르는 보기. 틀린 것과 따로 센다(찍기 보정) */
export const DONT_KNOW = 0
/** 저장하는 문항별 줄 — A 의 채점 결과 그대로(ref · 고른 것 · 정오) */
export interface CheckLine { ref: string; choice: number; correct: boolean }
export interface VocabStratumCount { stratum: VocabStratumId; asked: number; correct: number; dontKnow: number }
export interface VocabResult { kind: 'vocab'; basis?: Basis; perStratum: VocabStratumCount[]; estimate: VocabEstimate }

/**
 * A 의 채점 결과(추정) → 저장할 결과. 층(빈도대)별 낸 수 · 맞힌 수 · 「모르겠어요」 수는 **A 가 센 값**(`fact.perStratum`)을 그대로 쓴다 —
 * 문항 번호의 모양에서 빈도대를 읽지 않는다(S14 · RESULT_FORMAT §7-4). 추정과 층 비중은 고른 기준의 가중치로 다시 낸다(같은 응답 · A 의 계산 함수).
 */
export function vocabResultOf(fact: VocabEstimate, basis: Basis = 'kice3'): VocabResult {
  const perStratum = VOCAB_STRATA.map((s): VocabStratumCount => {
    const mine = fact.perStratum.find((x) => x.stratum === s.id)
    return { stratum: s.id, asked: mine?.asked ?? 0, correct: mine?.correct ?? 0, dontKnow: mine?.dontKnow ?? 0 }
  })
  const estimate = CHECK_BASIS[basis] === fact.basis ? fact : estimateKnownShare(perStratum.filter((s) => s.asked > 0), 4, CHECK_BASIS[basis])
  return { kind: 'vocab', basis, perStratum, estimate }
}

export const STRATUM_LABEL: Record<VocabStratumId, string> = { c1k: '1천 대역(기능어를 뺀 낱말)', b2k: '2천 대역', b3k: '3천 대역', b4k: '4천 대역', b5k: '5천 대역', b6_10k: '6천~1만 대역' }
/** 그 층의 지문 비중 — 결과에 실린 값(고른 기준의 것). 앞선 결과에 없으면 평가원 값 */
const weightOf = (r: VocabResult, id: VocabStratumId) => r.estimate.perStratum.find((s) => s.stratum === id)?.weight ?? VOCAB_STRATA.find((s) => s.id === id)!.weight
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
  const name = CHECK_BASIS_NAME[basisOfResult(r)]
  const strata = r.perStratum.filter((s) => s.asked > 0).map((s) => ({
    ...s, label: STRATUM_LABEL[s.stratum],
    text: `${STRATUM_LABEL[s.stratum]} 낱말 ${s.asked}개 중 ${s.correct}개의 뜻을 골랐어요${s.dontKnow ? `(「모르겠어요」 ${s.dontKnow}개)` : ''} — 이 대역은 ${name} 독해 지문 낱말의 ${shareText(weightOf(r, s.stratum))}`,
  }))
  const e = r.estimate
  return {
    strata,
    // 주어는 「이번 확인」 이다 — 사람의 어휘 수준을 말하지 않는다
    range: e.status === 'ok' ? `이번에 고른 낱말 ${e.asked}개로 어림하면, ${name} 독해 지문의 낱말 가운데 약 ${pct(e.low)}~${pct(e.high)}%에 해당해요. 낱말 수가 적어 폭이 넓고, 한 숫자로는 말할 수 없어요.` : null,
    reference: `연구에서는 글의 낱말 가운데 ${pct(VOCAB_REFERENCE.minimal)}%(최소) · ${pct(VOCAB_REFERENCE.adequate)}%(넉넉)를 아는 것이 읽기의 참고선으로 쓰여요. 다른 나라 · 다른 시험에서 나온 값이고 이 시험에서 확인된 값이 아니에요. 이 문항 수로는 그 선을 넘었는지 가를 수 없어요.`,
  }
}

/** 앞 결과와 나란히 — 변화를 평가하지 않고 두 번의 사실을 나란히 놓는다. 재료 판본이 다르면 견주지 않는다 */
export interface CheckCompare { comparable: boolean; note: string; rows: { key: string; label: string; before: string; after: string }[] }
export function vocabCompare(prior: { result: VocabResult; setId: string; materialRev: string }, now: { result: VocabResult; setId: string; materialRev: string }): CheckCompare {
  if (prior.materialRev !== now.materialRev) return { comparable: false, note: '확인에 쓰는 문항 묶음이 바뀌어 앞 결과와 나란히 놓지 않아요.', rows: [] }
  if (basisOfResult(prior.result) !== basisOfResult(now.result)) return { comparable: false, note: `앞 결과는 ${CHECK_BASIS_NAME[basisOfResult(prior.result)]} 지문에, 이번 결과는 ${CHECK_BASIS_NAME[basisOfResult(now.result)]} 지문에 견준 것이라 나란히 놓지 않아요.`, rows: [] }
  const cell = (s: VocabStratumCount | undefined) => (s && s.asked > 0 ? `${s.asked}개 중 ${s.correct}개` : '—')
  const range = (e: VocabEstimate) => (e.status === 'ok' ? `약 ${pct(e.low)}~${pct(e.high)}%` : '—')
  return {
    comparable: true,
    note: prior.setId === now.setId
      ? '같은 낱말 묶음으로 다시 한 것이라, 낱말을 기억해서 맞힌 것이 섞였을 수 있어요. 두 범위가 겹치면 달라졌다고 말하기 어려워요.'
      : '다른 낱말 묶음으로 다시 한 것이에요. 두 범위가 겹치면 달라졌다고 말하기 어려워요.',
    rows: [
      ...VOCAB_STRATA.map((s) => ({ key: s.id, label: STRATUM_LABEL[s.id], before: cell(prior.result.perStratum.find((x) => x.stratum === s.id)), after: cell(now.result.perStratum.find((x) => x.stratum === s.id)) })),
      { key: 'range', label: '지문 낱말 중 아는 것(범위)', before: range(prior.result.estimate), after: range(now.result.estimate) },
    ],
  }
}

// ── 방법 제안(METHOD_MAP — 「기초를 매일 조금씩」 쪽) ──
/**
 * 근거 표기는 둘뿐이다(S11 §0-5): verified = 검수 세션이 원문을 대조한 것(`R2_METHOD_EVIDENCE.md` 표에 있는 방법만) · unverified = 그 밖 전부(출처 미대조 · 관행 · 가정).
 * 「확인된」 은 그 연습이 **겨냥하는 것**에 대한 근거다 — 시험 성적이 오른다는 근거가 아니라는 한 줄을 반드시 붙인다.
 */
export type EvidenceLevel = 'verified' | 'unverified'
export const evidenceText = (e: EvidenceLevel): string => (e === 'verified' ? '연구에서 효과가 확인된 방법' : '아직 검증되지 않은 방법')
export interface BasicsMethod {
  id: string
  label: string
  how: string
  perDay: string
  evidence: EvidenceLevel
  /** verified 일 때: 그 연구가 본 것(이 연습이 겨냥하는 것) */
  targets?: string
}
/** 「확인된 방법」 에 붙이는 한계 한 줄 — 지시(S11 §0-5)의 문장 그대로 */
export const evidenceLimit = (m: Pick<BasicsMethod, 'evidence' | 'targets'>): string | null =>
  m.evidence === 'verified' ? `이 연습이 겨냥하는 것(${m.targets ?? '연습한 내용'})에 대한 근거이고, 등급 · 점수가 오른다는 근거는 아니에요` : null
export const UNVERIFIED_NOTE = '「아직 검증되지 않은 방법」 = 이 시험에서 효과가 확인되지 않았어요. 2주 해 보고 같은 확인을 다시 해서 달라지는지 봐요.'
export const VOCAB_METHODS: readonly BasicsMethod[] = [
  // 간격을 둔 복습 · 뜻을 가리고 떠올리기(인출 연습) — R2 대조: 외국어 낱말 학습 · 기억에 대한 메타분석
  { id: 'vocab_spaced', label: '낱말 간격 복습', how: '놓친 대역의 낱말을 고르고 → 뜻을 가리고 떠올려 보고 → 하루 · 사흘 · 한 주 뒤에 다시 떠올려요', perDay: `하루 ${BASELINE.dailyBasicsMinutes}분`, evidence: 'verified', targets: '낱말 기억' },
]

/** 다음에 낼 묶음 — 아직 하지 않은 묶음이 먼저. 다 했으면 가장 오래전에 한 묶음을 다시 낸다(같은 묶음이라는 것을 결과에 적는다) */
export function pickCheckSet(setIds: readonly string[], doneInOrder: readonly string[]): { setId: string; repeat: boolean } | null {
  if (setIds.length === 0) return null
  const fresh = setIds.find((s) => !doneInOrder.includes(s))
  if (fresh) return { setId: fresh, repeat: false }
  const oldest = [...setIds].sort((a, b) => doneInOrder.lastIndexOf(a) - doneInOrder.lastIndexOf(b))[0]
  return { setId: oldest, repeat: true }
}
