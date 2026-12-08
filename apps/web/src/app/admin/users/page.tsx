// apps/web/src/app/admin/users/page.tsx
// 학습자·보호자 — 계정 목록(검색 · 구간 필터 · 구간/학년/칸/목적/진단 · 내부·합성 표시). 조회 전용.
//
// 수치는 DB 실측만 쓴다(KPI 는 dashboard-stats, 목록은 user_profiles + auth 이메일).
// 내부/합성 판정은 lib/admin/account-classification.ts 하나를 쓴다 — 이메일 도메인은 힌트일 뿐이다.
// 구독·제재는 셀 곳이 없어 0 이 아니라 — 로 둔다. 열람은 audit_logs(view.user_list)에 남긴다 — 이메일·검색어 원문은 넣지 않는다.

import { Crown, Search, TrendingUp, UserX, Users } from 'lucide-react'
import Link from 'next/link'

import { AdminKpiGrid, type AdminKpi } from '@/components/admin/AdminKpiGrid'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { MockDataBanner } from '@/components/admin/MockDataBanner'
import { fmt, getAdminDashboardStats } from '@/lib/admin/dashboard-stats'
import { auditView } from '@/lib/admin/audit'
import { fetchUsersPage, type UserRow } from '@/lib/admin/users-list'
import {
  BAND_LABEL,
  cleanSearch,
  GRADE_LABEL,
  parseBand,
  parsePage,
  USERS_PAGE_SIZE,
  usersHref,
} from '@/lib/admin/users-list-math'
import { requireAdmin } from '@/lib/auth/require-admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { AUDIENCE_BANDS } from '@/lib/learner/audience'
import { PlayEvidencePanel } from '@/components/admin/PlayEvidencePanel'
import { loadAdminPlayEvidence } from '@/lib/admin/play-evidence'

export const metadata = {
  title: '학습자·보호자 — everyEn Admin',
  description: '계정 목록 · 구간 · 학년 · 칸 · 목적 · 진단 여부',
}

export const dynamic = 'force-dynamic'

const CHIP =
  'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border px-4 font-display text-[12px] font-[600] transition-colors duration-[var(--dur-normal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'
const TH = 'px-3 py-2 text-left font-display text-[11px] font-[600] text-[var(--t2)]'
const TD = 'px-3 py-2 align-top font-body text-[13px] text-[var(--t1)]'

function Badge({ children, tone }: { children: React.ReactNode; tone: 'internal' | 'synthetic' | 'ok' }) {
  const color =
    tone === 'internal' ? 'bg-[var(--bg3)] text-[var(--t1)]' : tone === 'synthetic' ? 'bg-[var(--warn-light,var(--bg3))] text-[var(--t1)]' : 'bg-[var(--p-light)] text-[var(--t1)]'
  return <span className={`inline-flex rounded-full px-2 py-0.5 font-display text-[11px] font-[600] ${color}`}>{children}</span>
}

