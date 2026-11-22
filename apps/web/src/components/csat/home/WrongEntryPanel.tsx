// apps/web/src/components/csat/home/WrongEntryPanel.tsx
//
// B5 「무엇부터」(CSAT_ANALYSIS_V2) — 기출 첫 화면에 **가장 최근 응답지의 오답을 먼저 볼 순서로** 셋까지 놓는다(F 놓침 ⑪:
// 응답지 오답 목록 진입이 /csat/goal → /csat 로 되돌려져 첫 화면에서 끊겼다). 줄마다 문항 화면으로 바로 가고 까닭 한 줄을 붙인다.
// 순서 · 까닭은 서버가 계산한다(lib/csat/patterns/entry-order · entry-server). 정답률 숫자는 싣지 않는다.
import Link from 'next/link'

import t from './today.module.css'

export interface WrongEntryLine {
  no: number
  href: string
  typeName: string
  reason: string
}

export function WrongEntryPanel({ examLabel, lines, total, listHref }: { examLabel: string; lines: readonly WrongEntryLine[]; total: number; listHref: string }) {
  if (lines.length === 0) return null
  return (
    <section className={t.panel} aria-labelledby="wrong-entry-head" data-testid="wrong-entry-panel" data-count={total}>
      <h2 id="wrong-entry-head" className={`${t.heading} break-keep`}>{examLabel} 오답 — 무엇부터</h2>
      <ol className={t.list}>
        {lines.map((l, i) => (
          <li key={l.no} className={t.row} data-first={i === 0}>
            <Link className={t.link} href={l.href} data-testid="wrong-entry-item">
              <span className={t.kind}>{l.typeName}</span>
              <span className={`${t.title} break-keep`}>
                {l.no}번 <span className={t.sub}>· {l.reason}</span>
              </span>
              <span className={t.arrow} aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ol>
      <Link href={listHref} className={`${t.note} break-keep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]`} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, textDecoration: 'underline', textUnderlineOffset: 3 }} data-testid="wrong-entry-all">
        오답 {total}개 전체 순서 보기
      </Link>
    </section>
  )
}
