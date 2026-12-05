// apps/web/src/lib/library/age-band-gate.ts
// 「연령대 없으면 발행 불가」 설정 — 한 곳(지시함 ③-7).
// 기본은 꺼짐. 켜면 age_band 가 비어 있거나(NULL = 미판정) 알 수 없는 값인 도서·글의 새 발행을 막는다.
// 판정 기준: docs/curriculum/AGE_BAND_CRITERIA.md · 일괄 판정: scripts/curriculum/age-band-drain.mjs

/** 발행 게이트 스위치. 미판정 행이 대부분인 지금은 꺼 둔다 — 판정 드레인 후 켠다. */
export const REQUIRE_AGE_BAND_TO_PUBLISH = false

export const AGE_BANDS = ['kids', 'teen', 'all', 'adult'] as const
export type AgeBand = (typeof AGE_BANDS)[number]

export function isAgeBand(value: unknown): value is AgeBand {
  return typeof value === 'string' && (AGE_BANDS as readonly string[]).includes(value)
}

export interface AgeBandGateBlock {
  error: 'AgeBandGate'
  message: string
}

/**
 * 발행 전에 부른다. 막아야 하면 응답용 객체, 통과면 null.
 * `required` 는 테스트용 주입 — 기본은 REQUIRE_AGE_BAND_TO_PUBLISH.
 */
export function ageBandPublishBlock(
  ageBand: unknown,
  required: boolean = REQUIRE_AGE_BAND_TO_PUBLISH,
): AgeBandGateBlock | null {
  if (!required) return null
  if (isAgeBand(ageBand)) return null
  return {
    error: 'AgeBandGate',
    message: '연령대(age_band)가 판정되지 않아 발행할 수 없습니다 — kids·teen·all·adult 중 하나를 먼저 정하세요.',
  }
}
