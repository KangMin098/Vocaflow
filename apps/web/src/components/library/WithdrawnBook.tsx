// apps/web/src/components/library/WithdrawnBook.tsx
// 회수된 도서(WP-A) — 원본은 더 열 수 없지만 학습자 자신의 진도는 남아 있음을 보이고, 다음 행동을 준다.
// 상태는 색이 아니라 「회수됨」 글자 + 아이콘으로 알린다. 링크는 44px 이상 · 보이는 초점.

import Link from 'next/link'
import { Archive } from 'lucide-react'
import { WITHDRAWN_LABEL, type WithdrawnBookSummary } from '@/lib/library/withdrawn'
import type { SimilarBook } from '@/lib/library/withdrawn-queries'

const LINK =
  'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-4 text-[13px] font-[700] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bdf)] break-keep'

export function WithdrawnBadge() {
  return (
    <span
      data-withdrawn-badge
      className="inline-flex items-center gap-1 rounded-[var(--r-sm)] border border-[var(--bd)] px-2 py-1 text-[11px] font-[700] text-[var(--t2)]"
    >
      <Archive size={12} aria-hidden />
      {WITHDRAWN_LABEL}
    </span>
  )
}

export function WithdrawnProgress({ book }: { book: WithdrawnBookSummary }) {
  return (
    <p className="break-keep text-[13px] text-[var(--t2)]">
      내가 읽은 기록은 그대로예요 · 완료 {book.completedChapters}장 · 읽는 중 {book.inProgressChapters}장 · 담은 장 {book.enrolledChapters}장
    </p>
  )
}

/** 내 책장의 회수된 책 한 권 */
export function WithdrawnBookCard({ book }: { book: WithdrawnBookSummary }) {
  return (
    <article
      data-withdrawn-book={book.bookId}
      aria-label={`${book.displayTitle} · ${WITHDRAWN_LABEL}`}
      className="flex h-full flex-col gap-3 rounded-[var(--r-md)] border border-dashed border-[var(--bd)] bg-[var(--bg2)] p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 break-keep font-display text-[15px] font-[700] leading-snug text-[var(--t1)]">
          {book.displayTitle}
        </h3>
        <WithdrawnBadge />
      </div>
      <p className="break-keep text-[13px] text-[var(--t2)]">이 책은 더 이상 제공되지 않아 본문을 열 수 없어요.</p>
      <WithdrawnProgress book={book} />
      <div className="mt-auto flex flex-wrap gap-2">
        <Link href={`/my/books/${book.bookId}`} className={LINK}>
          기록 보고 다음 책 고르기
        </Link>
      </div>
    </article>
  )
}

/** 같은 수준 발행 도서 — null 은 「불러오지 못함」, [] 은 「없음」 */
export function SimilarBooks({ books, level }: { books: SimilarBook[] | null; level: string | null }) {
  return (
    <section aria-labelledby="withdrawn-similar" className="flex flex-col gap-2">
      <h3 id="withdrawn-similar" className="break-keep text-[14px] font-[700] text-[var(--t1)]">
        {level ? `비슷한 수준(${level})의 책` : '읽을 수 있는 다른 책'}
      </h3>
      {books === null ? (
        <p data-similar-state="error" className="break-keep text-[13px] text-[var(--t2)]">
          추천 책을 불러오지 못했어요. 서재에서 직접 골라 주세요.
        </p>
      ) : books.length === 0 ? (
        <p data-similar-state="empty" className="break-keep text-[13px] text-[var(--t2)]">
          같은 수준의 책이 아직 없어요.
        </p>
      ) : (
        <ul role="list" className="flex flex-col gap-2">
          {books.map((b) => (
            <li key={b.id}>
              <Link href={`/library/books/${b.id}`} className={`${LINK} w-full justify-between gap-3`}>
                <span className="break-keep">{b.title}</span>
                {b.author && <span className="text-[12px] font-[500] text-[var(--t2)]">{b.author}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/library/books" className={LINK}>
        서재에서 책 찾기
      </Link>
    </section>
  )
}

/** /my/books/[id] — 회수된 책 안내(404 대신) */
export function WithdrawnBookNotice({
  book,
  similar,
}: {
  book: WithdrawnBookSummary
  similar: SimilarBook[] | null
}) {
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-col gap-5 px-4 py-8 md:px-6">
      <header role="status" data-withdrawn-notice className="flex flex-col gap-2">
        <WithdrawnBadge />
        <h1 className="break-keep font-editorial text-[24px] font-[700] text-[var(--t1)]">{book.displayTitle}</h1>
        <p className="break-keep text-[14px] text-[var(--t2)]">
          이 책은 제공이 끝나 본문을 더 열 수 없어요. 오류가 아니라 서재에서 회수된 책이에요.
        </p>
        <WithdrawnProgress book={book} />
      </header>
      <nav aria-label="내 기록" className="flex flex-wrap gap-2">
        <Link
          href="/wordvault"
          className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-4 text-[13px] font-[700] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bdf)] break-keep"
        >
          담아 둔 단어 복습하기
        </Link>
        <Link
          href="/my/books"
          className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-4 text-[13px] font-[700] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bdf)] break-keep"
        >
          내 책장으로
        </Link>
      </nav>
      <SimilarBooks books={similar} level={book.cefrLevel} />
    </main>
  )
}
