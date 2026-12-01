// apps/web/src/components/library/browse/BookSpotlight.tsx

'use client'

import Image from 'next/image'
import Link from 'next/link'
import { BookOpen, ArrowUpRight } from 'lucide-react'
import type { CSSProperties } from 'react'

import type { PublishedBook } from '@/lib/library/published-book'
import { resolveBookCoverImageUrl } from '@/lib/library/generated-book-covers'
import { bookCover } from '@/lib/library/book-cover'
import { formatReadingTime } from '@/lib/library/reading-time'

export function BookSpotlight({ book, onOpen }: { book: PublishedBook; onOpen: (book: PublishedBook) => void }) {
  const cover = resolveBookCoverImageUrl(book)
  const palette = bookCover({ title: book.title, bookVLevel: book.book_v_level, coverFrom: book.cover_from, coverTo: book.cover_to })
  const level = book.cefr_band ?? book.cefr_level

  return (
    <section className={`book-spotlight${cover ? ' book-spotlight--image' : ''}`} aria-label="오늘의 추천 도서" data-book-id={book.id}
      style={{ '--book-cover-from': palette.from, '--book-cover-to': palette.to } as CSSProperties}>
      <div className="book-spotlight__art" aria-hidden>
        {cover ? <>
          <Image src={cover} alt="" fill priority sizes="100vw" className="book-spotlight__backdrop" />
          <div className="book-spotlight__cover"><Image src={cover} alt="" fill priority sizes="(max-width: 700px) 65vw, 420px" /></div>
        </> : <div className="book-spotlight__fallback">{book.title}</div>}
      </div>
      <div className="book-spotlight__copy">
        <p className="book-spotlight__eyebrow"><BookOpen size={16} aria-hidden /> 오늘, 이 책</p>
        <h2>{book.title}</h2>
        {book.author && <p className="book-spotlight__byline">{book.author}</p>}
        <p className="book-spotlight__meta">
          {[book.genre_norm, level, formatReadingTime(book.reading_minutes)]
            .filter(Boolean).join(' · ')}
        </p>
        <p className="book-spotlight__description">
          {book.synopsis_ko ?? book.learning_value ?? '첫 장을 미리 읽고, 나에게 맞는 영어 원서를 만나보세요.'}
        </p>
        <div className="book-spotlight__actions">
          <button type="button" onClick={() => onOpen(book)} className="book-spotlight__primary">
            책 살펴보기
          </button>
          <Link href={book.cta_href ?? `/library/books/${book.id}`} className="book-spotlight__secondary">
            {book.enrollment_state === 'in_progress' ? '이어서 학습' : '도서 페이지'} <ArrowUpRight size={16} aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  )
}
