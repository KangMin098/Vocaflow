// apps/web/src/components/library/browse/BookShelfRail.tsx
//
// 가로 스크롤 도서 셸프 (이어서 학습 · 지금 딱 맞아요 · 인기). BookGridCard 를 고정폭
// 컬럼으로 감싸 OTT 스타일 rail 구성. 비면 BooksExplorer 가 렌더 자체를 생략.

'use client'

import { useEffect, useId, useRef, useState } from 'react'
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
  onBrowse?: () => void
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
  onBrowse,
}: Props) {
  const rail = useRef<HTMLDivElement>(null)
  const railId = useId()
  const [edges, setEdges] = useState({ previous: false, next: false })
  useEffect(() => {
    const element = rail.current
    if (!element) return
    const update = () => setEdges({ previous: element.scrollLeft > 2, next: element.scrollLeft + element.clientWidth < element.scrollWidth - 2 })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    element.addEventListener('scroll', update, { passive: true })
    return () => { observer.disconnect(); element.removeEventListener('scroll', update) }
  }, [books])

  function move(direction: -1 | 1) {
    const element = rail.current
    const first = element?.firstElementChild as HTMLElement | null
    if (!element || !first) return
    const stride = first.offsetWidth + parseFloat(getComputedStyle(element).columnGap || '0')
    const count = Math.max(1, Math.floor(element.clientWidth / stride))
    element.scrollBy({ left: direction * count * stride, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  if (books.length === 0) return null

  return (
    <section className="book-shelf-rail flex flex-col gap-3" aria-label={title} data-format={books.every(book => book.is_picture_book) ? 'landscape' : 'portrait'}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="inline-flex items-center gap-2 font-display text-[15px] font-[700] text-[var(--t1)]">
          {icon && (
            <span style={{ color: accent }} aria-hidden>
              {icon}
            </span>
          )}
          {title}
        </h2>
        {onBrowse && <button type="button" className="book-shelf-rail__browse" aria-label={`${title} 전체 보기`} onClick={onBrowse}><ChevronRight size={22} aria-hidden /></button>}
        {hint && <span className="break-keep font-body text-[11.5px] text-[var(--t2)]">{hint}</span>}
      </div>

      <div className="book-shelf-rail__viewport">
      <div ref={rail} id={railId}
        className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]"
        role="list"
        tabIndex={0} aria-label={`${title} 도서 목록`}
        onKeyDown={event => {
          if (event.target !== event.currentTarget || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
          event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1)
        }}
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
      {([-1, 1] as const).map(direction => <button key={direction} type="button"
        className={`book-shelf-rail__arrow book-shelf-rail__arrow--${direction === -1 ? 'previous' : 'next'}`}
        aria-label={`${title} ${direction === -1 ? '이전' : '다음'} 도서 보기`}
        aria-controls={railId} disabled={direction === -1 ? !edges.previous : !edges.next}
        onClick={() => move(direction)}>
        {direction === -1 ? <ChevronLeft size={32} aria-hidden /> : <ChevronRight size={32} aria-hidden />}
      </button>)}
      </div>
    </section>
  )
}
