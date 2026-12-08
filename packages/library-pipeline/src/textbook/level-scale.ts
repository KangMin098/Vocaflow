// packages/library-pipeline/src/textbook/level-scale.ts
//
// **수준 눈금 정본 — `vocaflow_levels` 의 V1~V8 과 한국 학습자 실제 대상 표기.**
//
// ── 왜 이 파일이 생겼나 (2026-12-05 · brand-portfolio WORKORDER v2 0단계) ──────
// 계단 라벨이 `SERIES_SPINE[].schoolBand`(= `korean_school` 사본: V3 「중학 1-2학년」 · V5 「고1」)
// 였는데, `docs/V_LEVEL_KR_BASELINES.md` 표 #7·#8 이 그 값을 한국 학습자 실제 수준과 **어긋남**으로
// 적어 두었다. 새 브랜드는 실제 수준(`kr_reality_line`)과 선행 수준(`kr_advanced_line`)으로 대상을 말한다.
//
// ⚠️ 값은 손으로 짓지 않았다 — `level-scale.snapshot.json` 이 DB 에서 읽은 스냅샷이고,
//   `node scripts/textbook/level-scale-check.mjs` 가 DB 와 대조한다(다르면 exit 1).
//   기존 세 시리즈(이미 낸 19권)의 `schoolBand` 는 이 파일과 무관하다 — 바꾸면 전부 「개정」이 된다.

import snapshot from './level-scale.snapshot.json'

export interface LevelAudience {
  /** 한국 학습자 실제 수준 — `vocaflow_levels.kr_reality_line`. */
  reality: string
  /** 선행 학습자 수준 — `vocaflow_levels.kr_advanced_line`. */
  advanced: string
}

export interface LevelScaleRow extends LevelAudience {
  /** `vocaflow_levels.level` */
  level: number
  /** 옛 학령 라벨 — 기존 권의 조판 기록에만 남는다. 새 권에는 쓰지 않는다. */
  koreanSchool: string
}

/** 교재 눈금 V1~V8. 스냅샷 날짜는 `LEVEL_SCALE_MEASURED_ON`. */
export const LEVEL_SCALE: readonly LevelScaleRow[] = snapshot.rows

export const LEVEL_SCALE_MEASURED_ON: string = snapshot.measuredOn

export const LEVEL_SCALE_MIN = 0
export const LEVEL_SCALE_MAX = 8

export function levelRow(v: number): LevelScaleRow {
  const row = LEVEL_SCALE.find((r) => r.level === v)
  if (!row) throw new Error(`교재 눈금에 V${v} 가 없다 — 정본은 vocaflow_levels V${LEVEL_SCALE_MIN}~V${LEVEL_SCALE_MAX}`)
  return row
}

export function audienceOf(v: number): LevelAudience {
  const { reality, advanced } = levelRow(v)
  return { reality, advanced }
}

/** 학습자·표지에 내는 대상 표기 — 「초4~5 · 선행 초1~2」. */
export function audienceLabel(a: LevelAudience): string {
  return `${a.reality} · 선행 ${a.advanced}`
}

/** 카탈로그 통일 표기 — 「V3 · 초4~5 · 선행 초1~2」. 여러 V 면 처음~끝. */
export function levelAudienceLabel(vLevels: readonly number[]): string {
  if (vLevels.length === 0) return ''
  const lo = Math.min(...vLevels)
  const hi = Math.max(...vLevels)
  if (lo === hi) return `V${lo} · ${audienceLabel(audienceOf(lo))}`
  const a = audienceOf(lo)
  const b = audienceOf(hi)
  return `V${lo}–V${hi} · ${a.reality}–${b.reality} · 선행 ${a.advanced}–${b.advanced}`
}