function Marks({ r }: { r: UserRow }) {
  if (r.cls === 'internal') return <Badge tone="internal">내부</Badge>
  if (r.syntheticHint) return <Badge tone="synthetic">합성 추정</Badge>
  if (r.cls === 'external_verified') return <Badge tone="ok">검증 외부</Badge>
  return <span className="text-[var(--t3)]">미분류</span>
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>
} = {}) {
  await requireAdmin('/admin/users')
  const band = parseBand(searchParams?.band)
  const q = cleanSearch(searchParams?.q)
  const page = parsePage(searchParams?.page)

  await auditView('view.user_list', { band: band ?? 'all', has_q: q !== null, page })

  const admin = createAdminClient()
  const [stats, list, play] = await Promise.all([
    getAdminDashboardStats(admin),
    fetchUsersPage(admin, { band, q, page }),
    loadAdminPlayEvidence('/admin/users','profiles'),
  ])

  const kpis: AdminKpi[] = [
    {
      label: '실사용 학습자',
      value: fmt(stats.learners.verified),
      icon: Users,
      accent: 'var(--p)',
      bg: 'var(--p-light)',
      hint: `검증된 외부 계정만 · 전체 계정 ${fmt(stats.learners.total)}(내부·미분류 포함)`,
    },
    {
      label: '오늘 활성',
      value: fmt(stats.learners.verifiedActiveToday),
      icon: TrendingUp,
      accent: 'var(--info)',
      bg: 'var(--info-light)',
      hint: `검증된 실사용 학습자만 · 전체 계정 오늘 ${fmt(stats.learners.activeToday)}`,
    },
    {
      label: 'Pro 구독',
      value: '—',
      icon: Crown,
      accent: 'var(--t2)',
      bg: 'var(--bg3)',
      hint: '집계할 곳이 없습니다 — 구독 테이블 미구현',
    },
    {
      label: '제재 계정',
      value: '—',
      icon: UserX,
      accent: 'var(--t2)',
      bg: 'var(--bg3)',
      hint: '집계할 곳이 없습니다 — 제재 처리 미구현',
    },
  ]

  const totalPages = list.status === 'ok' ? Math.max(1, Math.ceil(list.total / USERS_PAGE_SIZE)) : 1

  return (
    <div className="pb-10">
      <AdminPageHeader icon={Users} title="학습자·보호자" description="계정 목록 · 구간 · 학년 · 칸 · 목적 · 진단 여부 (조회 전용)" />

      <MockDataBanner
        className="mb-6"
        what="구독·제재 두 칸은 값이 아니라 — 입니다. 목록과 나머지 수치는 DB 실측입니다."
        why="구독·결제·제재 이력 테이블이 존재하지 않아 셀 대상이 없습니다. 계정별 조치(제재·플랜 변경·초대)도 구현돼 있지 않습니다."
        instead={[
          { label: '파이프라인 실측 대시보드', href: '/admin' },
          { label: '품질 지표', href: '/admin/quality' },
        ]}
        plan="연동 일정 미정 — 결제 PG 연동이 선행 조건입니다."
      />

      <AdminScreenHelp screen="users" className="-mt-3 mb-6" />

      <AdminKpiGrid kpis={kpis} />
      <PlayEvidencePanel evidence={play} />

      <nav aria-label="구간 필터" className="mb-4 flex flex-wrap gap-2">
        {[null, ...AUDIENCE_BANDS].map((b) => {
          const active = b === band
          return (
            <Link
              key={b ?? 'all'}
              href={usersHref({ band: b, q })}
              aria-current={active ? 'true' : undefined}
              className={`${CHIP} ${active ? 'border-[var(--p)] bg-[var(--p-light)] text-[var(--t1)]' : 'border-[var(--bd)] bg-[var(--bg)] text-[var(--t2)] hover:bg-[var(--bg2)] hover:text-[var(--t1)]'}`}
            >
              {b ? BAND_LABEL[b] : '전체'}
            </Link>
          )
        })}
      </nav>

      <form method="get" action="/admin/users" role="search" className="mb-6 flex flex-wrap items-center gap-2">
        {band && <input type="hidden" name="band" value={band} />}
        <label htmlFor="users-q" className="font-display text-[12px] font-[600] text-[var(--t2)]">
          이메일·닉네임 검색
        </label>
        <input
          id="users-q"
          name="q"
          type="search"
          defaultValue={q ?? ''}
          minLength={2}
          maxLength={60}
          placeholder="2자 이상"
          className="min-h-[44px] w-64 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-body text-[13px] text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-[var(--r-md)] bg-[var(--p)] px-4 font-display text-[12px] font-[600] text-[var(--on-p)] hover:bg-[var(--p-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          <Search size={14} aria-hidden /> 검색
        </button>
        {(q || band) && (
          <Link href="/admin/users" className={`${CHIP} border-[var(--bd)] bg-[var(--bg)] text-[var(--t2)] hover:bg-[var(--bg2)]`}>
            초기화
          </Link>
        )}
      </form>

      {list.status === 'error' ? (
        <p role="alert" className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-6 font-body text-[13px] text-[var(--t1)]">
          계정 목록을 읽지 못했습니다. 0명이 아니라 조회 실패입니다 — 잠시 뒤 다시 열어 주세요.
        </p>
      ) : (
        <section aria-label="계정 목록">
          {list.registryInvalid && (
            <p role="status" className="mb-3 font-body text-[12px] text-[var(--t2)]">
              계정 분류 목록 설정이 올바르지 않아 내부·검증 외부 표시는 역할·도메인 힌트만 반영됩니다.
            </p>
          )}
          <p className="mb-2 font-body text-[12px] text-[var(--t2)]">
            {band ? `${BAND_LABEL[band]} 구간 ` : '전체 '}
            {fmt(list.total)}명 · {page}/{totalPages}쪽
          </p>
          <div className="overflow-x-auto rounded-[var(--r-lg)] border border-[var(--bd)]">
            <table className="min-w-full divide-y divide-[var(--bd)]">
              <caption className="sr-only">가입 계정 목록</caption>
              <thead className="bg-[var(--bg2)]">
                <tr>
                  <th scope="col" className={TH}>계정</th>
                  <th scope="col" className={TH}>구간</th>
                  <th scope="col" className={TH}>학년</th>
                  <th scope="col" className={TH}>칸</th>
                  <th scope="col" className={TH}>목적</th>
                  <th scope="col" className={TH}>진단</th>
                  <th scope="col" className={TH}>구분</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bd)]">
                {list.rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center font-body text-[13px] text-[var(--t2)]">
                      조건에 맞는 계정이 없습니다.
                    </td>
                  </tr>
                ) : (
                  list.rows.map((r) => (
                    <tr key={r.id}>
                      <td className={TD}>
                        <div className="break-all">{r.email ?? '—'}</div>
                        <div className="text-[12px] text-[var(--t2)]">{r.nickname ?? '닉네임 없음'}</div>
                      </td>
                      <td className={TD}>{r.band ? (BAND_LABEL[r.band as keyof typeof BAND_LABEL] ?? r.band) : '미입장'}</td>
                      <td className={TD}>{r.grade ? (GRADE_LABEL[r.grade] ?? r.grade) : '—'}</td>
                      <td className={TD}>{r.vLevel != null ? `V${r.vLevel}` : '—'}</td>
                      <td className={`${TD} break-keep`}>{r.purposes.length ? r.purposes.join(' · ') : '—'}</td>
                      <td className={TD}>{r.diagnosed ? '진단함' : '미진단'}</td>
                      <td className={TD}>
                        <Marks r={r} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <nav aria-label="쪽 이동" className="mt-4 flex items-center gap-2">
              {page > 1 && (
                <Link href={usersHref({ band, q, page: page - 1 })} className={`${CHIP} border-[var(--bd)] bg-[var(--bg)] text-[var(--t2)] hover:bg-[var(--bg2)]`}>
                  이전
                </Link>
              )}
              {page < totalPages && (
                <Link href={usersHref({ band, q, page: page + 1 })} className={`${CHIP} border-[var(--bd)] bg-[var(--bg)] text-[var(--t2)] hover:bg-[var(--bg2)]`}>
                  다음
                </Link>
              )}
            </nav>
          )}
        </section>
      )}
    </div>
  )
}
