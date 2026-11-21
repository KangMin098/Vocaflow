// apps/web/src/app/admin/csat/metrics/page.tsx
// B8 기출 학습 지표 — 같은 학습자 안의 견줌 · 같은 오답 재선택 · 재확인 정답률 · 건너뛰기. 읽기 전용.

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import { readCsatAdminMetrics, type CsatAdminMetrics } from '@/lib/csat/metrics/admin-metrics-server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const pct = (r: number | null) => (r == null ? '—' : `${(r * 100).toFixed(1)}%`)
const pts = (d: number | null) => (d == null ? '—' : `${d >= 0 ? '+' : ''}${(d * 100).toFixed(1)}%p`)

function Metric({ name, value, detail }: { name: string; value: string; detail: string }) {
  return (
    <div className="border-t border-[var(--line,#ddd)] py-4">
      <dt className="text-sm text-[var(--ink-2,#555)]">{name}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
      <dd className="mt-1 text-sm text-[var(--ink-2,#555)]">{detail}</dd>
    </div>
  )
}

function Body({ d }: { d: CsatAdminMetrics }) {
  const { metrics: m, within: w } = d
  const empty = m.counted.practice + m.counted.transfer + m.counted.delayed === 0 && m.skip.skipped === 0
  if (empty) return <p className="my-6" role="status">아직 기록 없음 — 지표에 들 독립 첫 시도와 해설 먼저 보기 기록이 없습니다.</p>
  return (
    <dl className="grid gap-x-10 md:grid-cols-2">
      <Metric
        name="① 같은 학습자 안의 견줌 — 분석 뒤 적용 정답률 대 그 유형 첫 만남 정답률"
        value={`${pct(w.transfer.rate)} 대 ${pct(w.firstEncounter.rate)} (${pts(w.delta)})`}
        detail={`적용 ${w.transfer.hits}/${w.transfer.attempts}건 · 첫 만남 ${w.firstEncounter.hits}/${w.firstEncounter.units} · 오름 ${w.units.better} · 같음 ${w.units.same} · 내림 ${w.units.worse} (학습자 ${w.learners} · 유형 ${w.types})`}
      />
      <Metric
        name="② 같은 오답(같은 계열) 재선택률"
        value={pct(m.sameTrapReselect.rate)}
        detail={`${m.sameTrapReselect.hits}/${m.sameTrapReselect.attempts}건 · 문항 ${m.sameTrapReselect.items} · 학습자 ${m.sameTrapReselect.learners} · 계열 모름 ${m.sameTrapReselect.unknownTrap}건 제외`}
      />
      <Metric
        name="③ 재확인 정답률"
        value={pct(m.delayedAccuracy.rate)}
        detail={`${m.delayedAccuracy.hits}/${m.delayedAccuracy.attempts}건 · 문항 ${m.delayedAccuracy.items} · 학습자 ${m.delayedAccuracy.learners}`}
      />
      <Metric
        name="④ 건너뛰기(판단 없이 해설 먼저) 비율"
        value={pct(m.skip.rate)}
        detail={`건너뜀 ${m.skip.skipped} / (판단 ${m.skip.judged} + 건너뜀 ${m.skip.skipped}) · 문항 ${m.skip.items} · 학습자 ${m.skip.learners}`}
      />
    </dl>
  )
}

export default async function AdminCsatMetricsPage({ searchParams }: { searchParams?: { synthetic?: string } }) {
  await requireAdmin('/admin/csat/metrics')
  const includeSynthetic = searchParams?.synthetic === '1'
  let data: CsatAdminMetrics | null = null
  try {
    data = await readCsatAdminMetrics(createAdminClient(), { includeSynthetic })
  } catch {
    data = null
  }
  return (
    <section className="break-keep p-6">
      <div className="flex items-start justify-between gap-4">
        <h1 className="text-xl font-semibold">기출 학습 지표</h1>
        <AdminScreenHelp screen="csat-metrics" />
      </div>
      <p className="mt-2 text-sm text-[var(--ink-2,#555)]">
        독립 첫 시도만 · {includeSynthetic ? '합성 계정 포함(배선 확인용 — 실사용 지표 아님)' : '합성 계정 제외'} · 건너뛰기는 판단 먼저 도입 시각 이후
      </p>
      <a className="mt-2 inline-flex min-h-11 items-center text-sm underline focus-visible:outline" href={includeSynthetic ? '/admin/csat/metrics' : '/admin/csat/metrics?synthetic=1'}>
        {includeSynthetic ? '합성 계정 빼고 보기' : '합성 계정 포함해 보기'}
      </a>
      {data ? (
        <>
          <Body d={data} />
          <p className="mt-6 text-xs text-[var(--ink-2,#555)]">
            읽은 행: 첫 시도 {data.read.firstAttempts} · 모양 이상 {data.read.malformed} · 극장 세션 {data.read.sessions} · 오답 계열 {data.read.trapRows} · 제외: 합성 {data.metrics.excluded.synthetic} · 독립 아님 {data.metrics.excluded.notIndependent} · 원 문항 판단 없는 적용/재확인 {data.metrics.excluded.noSourceAttempt} · 유형 모름 {data.within.unknownType}
          </p>
        </>
      ) : (
        <p className="my-6" role="alert">지표를 불러오지 못했습니다. 조회 실패를 「기록 없음」 으로 표시하지 않습니다.</p>
      )}
    </section>
  )
}
