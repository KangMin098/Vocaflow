// apps/web/src/components/csat/diagnosis/WeakCellLinks.tsx
//
// B5 들어오기 — 학습지도 위 「약한 칸 → 그 칸의 내 오답 기출」 길(CSAT_ANALYSIS_V2). 칸마다 맞힌 수 · 문항 수를 글로 함께 적는다(색만으로 말하지 않는다).
// 칸 이름은 그 칸의 오답 목록으로, 「다시 볼 오답」 은 문항 화면(/csat/item)으로 바로 간다(F 놓침4).

import { Crosshair } from 'lucide-react'
import Link from 'next/link'

import type { WeakCellLink } from '@/lib/csat/patterns/entry-order'

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'

export function WeakCellLinks({ cells, name, patternsHref }: { cells: readonly WeakCellLink[]; name: (typeId: string) => string; patternsHref?: string }) {
  if (cells.length === 0 && !patternsHref) return null
  return (
    <section aria-labelledby="weak-cells-title" data-testid="weak-cell-links" className="break-keep" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 0' }}>
      <h2 id="weak-cells-title" style={{ fontSize: 15, fontWeight: 600, color: 'var(--t1)', margin: 0 }}>약한 칸에서 내 오답 기출로</h2>
      <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 8, listStyle: 'none', margin: 0, padding: 0 }}>
        {cells.map((c) => (
          <li key={c.typeId} data-testid="weak-cell" style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '8px 12px', border: '1px solid var(--bd)', borderRadius: 10, background: 'var(--bg2)' }}>
            <Link href={c.href} className={FOCUS} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, color: 'var(--t1)', textDecoration: 'none' }}>
              <Crosshair size={14} aria-hidden="true" />
              <span style={{ fontWeight: 600 }}>{name(c.typeId)}</span>
              <span style={{ color: 'var(--t2)', fontSize: 13 }}>{c.answered}문항 중 {c.correct} 맞음 · 다시 볼 오답 {c.wrongWithScreen}개</span>
            </Link>
            {c.items.length > 0 && (
              <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {c.items.map((it) => (
                  <Link key={it.href} href={it.href} data-testid="weak-cell-item" className={FOCUS} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 10px', color: 'var(--t1)', textDecoration: 'underline', textUnderlineOffset: 3, fontSize: 14 }}>
                    {it.label} 다시 보기
                  </Link>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
      {patternsHref && <Link href={patternsHref} className={FOCUS} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, color: 'var(--t1)', textDecoration: 'underline', alignSelf: 'flex-start' }}>내 오답 패턴 보기</Link>}
    </section>
  )
}
