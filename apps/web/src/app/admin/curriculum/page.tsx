// apps/web/src/app/admin/curriculum/page.tsx
// 커리큘럼 — 공급 지도(구간 설계 ⑦-1). 칸(V0~V11) × 자산(도서·짧은 글·단어장·만화·교재 문항)의 발행 수/후보 수와
// 준비 상태. 숫자는 RPC `curriculum_supply()` 실측만 — 못 읽으면 표 대신 「집계 준비 중」.
// 머리줄 구간 필터(?band=, ⑦-3)는 그 구간의 겹치는 범위 칸만 남긴다.

import { Map as MapIcon } from 'lucide-react'
import Link from 'next/link'

import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { PlayCurriculumSupply } from '@/components/admin/PlayCurriculumSupply'
import { loadAdminPlayPipeline } from '@/lib/admin/play-pipeline'
import type { SupabaseClient } from '@supabase/supabase-js'
import { parseBand, BAND_LABEL } from '@/lib/admin/users-list-math'
import { requireAdmin } from '@/lib/auth/require-admin'
import { bandById, isTypical } from '@/lib/curriculum/bands'
import { loadCurriculum } from '@/lib/curriculum/load'
import { ASSET_LABEL, mostLacking, READINESS_LABEL, SUPPLY_ASSETS } from '@/lib/curriculum/readiness'
import { AUDIENCE_BANDS } from '@/lib/learner/audience'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata = { title: '커리큘럼 공급 지도 — everyEn Admin' }
export const dynamic = 'force-dynamic'

const CHIP =
  'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border px-4 font-display text-[12px] font-[600] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'
const TH = 'px-3 py-2 text-left font-display text-[11px] font-[600] text-[var(--t2)]'
const TD = 'px-3 py-2 align-top font-body text-[13px] text-[var(--t1)]'
const fmt = (n: number) => n.toLocaleString('ko-KR')

export default async function AdminCurriculumPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>
} = {}) {
  await requireAdmin('/admin/curriculum')
  const band = parseBand(searchParams?.band)
  const def = bandById(band)
  const client = createAdminClient()
  const [data, play] = await Promise.all([loadCurriculum(client), loadAdminPlayPipeline(client as unknown as SupabaseClient)])
  const rungs = def ? data.rungs.filter((r) => r.level >= def.min && r.level <= def.max) : data.rungs
  const lacking = mostLacking(rungs, 3)

  return (
    <>
      <AdminPageHeader icon={MapIcon} title="공급 지도" description="칸별 발행 수 / 후보 수 · 준비 상태(문턱은 curriculum_rungs.readiness_thresholds, 없으면 기본 10·30·5)" />
      <AdminScreenHelp screen="curriculum" className="-mt-3 mb-6" />
      <PlayCurriculumSupply data={play} vLevels={def ? Array.from({ length: def.max - def.min + 1 }, (_, i) => def.min + i) : undefined} />

      <nav aria-label="구간 필터" className="mb-6 flex flex-wrap gap-2">
        {[null, ...AUDIENCE_BANDS].map((b) => {
          const active = b === band
          return (
            <Link
              key={b ?? 'all'}
              href={b ? `/admin/curriculum?band=${b}` : '/admin/curriculum'}
              aria-current={active ? 'page' : undefined}
              className={`${CHIP} ${active ? 'border-[var(--p)] bg-[var(--p-light)] text-[var(--t1)]' : 'border-[var(--bd)] text-[var(--t2)] hover:bg-[var(--bg2)]'}`}
            >
              {b ? BAND_LABEL[b] : '전체'}
            </Link>
          )
        })}
      </nav>

      {!data.supplyAvailable ? (
        <p className="rounded-[var(--r-md)] border border-dashed border-[var(--bd)] p-5 font-body text-[14px] text-[var(--t2)]">
          집계 준비 중 — <code>curriculum_supply()</code> 를 읽지 못했습니다. 준비 상태는 모두 「준비 중」으로 둡니다.
        </p>
      ) : (
        <>
          {lacking.length > 0 && (
            <p className="mb-4 font-body text-[13px] text-[var(--t1)]">
              가장 모자란 칸: {lacking.map((r) => `V${r.level}`).join(' · ')}
            </p>
          )}
          <div className="overflow-x-auto rounded-[var(--r-md)] border border-[var(--bd)]">
            <table className="w-full min-w-[760px] border-collapse">
              <thead className="bg-[var(--bg2)]">
                <tr>
                  <th scope="col" className={TH}>칸</th>
                  {SUPPLY_ASSETS.map((a) => (
                    <th key={a} scope="col" className={`${TH} text-right`}>{ASSET_LABEL[a]} 발행/후보</th>
                  ))}
                  <th scope="col" className={TH}>준비 상태</th>
                </tr>
              </thead>
              <tbody>
                {[...rungs].reverse().map((r) => (
                  <tr key={r.level} className="border-t border-[var(--bd)]">
                    <th scope="row" className={`${TD} font-mono font-[700]`}>
                      V{r.level}
                      {def && isTypical(def, r.level) ? <span className="ml-1 font-display text-[10px] font-[600] text-[var(--t2)]">흔히</span> : null}
                      <span className="block font-display text-[11px] font-[500] text-[var(--t2)]">{r.capability ?? '—'}</span>
                    </th>
                    {SUPPLY_ASSETS.map((a) => (
                      <td key={a} className={`${TD} text-right font-mono`}>
                        {r.supply ? `${fmt(r.supply[a].published)} / ${fmt(r.supply[a].candidates)}` : '—'}
                      </td>
                    ))}
                    <td className={TD}>
                      {READINESS_LABEL[r.readiness]}
                      {r.isDraft ? <span className="ml-1 text-[11px] text-[var(--t2)]">(문턱 초안)</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 font-body text-[12px] text-[var(--t2)]">
            도서·짧은 글은 읽히는 칸(낱말 95%) 기준, 단어장은 RPC 의 단어장 줄 그대로입니다.
          </p>
        </>
      )}
    </>
  )
}
