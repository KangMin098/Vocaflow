// apps/web/src/lib/csat/method/ledger.ts
//
// 기준 원장(criteria) 참조 틀 — 유형 id 로 원장 한 항목을 읽는다(M5 표면 정리 · INBOX 2026-12-06 15:45 §4).
//   · M4b 관문 통과(INBOX 2026-12-06 16:05 §1) — 활성 원장 = 기준 v2.2 빌드본(`LEDGER_BUILD_PATH`).
//   · 빌드본은 `scripts/csat/method/m5/build-ledger.mjs` 가 docs 작업본에서 학습자 칸만 걷어 만든다(손으로 고치지 않는다).
//   · 원장에 없는 유형은 `getCriteria` 가 null → 화면은 기존 글자를 쓴다.
import builtLedger from './ledger/criteria.json'

import { criteriaFrom, parseLedger, sliceOfCriteria, type CriteriaLedger, type CriteriaSlice, type TypeCriteria } from './ledger-core'

export * from './ledger-core'

/** 관문 통과 원장 빌드본 자리(저장소 루트 기준). */
export const LEDGER_BUILD_PATH = 'apps/web/src/lib/csat/method/ledger/criteria.json'

/** 지금 활성 원장 — 기준 v2.2 빌드본. 꼴이 틀리면 null(화면은 기존 글자). */
export const ACTIVE_LEDGER: CriteriaLedger | null = parseLedger(builtLedger)

/** 유형 id 로 원장 항목을 읽는다(서버 · 원장 원본). `ledger` 를 넘기지 않으면 활성 원장. */
export function getCriteria(typeId: string | null | undefined, ledger: CriteriaLedger | null = ACTIVE_LEDGER): TypeCriteria | null {
  return criteriaFrom(typeId, ledger)
}

/** 판단 전 화면에 넘길 조각(서버에서 골라 props 로) */
export function criteriaSliceOf(typeId: string | null | undefined): CriteriaSlice | null {
  return sliceOfCriteria(getCriteria(typeId))
}
