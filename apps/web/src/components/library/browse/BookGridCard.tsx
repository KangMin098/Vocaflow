// apps/web/src/components/library/browse/BookGridCard.tsx
'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Check, Volume2 } from 'lucide-react'
import type { CSSProperties } from 'react'
import { ComicBadge } from '@/components/comic/ComicBadge'
import { bookCover } from '@/lib/library/book-cover'
import { readableLabel } from '@/lib/library/readable-level'
import { resolveBookCoverImageUrl } from '@/lib/library/generated-book-covers'
import { GradientBookCover } from '@/components/library/shared/GradientBookCover'
import { countReadableChapters, judgeIPlusOne } from '@/lib/library/i-plus-one'
import type { PublishedBook } from '@/lib/library/published-book'
import { illustrationLabel } from '@/lib/library/book-illustration-status'

interface Props {
  book: PublishedBook
  userVLevel: number
  reasons?: string[]
  onOpen: (book: PublishedBook) => void
}

export function BookGridCard({ book, userVLevel, reasons = [], onOpen }: Props) {
  const cover = bookCover({ title: book.title, bookVLevel: book.book_v_level, coverFrom: book.cover_from, coverTo: book.cover_to })
  const coverImageUrl = resolveBookCoverImageUrl(book)
  const fit = judgeIPlusOne(book.lexical_coverage, userVLevel, book.is_picture_book)
  const readable = userVLevel > 0 ? countReadableChapters(book.chapter_v_hist, userVLevel) : null
  const level = book.cefr_band ?? book.cefr_level
  const state = book.enrollment_state ?? 'not_enrolled'

  return (
    <article className={`book-title-card${book.is_picture_book ? ' book-title-card--landscape' : ''}`}>
      {/* Ordinary click opens the sheet. Modified click preserves the public detail URL. */}
      <Link href={`/library/books/${book.id}`} className="book-title-card__main"
        aria-label={`${book.title}${book.author ? ` · ${book.author}` : ''} 상세 보기`}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
          event.preventDefault()
          onOpen(book)
        }}>
        <div className={`book-title-card__art${coverImageUrl ? ' book-title-card__art--image' : ''}`} style={{ '--book-cover-from': cover.from, '--book-cover-to': cover.to } as CSSProperties}>
          {coverImageUrl ? <>
            <Image src={coverImageUrl} alt="" fill sizes="200px" className="book-title-card__backdrop" aria-hidden />
            <div className="book-title-card__cover">
              <Image src={coverImageUrl} alt={`${book.title} 표지`} fill sizes="200px" />
            </div>
          </> : <div className="book-title-card__fallback">
            <GradientBookCover title={book.title} author={book.author} textTone={cover.textTone} compact />
          </div>}
          {state === 'completed' && <span className="book-title-card__status"><Check size={13} aria-hidden />완독</span>}
          {state === 'in_progress' && <>
            <span className="book-title-card__status">읽는 중 · {book.progress_pct ?? 0}%</span>
            {/* 진행률을 표지 하단 막대로도 보여 여러 권의 진도를 한눈에 비교한다(숫자 라벨이 함께 있어 색만으로 전달하지 않는다). */}
            <span className="book-title-card__progress" aria-hidden><span style={{ width: `${Math.max(0, Math.min(100, book.progress_pct ?? 0))}%` }} /></span>
          </>}
          {state === 'enrolled' && <span className="book-title-card__status">내 학습</span>}
        </div>
        <div className="book-title-card__copy">
          <h3 data-design-title>{book.title}</h3>
          {book.illustration && <p className="book-title-card__illustration" data-status={book.illustration.status}
            title="독서 화면에 연결된 검수 삽화 기준입니다. 완료는 한 판본의 모든 장에 삽화가 연결되었음을 뜻합니다.">
            {illustrationLabel(book.illustration)}<span>{book.illustration.edition === 'film' ? '영화판 · ' : ''}{book.illustration.chapters}{book.illustration.total != null ? `/${book.illustration.total}` : ''}장{book.illustration.representative ? ' · 대표 장면' : ''}</span>
          </p>}
          <p className="book-title-card__author">{book.author ?? '\u00a0'}</p>
          <p className="book-title-card__metadata" data-book-card-metadata>
            {[level, book.genre_norm ?? (book.readable_from_v != null ? readableLabel(book.readable_from_v) : null)].filter(Boolean).join(' · ')}
            {book.has_audio && <span><Volume2 size={12} aria-hidden />오디오</span>}
            {book.has_comic && <ComicBadge variant="tile" />}
          </p>
          {fit ? <p className="book-title-card__fit book-title-card__fit--pill" data-fit={fit.tier} style={{ color: fit.color }} title={`V${userVLevel} 학습자가 아는 단어 ${fit.coverage}%`}>
            <strong>{fit.label}</strong> · 아는 단어 {fit.coverage}%
            {/* 내용 모션 — 카드가 화면에 들어올 때 아는 단어 비율까지 막대가 찬다(스크롤 타임라인 · CSS 만). 같은 값이 글자로 있어 화면 읽기에서는 숨긴다. */}
            <span className="book-title-card__fit-meter" aria-hidden><span style={{ width: `${Math.max(0, Math.min(100, fit.coverage))}%` }} /></span>
          </p> : readable && readable.count > 0 ? <p className="book-title-card__fit">지금 읽을 수 있는 장 {readable.count}개</p>
            : reasons.length > 0 ? <p className="book-title-card__fit">{reasons[0]}</p> : null}
        </div>
      </Link>
    </article>
  )
}
