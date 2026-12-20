// apps/web/src/components/library/browse/BookSpotlight.tsx
'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PublishedBook } from '@/lib/library/published-book'
import type { BookShowcaseImage } from '@/lib/reader/reviewed-book-illustrations'
import { resolveBookCoverImageUrl } from '@/lib/library/generated-book-covers'
import { formatReadingTime } from '@/lib/library/reading-time'

interface Props {
  books: PublishedBook[]
  recommended: PublishedBook
  artwork: BookShowcaseImage[]
  onOpen: (book: PublishedBook) => void
}

export function BookSpotlight({ books, recommended, artwork, onOpen }: Props) {
  const panel = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [visible, setVisible] = useState(true)
  const illustrated = artwork.map(image => books.find(book => book.id === image.bookId)).filter((book): book is PublishedBook => !!book)
  const featured = [...new Map([recommended, ...illustrated].map(book => [book.id, book])).values()].slice(0, 3)
  const slideCount = featured.length + 1
  const index = Math.min(active, slideCount - 1)
  const book = index > 0 ? featured[index - 1] : null
  const cover = book ? resolveBookCoverImageUrl(book) : null
  const images = artwork.length ? artwork.slice(0, 18) : books.flatMap(book => {
    const src = resolveBookCoverImageUrl(book)
    return src ? [{ bookId: book.id, src, position: 'center' }] : []
  }).slice(0, 18)
  const paused = !playing || hovered || focused || !visible

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(preference.matches)
    update()
    preference.addEventListener('change', update)
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .15 })
    if (panel.current) observer.observe(panel.current)
    return () => { preference.removeEventListener('change', update); observer.disconnect() }
  }, [])

  useEffect(() => {
    if (paused || reduced) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive(value => (value + 1) % slideCount)
    }, 10000)
    return () => window.clearInterval(timer)
  }, [paused, reduced, slideCount])

  function selectSlide(next: number) {
    setActive((next + slideCount) % slideCount)
  }

  return (
    <section ref={panel} className="book-spotlight" aria-label="도서와 삽화 둘러보기" aria-roledescription="캐러셀"
      data-view={book ? 'book' : 'gallery'} data-paused={paused} data-playing={playing}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)} onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}>
      <div className="book-spotlight__mural" aria-hidden>
        {[0, 1, 2].map(row => (
          <div className="book-spotlight__mural-track" key={row}>
            {[0, 1].map(copy => <div className="book-spotlight__mural-group" key={copy}>
              {Array.from({ length: Math.min(6, images.length) }, (_, column) => images[(row * 6 + column) % images.length]).map((image, column) => (
                <div className="book-spotlight__mural-tile" key={`${image.src}-${column}`}>
                  <Image src={image.src} alt="" fill unoptimized={image.src.startsWith('https://')} priority={copy === 0 && row === 1} loading={copy === 0 && row === 1 ? undefined : 'eager'} sizes="(max-width: 700px) 180px, 280px" style={{ objectPosition: image.position }} />
                </div>
              ))}
            </div>)}
          </div>
        ))}
      </div>
      {cover && <div className="book-spotlight__featured-art" key={`art-${book?.id}`} aria-hidden>
        <Image src={cover} alt="" fill sizes="100vw" className="book-spotlight__backdrop" />
        <div className="book-spotlight__cover"><Image src={cover} alt="" fill sizes="(max-width: 700px) 90vw, 55vw" /></div>
      </div>}
      <div className="book-spotlight__scrim" aria-hidden />
      <div className="book-spotlight__copy" key={`copy-${book?.id ?? 'gallery'}`}>
        <p className="book-spotlight__eyebrow">{book ? '이야기 속 한 권' : 'everyEn · BOOKS'}</p>
        <h2>{book ? book.title : <>읽고 싶은 이야기,<br />그 안에서 만나는 영어.</>}</h2>
        {book?.author && <p className="book-spotlight__byline">{book.author}</p>}
        {book && <p className="book-spotlight__meta">{[book.genre_norm, book.cefr_band ?? book.cefr_level, formatReadingTime(book.reading_minutes)].filter(Boolean).join(' · ')}</p>}
        <p className="book-spotlight__description">{book
          ? book.synopsis_ko ?? book.learning_value ?? '첫 장을 미리 읽고, 나에게 맞는 영어 원서를 만나보세요.'
          : '생생한 삽화로 만나는 영어 원서. 마음에 드는 책을 골라, 첫 장부터 읽어보세요.'}</p>
        <div className="book-spotlight__actions">
          {book ? <>
            <button type="button" onClick={() => onOpen(book)} className="book-spotlight__primary">책 살펴보기</button>
            <Link href={book.cta_href ?? `/library/books/${book.id}`} className="book-spotlight__secondary">
              {book.enrollment_state === 'in_progress' ? '이어서 학습' : '도서 페이지'} <ArrowUpRight size={16} aria-hidden />
            </Link>
          </> : <>
            <a href="#browse" className="book-spotlight__primary">도서 둘러보기</a>
            <button type="button" onClick={() => selectSlide(1)} className="book-spotlight__secondary">추천 도서 보기 <ArrowUpRight size={16} aria-hidden /></button>
          </>}
        </div>
      </div>
      <div className="book-spotlight__controls">
        <button type="button" className="book-spotlight__motion" onClick={() => setPlaying(value => !value)}
          aria-label={playing ? '상단 삽화 움직임 일시정지' : '상단 삽화 움직임 재생'} aria-pressed={playing}>
          {playing ? <Pause size={17} aria-hidden /> : <Play size={17} aria-hidden />}
        </button>
        <div className="book-spotlight__pagination" aria-label="추천 화면 선택">
          {Array.from({ length: slideCount }, (_, slide) => <button type="button" key={slide} aria-pressed={index === slide}
            aria-label={slide === 0 ? '삽화 모아보기' : `${featured[slide - 1].title} 추천 보기`} onClick={() => selectSlide(slide)}>
            <span />
            <strong>{slide === 0 ? '삽화 모아보기' : featured[slide - 1].title}</strong>
          </button>)}
        </div>
        <div className="book-spotlight__arrows">
          <button type="button" onClick={() => selectSlide(index - 1)} aria-label="이전 추천 화면"><ChevronLeft size={20} aria-hidden /></button>
          <button type="button" onClick={() => selectSlide(index + 1)} aria-label="다음 추천 화면"><ChevronRight size={20} aria-hidden /></button>
        </div>
      </div>
    </section>
  )
}
