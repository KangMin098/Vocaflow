// apps/web/src/lib/curriculum/bands.ts
// 공개 커리큘럼 지도의 구간 정의 — 순수 데이터와 함수. DB·시계를 읽지 않는다.
//
// 구간은 칸의 **겹치는 범위**다(지시함 ⑤-5 · ⑥-1). 상한이 아니라 「이 구간 학습자가 흔히 서는 칸」을
// 진하게 보일 뿐이고, 학습자의 점은 띠 밖에도 찍힌다. 칸 이름·기준선은 DB(`vocaflow_levels`)에서 온다 —
// 여기에는 범위와 주소만 둔다.

import type { AudienceBand } from '@/lib/learner/audience'

export const RUNG_LEVELS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
export const MAX_LEVEL = 11

/** 공개 주소의 구간 슬러그 — `general` 은 주소에서 `adult` 다(방문자 막대 · nav-data.ts 와 같다). */
export type BandSlug = 'preschool' | 'elementary' | 'middle' | 'high' | 'adult'

export interface BandDef {
  band: AudienceBand
  slug: BandSlug
  label: string
  /** 겹치는 범위(포함) */
  min: number
  max: number
  /** 흔히 서는 칸(포함) — null 이면 진하게 칠할 칸이 없다(일반) */
  typical: { min: number; max: number } | null
  /** 이 구간의 과정 — 화면이 있는 것만 href */
  course: { label: string; href: string }
}

export const BANDS: readonly BandDef[] = [
  { band: 'preschool', slug: 'preschool', label: '미취학', min: 0, max: 2, typical: { min: 0, max: 1 }, course: { label: '소리 놀이', href: '/play' } },
  { band: 'elementary', slug: 'elementary', label: '초등', min: 1, max: 6, typical: { min: 1, max: 3 }, course: { label: '파닉스', href: '/phonics' } },
  { band: 'middle', slug: 'middle', label: '중등', min: 2, max: 7, typical: { min: 4, max: 5 }, course: { label: '구문독해', href: '/reading-lab' } },
  { band: 'high', slug: 'high', label: '고등', min: 3, max: 9, typical: { min: 6, max: 8 }, course: { label: 'Cast', href: '/csat' } },
  { band: 'general', slug: 'adult', label: '일반', min: 0, max: MAX_LEVEL, typical: null, course: { label: '목적 트랙', href: '/track' } },
]

export function bandBySlug(slug: string | null | undefined): BandDef | null {
  return BANDS.find((b) => b.slug === slug) ?? null
}

export function bandById(band: string | null | undefined): BandDef | null {
  return BANDS.find((b) => b.band === band) ?? null
}

/** 다음 구간 — 일반 다음은 없다 */
export function nextBand(band: AudienceBand): BandDef | null {
  const i = BANDS.findIndex((b) => b.band === band)
  return i >= 0 && i < BANDS.length - 1 ? BANDS[i + 1]! : null
}

export function inBand(def: BandDef, level: number): boolean {
  return level >= def.min && level <= def.max
}

export function isTypical(def: BandDef, level: number): boolean {
  return def.typical !== null && level >= def.typical.min && level <= def.typical.max
}

/** 서가에 보일 칸 범위 — 흔히 서는 칸, 없으면 전체 범위 */
export function shelfRange(def: BandDef): { min: number; max: number } {
  return def.typical ?? { min: def.min, max: def.max }
}

/**
 * 지나온 칸 — `level_events` 를 읽을 수 있으면 오르기 전 칸(from_level)과 현재 칸 아래의 도착 칸,
 * 못 읽으면 현재 칸 이하 전부. 현재 칸 위는 넣지 않는다(내려간 기록이 있어도 지금 칸이 기준이다).
 */
export function passedLevels(
  current: number | null,
  events: readonly { from_level: number | null; to_level: number | null }[] | null,
): number[] {
  if (current === null || !Number.isFinite(current)) return []
  const cur = Math.max(0, Math.min(MAX_LEVEL, Math.trunc(current)))
  if (!events || events.length === 0) return RUNG_LEVELS.filter((l) => l <= cur)
  const set = new Set<number>([cur])
  for (const e of events) {
    for (const v of [e.from_level, e.to_level]) {
      if (typeof v === 'number' && v >= 0 && v <= cur) set.add(v)
    }
  }
  return [...set].sort((a, b) => a - b)
}

/** 구간 띠 글 — 흔히 서는 칸만(4차 판정: 범위를 상한처럼 쓰지 않는다). 예: 「보통 V1~V3」 · 일반은 「목적에 따라」 */
export function typicalLabel(def: BandDef): string {
  if (!def.typical) return '목적에 따라'
  return def.typical.min === def.typical.max ? `보통 V${def.typical.min}` : `보통 V${def.typical.min}~V${def.typical.max}`
}

/** 구간 페이지에 보일 근처 칸 — 겹치는 범위 + 한 칸 위(다음 구간으로 이어지는 칸). 일반은 전체. */
export function nearRange(def: BandDef): { min: number; max: number } {
  if (!def.typical) return { min: 0, max: MAX_LEVEL }
  return { min: def.min, max: Math.min(MAX_LEVEL, def.typical.max + 2) }
}
