// apps/web/src/lib/admin/users-list-math.ts
// /admin/users 계정 목록의 순수부 — URL 매개변수 해석 · 진단 여부 · 검색어 정리. DB·시계를 읽지 않는다.

import { AUDIENCE_BANDS, type AudienceBand } from '@/lib/learner/audience'

export const BAND_LABEL: Record<AudienceBand, string> = {
  preschool: '미취학',
  elementary: '초등',
  middle: '중등',
  high: '고등',
  general: '일반',
}

export const USERS_PAGE_SIZE = 50

/** ?band= 값 — 허용 목록 밖이면 null(= 전체) */
export function parseBand(raw: string | string[] | undefined): AudienceBand | null {
  const v = Array.isArray(raw) ? raw[0] : raw
  return AUDIENCE_BANDS.find((b) => b === v) ?? null
}

export function parsePage(raw: string | string[] | undefined): number {
  const v = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isInteger(v) && v >= 1 && v <= 100_000 ? v : 1
}

/** PostgREST or()/ilike 필터에 넣어도 구문이 깨지지 않게 예약 문자를 뺀다. 2자 미만이면 null */
export function cleanSearch(raw: string | string[] | undefined): string | null {
  const v = (Array.isArray(raw) ? raw[0] : raw) ?? ''
  const t = v.replace(/[%_*,()\\"'`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
  return t.length >= 2 ? t : null
}

/** 진단 여부 — 진단 시각이 있거나 칸이 0 보다 크다 */
export function isDiagnosed(p: { v_level_diagnosed_at: string | null; current_v_level: number | null }): boolean {
  return p.v_level_diagnosed_at != null || (p.current_v_level ?? 0) > 0
}

export function usersHref(params: { band?: AudienceBand | null; q?: string | null; page?: number }): string {
  const sp = new URLSearchParams()
  if (params.band) sp.set('band', params.band)
  if (params.q) sp.set('q', params.q)
  if (params.page && params.page > 1) sp.set('page', String(params.page))
  const s = sp.toString()
  return s ? `/admin/users?${s}` : '/admin/users'
}

export const GRADE_LABEL: Record<string, string> = {
  e1: '초1', e2: '초2', e3: '초3', e4: '초4', e5: '초5', e6: '초6',
  m1: '중1', m2: '중2', m3: '중3', h1: '고1', h2: '고2', h3: '고3',
  n_su: '재수·N수',
}
