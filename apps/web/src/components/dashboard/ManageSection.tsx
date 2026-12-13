// apps/web/src/components/dashboard/ManageSection.tsx
// Growth(/dashboard) 의 "학습 관리" 섹션 — Level(수준 측정)·Plan(계획)·Report(리포트) 3 카드.
// /manage 라우트 흡수(v06.108). fetchManageOverview 재사용. 미측정 시 Level 카드 1순위 강조.
// 보기(성장)와 이동(관리)을 분리 — 시각 무게 낮춤 (Calm UI · Cognitive Load).

import { ArrowRight, CalendarRange, Compass, Target } from 'lucide-react'
import Link from 'next/link'

import type { ManageOverview } from '@/lib/learner/manage-overview'

import { ManageReadRetry } from './ManageReadRetry'

function fmtKDate(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${parseInt(m, 10)}월 ${parseInt(d, 10)}일`
}

/**
 * 그 주가 몇 주 전인가 — 0 이면 이번 주.
 *
 * 리포트가 언제 것인지 날짜만 적으면 학습자는 그게 최신인지 알 수 없다. 주차 차이를
 * 함께 말해야 "안 만들어지고 있다" 는 사실이 화면에 드러난다.
 */
export function weeksAgo(weekStartIso: string, now: Date): number {
  const start = new Date(`${weekStartIso}T00:00:00Z`).getTime()
  if (Number.isNaN(start)) return 0
  const WEEK = 7 * 24 * 60 * 60 * 1000
  return Math.max(0, Math.floor((now.getTime() - start) / WEEK))
}

/** T-0396 — 읽지 못한 카드의 문구. 「없음」을 말하지 않는다 */
function ReadFailed({ card, what }: { card: 'level' | 'plan' | 'report'; what: string }) {
  return (
    <p role="alert" data-read-failed={card} className="break-keep font-body text-[13px] text-[var(--t1)]">
      {what} 불러오지 못했어요. 없는 것이 아니라 이번에 읽지 못한 거예요.
    </p>
  )
}

/** `now` 는 페이지가 주입한다 — 시계를 여기서 읽지 않는다(고정 시각 테스트가 저절로 떨어지지 않게). */
export function ManageSection({ overview, now }: { overview: ManageOverview; now: Date }) {
  const failed = overview.readFailed ?? { level: false, plan: false, report: false }
  // 읽지 못한 경우는 미진단이 아니다 — 강조 · 「수준 측정」 유도를 하지 않는다
  const undiagnosed = !failed.level && overview.vLevel == null
  return (
    // 제목은 /dashboard 의 구획 제목(SectionTitle 「학습 관리」)이 단다 — 여기서 또 달면 같은 글이 두 번 선다(6막 2차 N5)
    <section aria-label="학습 관리" className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {/* Level — 수준 미측정이면 1순위 강조(alert) */}
        <ManageCard
          icon={<Compass size={16} strokeWidth={1.75} />}
          title="Level"
          href="/diagnostic"
          cta={failed.level ? 'Level 보기' : overview.vLevel ? '다시 측정' : '수준 측정'}
          alert={undiagnosed}
        >
          {failed.level ? (
            <ReadFailed card="level" what="현재 수준을" />
          ) : overview.vLevel ? (
            <p className="font-body text-[13px] text-[var(--t2)]">
              현재 수준{' '}
              <span className="font-display text-[16px] font-[800] text-[var(--p)]">
                V{overview.vLevel}
              </span>
            </p>
          ) : (
            <p className="font-body text-[13px] text-[var(--t2)]">
              5분이면 나에게 맞는 단어가 추천돼요.
            </p>
          )}
        </ManageCard>

        {/* Plan */}
        <ManageCard
          icon={<Target size={16} strokeWidth={1.75} />}
          title="Plan"
          href="/plan"
          cta={failed.plan ? '계획 보기' : overview.plan ? '계획 수정' : '계획 세우기'}
        >
          {failed.plan ? (
            <ReadFailed card="plan" what="학습 계획을" />
          ) : overview.plan ? (
            <p className="font-body text-[13px] text-[var(--t2)]">
              자료{' '}
              <strong className="font-display text-[var(--t1)]">{overview.plan.itemCount}</strong> ·
              활동{' '}
              <strong className="font-display text-[var(--p)]">
                {overview.plan.activityCount}
              </strong>
            </p>
          ) : (
            <p className="font-body text-[13px] text-[var(--t2)]">
              자료를 골라 요일별 계획을 세워요.
            </p>
          )}
        </ManageCard>

        {/* Report */}
        <ManageCard
          icon={<CalendarRange size={16} strokeWidth={1.75} />}
          title="Report"
          href="/reports"
          cta="전체 보기"
        >
          {/* ⚠️ **마지막 리포트를 "이번 리포트" 처럼 보여주지 않는다.**
              실측 2026-08-16: `weekly_reports` 에는 전체 통틀어 한 행(6/29 · 0단어)뿐인데
              이 카드가 그걸 날짜만 적어 내걸고 있었다. 학습자는 6주 전 산출물을 자기
              현재 리포트로 읽는다 — 화면은 멀쩡하고 에러도 없다. 몇 주 전인지 함께
              말하면 낡았다는 사실이 화면에서 드러난다. */}
          {failed.report ? (
            <ReadFailed card="report" what="최근 리포트를" />
          ) : overview.latestReport ? (
            <p className="font-body text-[13px] text-[var(--t2)]">
              {fmtKDate(overview.latestReport.week_start)} 주 · 단어{' '}
              {overview.latestReport.total_words}
              {(() => {
                const weeks = weeksAgo(overview.latestReport.week_start, now)
                // 낡은 리포트는 흐린 글씨 한 조각이 아니라 이름 붙은 표식으로 — 색만으로 알리지 않는다
                return weeks >= 2 ? (
                  <span data-report-stale className="ml-1 inline-flex items-center rounded-[var(--r-sm)] border border-dashed border-[var(--bd)] px-1.5 font-display text-[11px] font-[700] text-[var(--t2)]">
                    {weeks}주 전 · 지난 리포트
                  </span>
                ) : null
              })()}
            </p>
          ) : (
            <p className="font-body text-[13px] text-[var(--t2)]">학습이 쌓이면 주마다 생겨요.</p>
          )}
        </ManageCard>
      </div>
      {/* 읽지 못한 카드가 있을 때만 — 학습자가 직접 누르는 한 번(자동 재시도 없음) */}
      {(failed.level || failed.plan || failed.report) && <ManageReadRetry />}
    </section>
  )
}

function ManageCard({
  icon,
  title,
  href,
  cta,
  alert,
  children,
}: {
  icon: React.ReactNode
  title: string
  href: string
  cta: string
  alert?: boolean
  children: React.ReactNode
}) {
  return (
    <section
      data-design-card
      data-alert={alert ? 'true' : undefined}
      className={`flex flex-col gap-2 rounded-[var(--r-lg)] border bg-[var(--bg)] p-4 shadow-[var(--sh-sm)] transition-colors duration-[var(--dur-normal)] ${
        alert ? 'border-[var(--p)] ring-1 ring-[var(--p)]' : 'border-[var(--bd)]'
      }`}
    >
      <header className="flex items-center gap-2">
        <span
          className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--r-sm)] bg-[var(--p-light)] text-[var(--on-p-tint)]"
          aria-hidden
        >
          {icon}
        </span>
        <h3 className="font-display text-[14px] font-[800] text-[var(--t1)]">{title}</h3>
        {/* 히트 영역 44×44 — 글자는 12px 이지만 누르는 곳은 그것보다 커야 한다.
            실측 2026-08-25: 이 링크가 66×18 이었다(세 카드 전부). `-my-3` 로 세로 여백을
            음수 마진으로 되받아 헤더 높이는 그대로 두면서 히트 영역만 넓힌다 —
            안 그러면 카드가 세 번 두꺼워진다. */}
        <Link
          href={href}
          className="-my-3 ml-auto inline-flex min-h-11 min-w-11 shrink-0 items-center justify-end gap-1 font-display text-[12px] font-[700] text-[var(--p)] no-underline transition-colors hover:text-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          {cta} <ArrowRight size={12} strokeWidth={2} aria-hidden />
        </Link>
      </header>
      {children}
    </section>
  )
}
