// apps/web/src/components/library/browse/BookShelfRail.tsx
//
// 가로 스크롤 도서 셸프 (이어서 학습 · 지금 딱 맞아요 · 인기). BookGridCard 를 고정폭
// 컬럼으로 감싸 OTT 스타일 rail 구성. 비면 BooksExplorer 가 렌더 자체를 생략.

'use client'

import { useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { BookGridCard } from './BookGridCard'
import type { PublishedBook } from '@/lib/library/published-book'

interface Props {
  title: string
  /** Lucide 아이콘 등 */
  icon?: React.ReactNode
  /** 라벨 옆 보조 설명 */
  hint?: string
  accent?: string
  books: PublishedBook[]
  userVLevel: number
  reasonsByBook?: Map<string, string[]>
  onOpen: (book: PublishedBook) => void
}

export function BookShelfRail({
  title,
  icon,
  hint,
  accent = 'var(--p)',
  books,
  userVLevel,
  reasonsByBook,
  onOpen,
}: Props) {
  const rail = useRef<HTMLDivElement>(null)
  if (books.length === 0) return null

  return (
    <section className="book-shelf-rail flex flex-col gap-3" aria-label={title}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="inline-flex items-center gap-2 font-display text-[15px] font-[700] text-[var(--t1)]">
          {icon && (
            <span style={{ color: accent }} aria-hidden>
              {icon}
            </span>
          )}
          {title}
        </h2>
        {hint && <span className="break-keep font-body text-[11.5px] text-[var(--t2)]">{hint}</span>}
        <div className="ml-auto flex gap-1">
          {([-1, 1] as const).map(direction => <button key={direction} type="button"
            aria-label={`${title} ${direction === -1 ? '이전' : '다음'} 도서 보기`}
            onClick={() => rail.current?.scrollBy({ left: direction * rail.current.clientWidth * .85, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[var(--bd)] text-[var(--t1)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">
            {direction === -1 ? <ChevronLeft size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
          </button>)}
        </div>
      </div>

      <div ref={rail}
        className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]"
        role="list"
      >
        {books.map((book) => (
          <div
            key={book.id}
            role="listitem"
            className="book-shelf-rail__item shrink-0 snap-start"
          >
            <BookGridCard
              book={book}
              userVLevel={userVLevel}
              reasons={reasonsByBook?.get(book.id)}
              onOpen={onOpen}
            />
          </div>
        ))}
      </div>
    </section>
  )
}
