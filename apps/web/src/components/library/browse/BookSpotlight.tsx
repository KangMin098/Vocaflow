// apps/web/src/components/library/browse/BookSpotlight.tsx

'use client'

import Image from 'next/image'
import Link from 'next/link'
import { CirclePlay, Info } from 'lucide-react'

import type { PublishedBook } from '@/lib/library/published-book'
import { resolveBookCoverImageUrl } from '@/lib/library/generated-book-covers'

export function BookSpotlight({ book, onOpen }: { book: PublishedBook; onOpen: (book: PublishedBook) => void }) {
  const cover = resolveBookCoverImageUrl(book)
  const level = book.cefr_band ?? book.cefr_level ?? (book.book_v_level != null ? `V${book.book_v_level}` : null)

  return (
    <section className="book-spotlight" aria-label="오늘의 추천 도서" data-book-id={book.id}>
      {cover ? <Image src={cover} alt="" fill priority sizes="(max-width: 1024px) 100vw, 1100px" className="book-spotlight__image" /> : null}
      <div className="book-spotlight__shade" aria-hidden />
      <div className="book-spotlight__copy">
        <p className="book-spotlight__eyebrow">VOCAB FLOW · 오늘의 책</p>
        <h2>{book.title}</h2>
        {book.author && <p className="book-spotlight__byline">{book.author}</p>}
        <p className="book-spotlight__meta">
          {[level, book.genre_norm, book.chapter_count != null ? `${book.chapter_count}개 챕터` : null]
            .filter(Boolean).join(' · ')}
        </p>
        <p className="book-spotlight__description">
          {book.synopsis_ko ?? book.learning_value ?? '지금 읽을 책을 고르고, 첫 장부터 영어 원서를 시작해 보세요.'}
        </p>
        <div className="book-spotlight__actions">
          <Link href={book.cta_href ?? `/library/books/${book.id}`} className="book-spotlight__read">
            <CirclePlay size={20} fill="currentColor" aria-hidden />
            {book.cta_label ?? '읽기 시작'}
          </Link>
          <button type="button" onClick={() => onOpen(book)} className="book-spotlight__info">
            <Info size={19} aria-hidden />
            상세 정보
          </button>
        </div>
      </div>
      <span className="book-spotlight__edge" aria-hidden />
    </section>
  )
}
