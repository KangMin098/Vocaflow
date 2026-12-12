// apps/web/src/components/teacher/BandDistributionCard.tsx
// 교사·학급(4막 O) — 학급 구성원의 구간 × 칸 분포 한 장. 칸 진하기 = 인원(실측 집계만).
// 빈 학급·준비 중(RPC 승인 대기)·조회 실패를 서로 다른 문장으로 말한다.

import type { ClassDistributionResult } from '@/lib/teacher/band-distribution-query'
import type { BandKey } from '@/lib/teacher/band-distribution'

const BAND_KO: Record<BandKey, string> = {
  preschool: '미취학',
  elementary: '초등',
  middle: '중등',
  high: '고등',
  general: '일반',
  unset: '미정',
}

export interface ClassDistributionItem {
  classId: string
  className: string
  result: ClassDistributionResult
}

function Grid({ item }: { item: ClassDistributionItem & { result: { kind: 'ok' } } }) {
  const d = item.result.dist
  if (d.total === 0) {
    return <p className="break-keep font-body text-[13px] text-[var(--t2)]">아직 참여한 학생이 없어요.</p>
  }
  const bands = d.bands.filter((b) => d.bandTotals[b] > 0)
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-[2px] font-mono text-[10px] tabular-nums">
        <caption className="sr-only">{item.className} 구간별 칸 분포 — 총 {d.total}명</caption>
        <thead>
          <tr>
            <th scope="col" className="sr-only">구간</th>
            {d.levels.map((l) => (
              <th key={String(l)} scope="col" className="font-[400] text-[var(--t3)]">{l === 'none' ? '미진단' : `V${l}`}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bands.map((b) => (
            <tr key={b}>
              <th scope="row" className="whitespace-nowrap pr-2 text-left font-body text-[12px] font-[400] text-[var(--t2)]">{BAND_KO[b]}</th>
              {d.levels.map((l) => {
                const n = d.counts[b][String(l)] ?? 0
                const a = n === 0 ? 0 : 0.2 + 0.8 * (n / Math.max(d.max, 1))
                return (
                  <td
                    key={String(l)}
                    className="h-7 min-w-[24px] rounded-[4px] text-center align-middle"
                    style={{ background: n ? `color-mix(in srgb, var(--p) ${Math.round(a * 100)}%, transparent)` : 'var(--bg2)', color: a > 0.6 ? 'var(--on-p)' : 'var(--t1)' }}
                  >
                    {n || ''}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function BandDistributionCard({ items }: { items: ClassDistributionItem[] }) {
  if (items.length === 0) return null
  return (
    <section aria-label="구간·칸 분포" data-testid="band-distribution" className="flex flex-col gap-4 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] px-5 py-5">
      <h2 className="font-display text-[15px] font-[600] text-[var(--t1)]">구간·칸 분포</h2>
      {items.map((item) => (
        <div key={item.classId} className="flex flex-col gap-2">
          {items.length > 1 && <p className="font-body text-[12px] text-[var(--t2)]">{item.className}</p>}
          {item.result.kind === 'ok' ? (
            <Grid item={item as ClassDistributionItem & { result: { kind: 'ok' } }} />
          ) : item.result.kind === 'pending' ? (
            <p role="status" className="break-keep font-body text-[13px] text-[var(--t2)]">분포 집계를 준비 중이에요.</p>
          ) : (
            <p role="status" className="break-keep font-body text-[13px] text-[var(--t2)]">분포를 지금 불러오지 못했어요. 학생이 없다는 뜻이 아니에요.</p>
          )}
        </div>
      ))}
    </section>
  )
}
