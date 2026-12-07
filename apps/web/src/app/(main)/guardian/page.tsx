// apps/web/src/app/(main)/guardian/page.tsx
// 보호자 화면 뼈대(지시함 4막 N) — 기능 깃발 GUARDIAN_VIEW_ENABLED 가 'true' 가 아니면 「아직 열리지 않음」 + 다음 걸음.
// 연결 확인은 본인 세션(RLS guardian_links_select_party)으로, 자녀 프로필·활동은 확인된 자녀 id 로만 서비스 클라이언트 조회.
// 아이마다 열람을 audit_logs 에 남긴다(log_audit RPC · 본인 세션). 동의 수집·연령 확인 흐름은 없다(법률 검토 전).

import Link from 'next/link'
import { redirect } from 'next/navigation'

import { ChildWeekCard } from '@/components/guardian/ChildWeekCard'
import { getGuardianCourseProgress } from '@/lib/course/guardian-progress'
import type { CourseProgressSnapshot } from '@/lib/course/progress'
import { logAudit, type AuditRpcClient } from '@/lib/admin/audit'
import {
  GUARDIAN_CLOSED_LINKS,
  activeChildIds,
  isGuardianViewEnabled,
  rungLabel,
  summarizeWeek,
  weekRange,
  type DailyActivityRow,
  type GuardianLinkRow,
} from '@/lib/guardian/view-model'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: '보호자 — Vocaflow', robots: { index: false } }

function GuardianClosed() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="break-keep text-2xl font-semibold">보호자 보기는 아직 열리지 않았어요</h1>
      <p className="mt-2 break-keep text-sm opacity-70">아이 기록을 보호자와 잇는 화면을 준비하고 있어요. 지금은 이쪽으로 갈 수 있어요.</p>
      <ul className="mt-6 flex flex-wrap gap-3">
        {GUARDIAN_CLOSED_LINKS.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--bd)] px-4 text-sm font-semibold break-keep hover:bg-[var(--bg2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}

export default async function GuardianPage() {
  // 깃발이 꺼져 있어도 404 막다른 길 대신 다음 걸음을 보인다(6막 결함 #1 · #2). 자녀 데이터는 읽지 않는다.
  if (!isGuardianViewEnabled(process.env)) return <GuardianClosed />

  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getUser()
  const viewer = auth.user
  if (!viewer) redirect('/login?next=/guardian')

  const { data: links, error: linkErr } = await supabase
    .from('guardian_links')
    .select('guardian_user_id, child_user_id, relation, status')
    .eq('guardian_user_id', viewer.id)
  const childIds = linkErr ? [] : activeChildIds((links ?? []) as GuardianLinkRow[], viewer.id)

  const range = weekRange(new Date())
  let cards: Array<{ id: string; name: string; rung: string; week: ReturnType<typeof summarizeWeek>; course: CourseProgressSnapshot }> = []
  let failed = Boolean(linkErr)

  if (childIds.length > 0) {
    const admin = createAdminClient()
    const [prof, act] = await Promise.all([
      admin.from('user_profiles').select('user_id, display_name, current_v_level, v_level_diagnosed_at').in('user_id', childIds),
      admin
        .from('daily_activity')
        .select('user_id, date, total_minutes, total_words, total_reviews')
        .in('user_id', childIds)
        .gte('date', range.from)
        .lte('date', range.to),
    ])
    failed = failed || Boolean(prof.error) || Boolean(act.error)
    const profiles = new Map((prof.data ?? []).map((p) => [p.user_id as string, p]))
    const rows = (act.data ?? []) as DailyActivityRow[]
    cards = await Promise.all(childIds.map(async (id, i) => {
      const p = profiles.get(id)
      return {
        id,
        name: (p?.display_name as string | null) || `아이 ${i + 1}`,
        rung: rungLabel(p?.current_v_level as number | null, p?.v_level_diagnosed_at as string | null),
        week: summarizeWeek(rows, id, range),
        course: await getGuardianCourseProgress(id),
      }
    }))
    const auditClient = supabase as unknown as AuditRpcClient
    await Promise.all(
      childIds.map((id) =>
        logAudit(auditClient, 'view.guardian_child', { from: range.from, to: range.to }, { userId: id, table: 'daily_activity' }),
      ),
    )
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="break-keep text-2xl font-semibold">우리 아이 이번 주</h1>
      <p className="mt-1 text-sm opacity-70">
        {range.from} ~ {range.to}
      </p>
      {failed && <p role="alert" className="mt-4 text-sm">일부 기록을 불러오지 못했습니다.</p>}
      {cards.length === 0 ? (
        <p className="mt-6 break-keep">연결된 아이가 없습니다. 보호자 연결 흐름은 아직 열리지 않았습니다.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {cards.map((c) => (
            <ChildWeekCard key={c.id} name={c.name} rung={c.rung} week={c.week} course={c.course} />
          ))}
        </ul>
      )}
    </main>
  )
}
