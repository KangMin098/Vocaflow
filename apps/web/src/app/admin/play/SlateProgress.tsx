// apps/web/src/app/admin/play/SlateProgress.tsx
import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { hubHref } from '@/lib/play-factory/curation-board'
import { slateProgress, type SlateBook } from '@/lib/play-factory/slate-progress'

async function loadProgress() {
  const db = createAdminClient() as unknown as SupabaseClient
  const rows: ReturnType<typeof slateProgress> = []
  for (let from = 0; ; from += 100) {
    const { data, error } = await db.from('library_books')
      .select('id,title,status,illustrations,slate:curation_metadata->play_slate_p500,bundles:play_book_bundles(book_id,edition_id,revision,status,elements)')
      .not('curation_metadata->play_slate_p500', 'is', null).order('id').range(from, from + 99)
    if (error || !data) throw new Error('도서 조회 실패')
    rows.push(...slateProgress(data as unknown as SlateBook[]))
    if (data.length < 100) return rows
  }
}

export async function SlateProgress() {
  const rows = await loadProgress().catch(() => null)
  if (!rows) return <p role="alert">도서 발행 현황을 읽지 못했습니다. 새로고침해 주세요.</p>
  const groups = [{ label: '전체', books: rows }, { label: '그중 STEM', books: rows.filter(b => b.stem) }]
  const fields = { published: '원서 발행', draft: '초안', review: '검수 대기', approved: '승인', dev: '개발 표시', pages: '쪽글', complete: '전 쪽 낭독', questions: '음성 질문 3개', today: '오늘의 책 후보' } as const
  const started = rows.filter(b => b.pages).sort((a,b) => b.recorded / b.pages - a.recorded / a.pages)
  return <section aria-labelledby="slate-progress" className="my-4 space-y-2 break-keep text-sm">
    <h2 id="slate-progress" className="text-lg font-semibold">도서 발행 현황 · 목표 500권</h2>
    <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-right">
      <caption className="sr-only">활성 선정표의 원문 꾸러미 최신 개정 기준, 단위 권</caption>
      <thead><tr>{['구분', '선정', ...Object.values(fields)].map(name => <th key={name} scope="col" className="p-2">{name}</th>)}</tr></thead>
      <tbody>{groups.map(({ label, books }) => <tr key={label} className="border-t border-[var(--bd)]">
        <th scope="row" className="p-2">{label}</th><td className="p-2">{books.length}</td>
        {(Object.keys(fields) as (keyof typeof fields)[]).map(key => <td key={key} className="p-2">{books.filter(b => b[key]).length}</td>)}
      </tr>)}</tbody>
    </table></div>
    <p>선정표의 최신 원문 꾸러미 기준입니다. 원서 발행과 개발 표시는 Play 승인과 별개입니다. 전 쪽 낭독은 등록된 쪽글마다 음원 주소가 있는지 셉니다.</p>
    <details><summary className="min-h-11 cursor-pointer py-3 focus-visible:outline">쪽글이 있는 책의 낭독과 질문 확인</summary>
      <ul>{started.map(b => <li key={b.id}><Link prefetch={false} className="inline-flex min-h-11 items-center underline focus-visible:outline" href={hubHref('books', { bundle: b.id }, 'play-bundle')}>
        {b.stem && 'STEM · '}{b.title} · 낭독 {b.recorded}/{b.pages}쪽 · {b.questions ? '질문 준비됨' : '질문 필요'}
      </Link></li>)}</ul>
    </details>
  </section>
}
