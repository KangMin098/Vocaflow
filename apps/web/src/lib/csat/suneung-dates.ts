// apps/web/src/lib/csat/suneung-dates.ts
// 대학수학능력시험 시행일 — 교육부 발표로 확인한 해만 적는다. 목록에 없는 해는 값을 지어내지 않는다(null).
//   2027학년도 2026-11-19 · 2028학년도 2027-11-18 · 2029학년도 2028-11-16
export const SUNEUNG_DATES: readonly { year: number; date: string }[] = [
  { year: 2027, date: '2026-11-19' },
  { year: 2028, date: '2027-11-18' },
  { year: 2029, date: '2028-11-16' },
]

/** 「다음 수능일」 — 오늘(YYYY-MM-DD, 한국 날짜) 이후 가장 가까운 시행일. 목록 밖이면 null(저장을 미룬다) */
export function nextSuneungDate(today: string): string | null {
  const day = today.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
  return SUNEUNG_DATES.map((x) => x.date).filter((d) => d > day).sort()[0] ?? null
}

/** ISO 시각 → 한국 날짜(YYYY-MM-DD). 읽지 못하면 null */
export function kstDayOf(iso: string): string | null {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return null
  return new Date(t + 9 * 3_600_000).toISOString().slice(0, 10)
}
