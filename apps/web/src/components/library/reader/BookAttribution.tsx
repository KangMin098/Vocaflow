// apps/web/src/components/library/reader/BookAttribution.tsx
import { BOOK_LICENSE_URLS, parseBookAttribution } from '@/lib/library/book-attribution'

const link = 'inline-flex min-h-11 items-center break-all px-1 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'

export function BookAttribution({ attribution }: { attribution: unknown }) {
  const notice = parseBookAttribution(attribution)
  if (!notice) return null
  const sources = <ul className="flex flex-wrap gap-x-4">{notice.sources.map((source, index) => <li key={`${index}:${source.url}`}><a className={link} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a></li>)}</ul>
  return <aside aria-label="저작자와 이용허락" className="mx-auto w-full max-w-5xl space-y-1 break-keep border-t border-[var(--bd)] px-5 py-3 text-xs text-[var(--t2)]">
    <p>{notice.credit}</p>
    <p><a className={link} href={BOOK_LICENSE_URLS[notice.license]} target="_blank" rel="noopener noreferrer">원문: {notice.license}</a>
      {notice.illustrationLicense && <a className={link} href={BOOK_LICENSE_URLS[notice.illustrationLicense]} target="_blank" rel="noopener noreferrer">새 삽화: {notice.illustrationLicense}</a>}</p>
    <p>이 판의 변경: {notice.changes}</p>
    {notice.sources.length <= 12 ? sources : <details>
      <summary className="min-h-11 cursor-pointer rounded py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">원문과 장별 출처 {notice.sources.length}개</summary>
      {sources}
    </details>}
  </aside>
}
