// apps/web/src/lib/guardian/view-model.ts
// 보호자 화면 뼈대(4막 N)의 순수 로직 — 기능 깃발 · 이번 주 범위 · 연결 거르기 · 주간 합계.
// 시계는 직접 읽지 않는다(now 주입). DB 접근은 page.tsx 가 맡는다.

/** 서버 환경변수 깃발. 정확히 'true' 일 때만 켜진다 — 기본 꺼짐. */
export const GUARDIAN_FLAG_ENV = 'GUARDIAN_VIEW_ENABLED'

export function isGuardianViewEnabled(env: Record<string, string | undefined>): boolean {
  return env[GUARDIAN_FLAG_ENV] === 'true'
}

export interface GuardianLinkRow {
  guardian_user_id: string
  child_user_id: string
  relation: string
  status: string
}

/** 보는 사람이 보호자이고 확인된(active) 연결만, 자녀 중복 없이. */
export function activeChildIds(rows: GuardianLinkRow[], viewerId: string): string[] {
  const seen = new Set<string>()
  for (const r of rows) {
    if (r.guardian_user_id === viewerId && r.status === 'active' && r.child_user_id !== viewerId) {
      seen.add(r.child_user_id)
    }
  }
  return [...seen]
}

/** 이번 주 = 오늘(UTC 날짜)을 포함한 최근 7일. [from, to] 'YYYY-MM-DD'. */
export function weekRange(now: Date): { from: string; to: string } {
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const from = new Date(to.getTime() - 6 * 86_400_000)
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) }
}

export interface DailyActivityRow {
  user_id: string
  date: string
  total_minutes: number | null
  total_words: number | null
  total_reviews: number | null
}

export interface WeekSummary {
  activeDays: number
  minutes: number
  words: number
  reviews: number
}

export function summarizeWeek(rows: DailyActivityRow[], childId: string, range: { from: string; to: string }): WeekSummary {
  const days = new Set<string>()
  const sum: WeekSummary = { activeDays: 0, minutes: 0, words: 0, reviews: 0 }
  for (const r of rows) {
    if (r.user_id !== childId || r.date < range.from || r.date > range.to) continue
    const m = r.total_minutes ?? 0
    const w = r.total_words ?? 0
    const v = r.total_reviews ?? 0
    sum.minutes += m
    sum.words += w
    sum.reviews += v
    if (m + w + v > 0) days.add(r.date)
  }
  sum.activeDays = days.size
  return sum
}

/** 칸 표시. 진단 전이면 '진단 전' — 칸 값을 지어내지 않는다. */
export function rungLabel(level: number | null | undefined, diagnosedAt: string | null | undefined): string {
  if (level == null || !diagnosedAt) return '진단 전'
  return `V${level}`
}

/**
 * 깃발이 꺼진 동안 /guardian 이 보여 줄 다음 걸음 — 404 막다른 길 대신(6막 결함 #1 · #2).
 * 둘 다 지금 열려 있는 라우트다: 내 기록(대시보드) · 학급 화면(교사).
 */
export const GUARDIAN_CLOSED_LINKS: readonly { href: string; label: string }[] = [
  { href: '/dashboard', label: '내 기록 보기' },
  { href: '/teacher', label: '학급 화면(교사)' },
]
