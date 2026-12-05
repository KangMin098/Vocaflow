// apps/web/src/components/admin/ReadOnlyTable.tsx
// 학습자·보호자 하위 화면 공통 — 조회 전용 표 + 빈 상태 + 조회 실패 + 쪽 이동.

import Link from 'next/link'

import { USERS_PAGE_SIZE } from '@/lib/admin/users-list-math'

const LINK =
  'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[12px] font-[600] text-[var(--t2)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'

export function ReadOnlyTable({
  caption,
  columns,
  rows,
  total,
  page,
  basePath,
  empty,
  failed,
}: {
  caption: string
  columns: readonly string[]
  rows: readonly (readonly React.ReactNode[])[]
  total: number
  page: number
  basePath: string
  empty: string
  failed: boolean
}) {
  if (failed) {
    return (
      <p role="alert" className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-6 font-body text-[13px] text-[var(--t1)]">
        읽지 못했습니다. 0건이 아니라 조회 실패입니다 — 잠시 뒤 다시 열어 주세요.
      </p>
    )
  }
  const totalPages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE))
  return (
    <section aria-label={caption}>
      <p className="mb-2 font-body text-[12px] text-[var(--t2)]">
        총 {total.toLocaleString('ko-KR')}건 · {page}/{totalPages}쪽
      </p>
      <div className="overflow-x-auto rounded-[var(--r-lg)] border border-[var(--bd)]">
        <table className="min-w-full divide-y divide-[var(--bd)]">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-[var(--bg2)]">
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col" className="px-3 py-2 text-left font-display text-[11px] font-[600] text-[var(--t2)]">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--bd)]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="break-keep px-4 py-8 text-center font-body text-[13px] text-[var(--t2)]">
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((cells, i) => (
                <tr key={i}>
                  {cells.map((c, j) => (
                    <td key={j} className="px-3 py-2 align-top font-body text-[13px] text-[var(--t1)]">
                      {c}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <nav aria-label="쪽 이동" className="mt-4 flex items-center gap-2">
          {page > 1 && (
            <Link href={`${basePath}?page=${page - 1}`} className={LINK}>
              이전
            </Link>
          )}
          {page < totalPages && (
            <Link href={`${basePath}?page=${page + 1}`} className={LINK}>
              다음
            </Link>
          )}
        </nav>
      )}
    </section>
  )
}
