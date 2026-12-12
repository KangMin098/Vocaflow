// apps/web/src/components/guardian/ChildWeekCard.tsx
// 보호자 화면 — 연결된 아이 한 명의 칸과 이번 주 한 일(읽기 전용, 실측 숫자만).

import type { WeekSummary } from '@/lib/guardian/view-model'
import type { CourseProgressSnapshot } from '@/lib/course/progress'
import { GuardianCourseProgress } from '@/components/course/GuardianCourseProgress'

export function ChildWeekCard({ name, rung, week, course }: { name: string; rung: string; week: WeekSummary; course?: CourseProgressSnapshot }) {
  const cells: Array<[string, number]> = [
    ['활동한 날', week.activeDays],
    ['학습 분', week.minutes],
    ['낱말', week.words],
    ['복습', week.reviews],
  ]
  return (
    <li className="rounded-lg border border-[var(--line,#e5e0d8)] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="break-keep text-lg font-semibold">{name}</h2>
        <span className="text-sm" aria-label={`현재 칸 ${rung}`}>{rung}</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cells.map(([label, n]) => (
          <div key={label}>
            <dt className="break-keep text-xs opacity-70">{label}</dt>
            <dd className="text-xl tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
      {course && <GuardianCourseProgress snapshot={course} />}
    </li>
  )
}
