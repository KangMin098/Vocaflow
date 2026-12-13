// apps/web/src/app/admin/play/PlayBookSources.tsx
//
// Play 그림책 원천 표(서버 컴포넌트) — StoryWeaver 만이 아니라 대표 공개 그림책 원천마다
// 라이선스 · 입고기가 쪽 그림을 저장하는가 · 은행/카탈로그 수 · 입고 경로를 한 표로 본다.
// 수는 조회 때 센다(book-sources-server.ts). 이 표는 읽기만 하고, 주문·입고는 도서 수집 화면이 한다.

import Link from 'next/link'

import { INGEST_LABEL, PLAY_BOOK_SOURCES } from '@/lib/play-factory/book-sources'
import { loadBookSourceCounts, type BookSourceTable } from '@/lib/play-factory/book-sources-server'

const n = (v: number | null) => (v === null ? '—' : v.toLocaleString('ko-KR'))

export async function PlayBookSources() {
  let table: BookSourceTable | null = null
  let error: string | null = null
  try {
    table = await loadBookSourceCounts()
  } catch (e) {
    error = e instanceof Error ? e.message : '원천별 수를 읽지 못했습니다.'
  }
  return <section id="play-sources" aria-labelledby="play-sources-title" className="space-y-2 rounded-lg border border-[var(--bd)] p-4" data-play-book-sources>
    <h2 id="play-sources-title" className="text-lg font-semibold">그림책 원천</h2>
    <p className="text-sm text-[var(--t2)]">Play 판·그림 산책은 「쪽 = 그림 + 글」이 단위라, 입고기가 쪽 그림을 저장하는 원천만 작업대에서 판을 만들 수 있습니다. 주문·입고는 도서 수집 화면에서 하고, 들어온 책은 아래 작업대에 원천과 함께 뜹니다.</p>
    {error ? <p role="alert" className="text-sm">{error} 표의 규칙은 그대로 볼 수 있습니다.</p> : null}
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px] text-left text-sm">
        <thead><tr className="border-b border-[var(--bd)]">
          <th scope="col" className="py-2 pr-3">원천</th><th scope="col" className="py-2 pr-3">라이선스</th><th scope="col" className="py-2 pr-3">입고기</th>
          <th scope="col" className="py-2 pr-3">은행(그림 있음)</th><th scope="col" className="py-2 pr-3">카탈로그(권리 보류·거부)</th><th scope="col" className="py-2">입고 경로 · 메모</th>
        </tr></thead>
        <tbody>{PLAY_BOOK_SOURCES.map(s => {
          const c = table?.[s.id]
          return <tr key={s.id} data-book-source={s.id} data-ingest={s.ingest} className="border-b border-[var(--bd)] align-top">
            <th scope="row" className="py-2 pr-3 font-medium" lang="en">{s.name}</th>
            <td className="py-2 pr-3">{s.license}</td>
            <td className="py-2 pr-3">{INGEST_LABEL[s.ingest]}</td>
            <td className="py-2 pr-3 tabular-nums">{c ? `${n(c.bank)}(${n(c.bankWithPages)})` : '—'}</td>
            <td className="py-2 pr-3 tabular-nums">{c ? `${n(c.catalog)}${c.catalogBlocked ? `(${n(c.catalogBlocked)})` : ''}` : '—'}</td>
            <td className="py-2">
              {s.orderHref ? <Link className="underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" href={s.orderHref}>{s.orderLabel}</Link> : <span>{s.orderLabel}</span>}
              <span className="block text-xs text-[var(--t2)]">{s.note}</span>
            </td>
          </tr>
        })}</tbody>
      </table>
    </div>
  </section>
}
