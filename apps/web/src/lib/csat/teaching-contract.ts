// apps/web/src/lib/csat/teaching-contract.ts
//
// **유형별 교수 계약 — 출제 설계를 무엇으로 가르치는가.** (2026-10-11 · M2)
//
// `/csat/item/[slug]` 는 문제를 푸는 곳이 아니라 출제 설계와 읽기 원리를 배우는 곳이다. 그런데 지금까지 모든
// 유형을 같은 그릇(문장 역할 · 정답 근거 문장 · 오답 배제)에 담았다 — 어법은 「문장 역할」이 아니라 절 구조이고,
// 도표는 문장이 아니라 범주 · 값이고, 순서는 단락 사이의 선행 조건이다. 같은 그릇을 억지로 씌우면 지도는 그려져도
// 학습자가 배울 관계가 빠진다(F06 · F07 · F09).
//
// 이 파일이 **정본**이다. 생산(드레인 프롬프트) · 검수 · 화면 · 이해 확인 과제가 같은 모델을 읽는다.
//   · `units`      — 이 유형의 근거 단위. 문장만이 아니다(단락 · 밑줄 · 표 셀 · 도표 계열 · 빈칸).
//   · `relation`   — 학습자가 문항을 마치고 설명할 수 있어야 하는 중심 관계(한 문장).
//   · `answerDesign` — 정답이 발문을 충족하는 조건을 무엇으로 설명하는가.
//   · `lureDesign`   — 오답이 그럴듯한 이유와 배제 조건을 무엇으로 설명하는가.
//   · `choiceTruth`  — 「정답 선택」과 「선지 내용의 참·거짓」이 갈리는 유형(어법 · 어휘 · 불일치). 화면이 둘을 따로 표시한다.
//   · `visual`       — 원본 시각 자료(도표 · 표) 없이는 수치 판단을 확정하지 않는다(F11). 확인 못 하면 방법만 가르친다.
//   · `passageDesign` — 기존 `answer_locus.passage_design`(문장 역할 · 뼈대 · 변환)이 맞는 유형인가. 아니면 씌우지 않는다.
//   · `pitfalls`     — 이 유형에서 「무조건 규칙」으로 굳기 쉬운 요령 — 적용 조건과 반례 없이 가르치지 않는다.
//
// ⚠️ 여기에는 정답 번호 분포 · 위치 통계 같은 「찍기 규칙」을 넣지 않는다(CSAT_TYPE_BLUEPRINTS 의 생성 기준도 아니다).

import { getCriteria, type TypeCriteria } from './method/ledger'
import { TEACHING_MODELS, type TeachingModel } from './teaching-contract-core'

export * from './teaching-contract-core'

/**
 * 화면이 읽는 교수 모델 — 원장(기준 v2.2 · `method/ledger.ts`)이 있으면 문장 칸을 원장에서 채운다(M5 · SURFACE_MAP).
 *   relation ← 본질 · answerDesign ← 걸음 · lureDesign ← 오답 물음 · pitfalls ← 통념(myths)
 * label · units · choiceTruth · visual · passageDesign 은 원장에 없는 칸이라 이 파일 값을 그대로 쓴다.
 * 원장에 그 유형이 없으면 문장 칸은 빈 값이다 — 손으로 쓴 방법 문장은 두지 않는다.
 */
export function teachingModelOf(typeId: string | null | undefined): TeachingModel | null {
  const base = typeId ? (TEACHING_MODELS[typeId] ?? null) : null
  if (!base) return null
  const c = getCriteria(typeId)
  return withLedger({ ...base, relation: '', answerDesign: '', lureDesign: '', pitfalls: [] }, c)
}

const mythLine = (m: TypeCriteria['myths'][number]): string | null =>
  m.verdict === '반박' ? `「${m.myth}」 — 이 유형 문항에서는 맞지 않는다` : m.verdict === '조건부' ? `「${m.myth}」 — 지문 짜임에 따라 갈리니 이 문항에서 확인한다` : null

export function withLedger(base: TeachingModel, c: TypeCriteria | null): TeachingModel {
  if (!c) return base
  const steps = c.method.map((m) => m.step)
  const asks = c.lure_questions.map((q) => q.ask)
  const pitfalls = c.myths.flatMap((m) => mythLine(m) ?? [])
  return {
    ...base,
    relation: c.essence,
    answerDesign: steps.length ? steps.join(' → ') : base.answerDesign,
    lureDesign: asks.length ? asks.join(' · ') : base.lureDesign,
    pitfalls: pitfalls.length ? pitfalls : base.pitfalls,
  }
}

