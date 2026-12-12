// apps/web/src/components/admin/CurriculumReadinessStrip.tsx
// 작업 홈 맨 위 — 12칸 준비 상태 띠와 가장 모자란 칸 3개(구간 설계 ⑦-1). 서버 컴포넌트.
// 준비 상태는 `curriculum_supply()` 실측으로 계산한다. 못 읽었으면 「집계 준비 중」 — 0 으로 보이지 않는다.
// 색만으로 말하지 않는다: 칸마다 상태 글자(열림·부분·준비 중)를 함께 쓴다.

import Link from 'next/link'

import type { CurriculumData } from '@/lib/curriculum/load'
import { mostLacking, READINESS_LABEL, type Readiness } from '@/lib/curriculum/readiness'

const CELL: Record<Readiness, string> = {
  open: 'bg-[var(--p)] text-[var(--on-p)]',
  partial: 'border border-[var(--p)] bg-[var(--p-light)] text-[var(--t1)]',
  pending: 'border border-dashed border-[var(--bd)] text-[var(--t2)]',
}
const SHORT: Record<Readiness, string> = { open: '열림', partial: '부분', pending: '준비 중' }

export function CurriculumReadinessStrip({ data }: { data: CurriculumData }) {
  const lacking = mostLacking(data.rungs, 3)
  return (
    <section aria-labelledby="curriculum-strip" className="mb-6 rounded-[var(--r-md)] border border-[var(--bd)] p-4">
      <div className="mb-3 flex flex-wrap items-baseline gap-2">
        <h2 id="curriculum-strip" className="font-display text-[14px] font-[700] text-[var(--t1)]">
          12칸 준비 상태
        </h2>
        <Link
          href="/admin/curriculum"
          className="inline-flex min-h-[44px] items-center font-display text-[12px] font-[600] text-[var(--t2)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          공급 지도
        </Link>
      </div>
      {!data.supplyAvailable ? (
        <p className="font-body text-[13px] text-[var(--t2)]">집계 준비 중 — curriculum_supply() 를 읽지 못했습니다.</p>
      ) : (
        <>
          <ol aria-label="칸별 준비 상태" className="grid grid-cols-6 gap-1 md:grid-cols-12">
            {data.rungs.map((r) => (
              <li key={r.level}>
                <Link
                  href="/admin/curriculum"
                  title={`V${r.level} ${r.capability ?? ''} · ${READINESS_LABEL[r.readiness]}`}
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-[6px] px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] ${CELL[r.readiness]}`}
                >
                  <span className="font-mono text-[12px] font-[700]">V{r.level}</span>
                  <span className="font-display text-[10px]">{SHORT[r.readiness]}</span>
                </Link>
              </li>
            ))}
          </ol>
          {lacking.length > 0 && (
            <p className="mt-3 font-body text-[13px] text-[var(--t1)]">
              가장 모자란 칸:{' '}
              {lacking.map((r, i) => (
                <span key={r.level}>
                  {i > 0 ? ' · ' : ''}V{r.level} {r.capability ?? ''}
                </span>
              ))}
            </p>
          )}
        </>
      )}
    </section>
  )
}
