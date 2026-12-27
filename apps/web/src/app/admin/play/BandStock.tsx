// apps/web/src/app/admin/play/BandStock.tsx
// 구간별 재고 — 네 구간(가·나·다·라)의 아이에게 열리는 책 수(조건 넷), 최소값과의 차이, 단계별 분포, 가장 모자란 구간의 다음 후보 스무 권.
import Link from 'next/link'
import { bandStock, BANDS, CONDITIONS, CONDITION_KO, devOpenCountByGroup, devOpenOf } from '@/lib/play-factory/band-stock'
import { loadStockBooks } from '@/lib/play-factory/band-stock-server'
import { hubHref } from '@/lib/play-factory/curation-board'

export async function BandStock() {
  const books = await loadStockBooks().catch(() => null)
  if (!books) return <p role="alert">구간별 재고를 읽지 못했습니다. 새로고침해 주세요.</p>
  const s = bandStock(books)
  const focus = BANDS.find((d) => d.key === s.focus)!
  const ga = devOpenCountByGroup(devOpenOf(books), '가')
  return (
    <section aria-labelledby="band-stock" className="my-4 space-y-3 break-keep text-sm">
      <p className="text-base font-semibold" aria-live="polite">
        구간 가(섬 1) · 오늘 열 수 있는 것: 읽어 줄 책 {ga.readAloud}권 · 그림 산책 {ga.walk}권 <span className="font-normal">(개발 관문 통과 · 개발 발행 기준)</span>
      </p>
      <h2 id="band-stock" className="text-lg font-semibold">구간별 재고 · 아이에게 열리는 책</h2>
      <p>조건 넷을 모두 채운 책만 셉니다: {CONDITIONS.map((c) => CONDITION_KO[c]).join(' · ')}. 낭독은 또렷한 벌이 모든 문장에 있어야 합니다(이야기 벌은 열린 뒤 채움). 쓰임 판정은 운영에서 사용자 확정만, 개발에서는 확정 또는 서로 다른 AI 둘의 일치를 셉니다. 한 책이 섬 구간과 열린 바다에 함께 셀 수 있습니다. 꾸러미 {s.books}권 기준.</p>
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-right">
          <caption className="sr-only">구간마다 운영에서 열림, 개발에서 열림, 초안 권수와 최소값과의 차이</caption>
          <thead>
            <tr>
              <th scope="col" className="p-2 text-left">구간</th>
              <th scope="col" className="p-2">최소</th>
              <th scope="col" className="p-2">읽어 줄 책 · 운영에서 열림</th>
              <th scope="col" className="p-2">개발에서 열림</th>
              <th scope="col" className="p-2">초안</th>
              <th scope="col" className="p-2">그림 산책(운영 · 개발 · 전체)</th>
              <th scope="col" className="p-2">모자람(운영 · 개발)</th>
              {CONDITIONS.map((c) => <th key={c} scope="col" className="p-2">막힘: {CONDITION_KO[c]}</th>)}
            </tr>
          </thead>
          <tbody>
            {s.rows.map((r) => (
              <tr key={r.def.key} className="border-t border-[var(--bd)]" aria-current={r.def.key === s.focus ? 'true' : undefined}>
                <th scope="row" className="p-2 text-left">{r.def.label}{r.def.key === s.focus ? ' · 지금 채울 구간' : ''}{r.def.key === s.worst && s.worst !== s.focus ? ' · 가장 모자람' : ''}</th>
                <td className="p-2">{r.def.min}{r.def.easyMin ? ` (쉬운 책 ${r.def.easyMin})` : ''}</td>
                <td className="p-2">{r.prod}</td>
                <td className="p-2">{r.dev}</td>
                <td className="p-2">{r.draft}</td>
                <td className="p-2">{r.walk.prod} · {r.walk.dev} · {r.walk.total}</td>
                <td className="p-2">{r.gapProd} · {r.gapDev}</td>
                {CONDITIONS.map((c) => <td key={c} className="p-2">{r.blocked[c]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 focus-visible:outline">단계별 분포(운영 · 개발 · 초안)</summary>
        <ul className="space-y-1">
          {s.rows.map((r) => (
            <li key={r.def.key}>
              <span className="font-medium">{r.def.label}</span>:{' '}
              {r.byLevel.length === 0 ? '책 없음' : r.byLevel.map((l) => `${r.def.key === 'ra_sea' ? (l.level ? `${l.level}단계` : '단계 모름') : l.level ? `섬 ${l.level}` : '섬 모름'} ${l.prod}·${l.dev}·${l.draft}`).join(' / ')}
            </li>
          ))}
        </ul>
      </details>
      <div>
        <h3 className="font-semibold">지금 채울 구간(가 → 나 → 다 → 라 차례): {focus.label} — 다음 후보 {s.candidates.length}권</h3>
        <p>막힌 조건이 적은 책부터, 같으면 또렷한 벌이 남은 문장이 적은 책부터입니다.</p>
        {s.candidates.length === 0 ? <p>이 구간에 꾸러미가 있는 후보가 없습니다 — 원천 확보(입고)가 먼저입니다.</p> : (
          <ol className="list-decimal pl-6">
            {s.candidates.map((c) => (
              <li key={c.bookId}>
                <Link prefetch={false} className="inline-flex min-h-11 items-center underline focus-visible:outline" href={hubHref('books', { bundle: c.bookId }, 'play-bundle')}>{c.title}</Link>
                {' '}· {focus.key === 'ra_sea' ? `${c.level || '모름'}단계` : `섬 ${c.level || '모름'}`} · 막힘 {c.unmet.map((u) => CONDITION_KO[u]).join(', ')}
                {c.narrationLeft != null ? ` · 또렷한 벌 남은 문장 ${c.narrationLeft}` : ' · 낭독 없음'}
                {c.wordCount != null ? ` · ${c.wordCount}낱말` : ''}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
