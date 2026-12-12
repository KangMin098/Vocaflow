// apps/web/src/lib/learner/ladder-ribbon.ts
//
// 셸 둘째 줄 「12칸 사다리 띠」의 순수 모델(segment-design ⑤-5). 시계도 DB 도 읽지 않는다.
//
// 구간은 칸의 **겹치는 범위**다 — 상한이 아니라 흔히 서는 자리다. 학습자의 점은 구간 밖 칸에도
// 찍힌다(V0 초등도, V9 중등도 있다). 진단 전에는 점을 찍지 않고 「내 위치 찾기」로 보낸다.

import type { AudienceBand } from './audience'

/** V0 ~ V11 — 열두 칸 */
export const LADDER_CELLS = 12

/** 구간별 범위(양 끝 포함). 일반은 전 칸. */
export const BAND_RANGE: Record<AudienceBand, readonly [number, number]> = {
  preschool: [0, 2],
  elementary: [1, 6],
  middle: [2, 7],
  high: [3, 9],
  general: [0, LADDER_CELLS - 1],
}

export const BAND_NAME_KO: Record<AudienceBand, string> = {
  preschool: '미취학',
  elementary: '초등',
  middle: '중등',
  high: '고등',
  general: '일반',
}

/** 셸이 서버에서 받아 오는 구간·칸 — 직렬화 가능 */
export interface ShellBand {
  band: AudienceBand | null
  diagnosed: boolean
  vLevel: number | null
  capabilityName: string | null
}

export interface LadderInput {
  band: AudienceBand | null
  diagnosed: boolean
  /** 진단된 학습자의 칸(0 포함). 미진단이면 무시한다 */
  vLevel: number | null
  /** 내 칸의 「할 수 있는 것」 이름(`vocaflow_levels.capability_name_ko`) — 없으면 줄에서 뺀다 */
  capabilityName?: string | null
}

export interface LadderCell {
  level: number
  /** 내 구간 범위 안 */
  inBand: boolean
  /** 내 칸 */
  mine: boolean
}

export interface LadderModel {
  cells: LadderCell[]
  /** 진단 전 — 점 대신 「내 위치 찾기」 */
  needsDiagnosis: boolean
  /** 한 줄 — 「초등 · V2 · 이름」 (모르는 부분은 뺀다) */
  line: string
  /** 스크린리더 문장 */
  label: string
}

function clampLevel(v: number | null): number | null {
  if (v == null || !Number.isFinite(v)) return null
  return Math.min(LADDER_CELLS - 1, Math.max(0, Math.round(v)))
}

export function buildLadder(input: LadderInput): LadderModel {
  const mine = input.diagnosed ? clampLevel(input.vLevel) : null
  const range = input.band ? BAND_RANGE[input.band] : null
  const cells: LadderCell[] = Array.from({ length: LADDER_CELLS }, (_, level) => ({
    level,
    inBand: range ? level >= range[0] && level <= range[1] : false,
    mine: mine === level,
  }))

  const parts: string[] = []
  if (input.band) parts.push(BAND_NAME_KO[input.band])
  if (mine != null) parts.push(`V${mine}`)
  const name = input.capabilityName?.trim()
  if (mine != null && name) parts.push(name)

  const bandPart = input.band && range ? `${BAND_NAME_KO[input.band]} 구간은 V${range[0]}~V${range[1]}` : '구간 미정'
  const minePart = mine != null ? `내 칸은 V${mine}` : '아직 내 칸을 찾지 않았어요'
  return {
    cells,
    needsDiagnosis: mine == null,
    line: parts.join(' · '),
    label: `열두 칸 사다리 — ${bandPart}, ${minePart}`,
  }
}
