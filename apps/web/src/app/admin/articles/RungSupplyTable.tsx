// apps/web/src/app/admin/articles/RungSupplyTable.tsx
// 읽히는 칸(V0~V11)별 짧은 글 ready · published 와 칸당 발행 목표(초안) 대비 부족분 — 작은 표.
// 숫자는 RPC curriculum_supply() 의 article 행이고, 목표는 lib/articles/rung-supply.ts 한 곳의 상수다.

import type { ArticleRungSupply } from '@/lib/articles/rung-supply'

export function RungSupplyTable({ supply }: { supply: ArticleRungSupply | null }) {
  return (
    <section
      aria-label="읽히는 칸별 짧은 글 공급"
      className="rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4"
    >
      <header className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[13px] font-[700] text-[var(--t1)] break-keep">
          읽히는 칸별 짧은 글 공급
        </h2>
        {supply && (
          <span className="font-mono text-[10px] text-[var(--t2)]">
            칸당 발행 목표 {supply.target.toLocaleString('ko-KR')}편(초안) · 합계 부족 {supply.totalShortfall.toLocaleString('ko-KR')}편
          </span>
        )}
      </header>
      {!supply || supply.rows.length === 0 ? (
        <p className="text-[12px] text-[var(--t2)] break-keep">칸별 집계를 읽지 못했습니다 — 0편이 아니라 못 읽은 것입니다.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right text-[12px]">
            <thead>
              <tr className="text-[10px] text-[var(--t2)]">
                <th scope="col" className="px-2 py-1 text-left font-[600]">칸</th>
                <th scope="col" className="px-2 py-1 font-[600]">ready</th>
                <th scope="col" className="px-2 py-1 font-[600]">발행</th>
                <th scope="col" className="px-2 py-1 font-[600]">목표 대비 부족</th>
              </tr>
            </thead>
            <tbody>
              {supply.rows.map((r) => (
                <tr key={r.level} className="border-t border-[var(--bd)]">
                  <th scope="row" className="px-2 py-1 text-left font-mono font-[700] text-[var(--t1)]">V{r.level}</th>
                  <td className="px-2 py-1 font-mono">{r.ready.toLocaleString('ko-KR')}</td>
                  <td className="px-2 py-1 font-mono">{r.published.toLocaleString('ko-KR')}</td>
                  <td className="px-2 py-1 font-mono">
                    {r.shortfall > 0 ? `${r.shortfall.toLocaleString('ko-KR')}편 부족` : '충족'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[var(--bd)] font-[700] text-[var(--t1)]">
                <th scope="row" className="px-2 py-1 text-left">합계</th>
                <td className="px-2 py-1 font-mono">{supply.totalReady.toLocaleString('ko-KR')}</td>
                <td className="px-2 py-1 font-mono">{supply.totalPublished.toLocaleString('ko-KR')}</td>
                <td className="px-2 py-1 font-mono">{supply.totalShortfall.toLocaleString('ko-KR')}편</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  )
}
