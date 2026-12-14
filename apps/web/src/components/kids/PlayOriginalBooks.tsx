// apps/web/src/components/kids/PlayOriginalBooks.tsx
'use client'
// Play 「원작 그림책」 — 도서 파이프라인에서 발행한 원작 그림책(StoryWeaver · Let's Read · African Storybook ·
// GDL · Book Dash)을 그대로 넘겨 본다. 섬(밴드)·서가로 고르고, 원문 글은 바꾸지 않으며 마지막 쪽 뒤에
// 출처 표기(CC BY)를 보인다. 낭독 음원 없음 · 숙달 기록 없음(고르기·넘기기는 숙달 근거가 아니다).
import { flatArt } from '@/lib/play-content/flat-art'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, X } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import { PLAY_BOOK_BANDS, PLAY_BOOK_SHELVES, type PlayBookBand, type PlayBookShelf, type PlayOriginalBook } from '@/lib/play-content/original-books'

/** 섬 이름 — Play 학습계획의 섬과 같은 말. */
const BAND_LABELS: Readonly<Record<PlayBookBand, string>> = { A: '소리·글자 섬', B: '파닉스·낱말 섬', C: '문장·이야기 섬' }

export function PlayOriginalBooks({ books, canRead }: { books: PlayOriginalBook[]; canRead: boolean }) {
  const [open, setOpen] = useState<PlayOriginalBook | null>(null)
  const [page, setPage] = useState(0)
  const [band, setBand] = useState<PlayBookBand | null>(null)
  const [shelf, setShelf] = useState<PlayBookShelf | null>(null)
  if (books.length === 0) return null
  if (open) {
    const end = page >= open.pages.length
    const current = open.pages[Math.min(page, open.pages.length - 1)]
    return (
      <section className="play-original-reader" aria-label={`${open.title} 읽기`}>
        <header className="flex items-center justify-between gap-2">
          <h3 lang="en" className="text-lg font-semibold">{open.title}</h3>
          <button type="button" className="kids-button" aria-label="원작 그림책 닫기" onClick={() => { setOpen(null); setPage(0) }}><X size={32} /></button>
        </header>
        {end ? (
          <div className="space-y-2 break-keep text-sm" role="note" aria-label="출처 표기">
            <p lang="en">{open.credit}</p>
            {open.changes && <p lang="en">{open.changes}</p>}
            <p>라이선스 {open.license}{open.sourceUrl && <> · <a className="underline" href={open.sourceUrl} target="_blank" rel="noopener noreferrer">{open.sourceName} 원작</a></>}</p>
          </div>
        ) : (
          <figure className="space-y-2">
            {/* Archived original illustration of this exact page. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={flatArt(current.image)} alt={`${page + 1}쪽 그림`} className="max-h-[60vh] w-full object-contain" draggable={false} />
            {current.text && <figcaption lang="en" className={open.textInImage ? 'sr-only' : 'text-lg'}>{current.text}</figcaption>}
          </figure>
        )}
        <nav className="flex items-center justify-between gap-2" aria-label="쪽 넘기기">
          <button type="button" className="kids-button" aria-label="앞 쪽" disabled={page === 0} onClick={() => setPage(page - 1)}><ArrowLeft size={32} /></button>
          <span aria-live="polite">{end ? '출처' : `${page + 1} / ${open.pages.length}`}</span>
          <button type="button" className="kids-button" aria-label="다음 쪽" disabled={end} onClick={() => setPage(page + 1)}><ArrowRight size={32} /></button>
        </nav>
      </section>
    )
  }
  const bands = PLAY_BOOK_BANDS.filter((b) => books.some((book) => book.band === b))
  const inBand = band ? books.filter((book) => book.band === band) : books
  const shelves = PLAY_BOOK_SHELVES.filter((s) => inBand.some((book) => book.shelf === s))
  const shown = shelf ? inBand.filter((book) => book.shelf === shelf) : inBand
  const choose = (next: () => void) => { next(); track({ name: 'kids_action', props: { action: 'free_choice_select', activity: 'book' } }) }
  return (
    <div className="space-y-3">
      {bands.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="섬으로 고르기">
          <button type="button" className="kids-button break-keep" aria-pressed={band === null} onClick={() => choose(() => { setBand(null); setShelf(null) })}>모든 섬</button>
          {bands.map((b) => (
            <button key={b} type="button" className="kids-button break-keep" aria-pressed={band === b} onClick={() => choose(() => { setBand(b); setShelf(null) })}>{BAND_LABELS[b]}</button>
          ))}
        </div>
      )}
      {shelves.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="서가로 고르기">
          <button type="button" className="kids-button break-keep" aria-pressed={shelf === null} onClick={() => choose(() => setShelf(null))}>모든 서가</button>
          {shelves.map((s) => (
            <button key={s} type="button" className="kids-button break-keep" aria-pressed={shelf === s} onClick={() => choose(() => setShelf(s))}>{s}</button>
          ))}
        </div>
      )}
    <div className="kids-library-shelves" role="group" aria-label="원작 그림책">
      {shown.map((book) => (
        <div className="play-library-entry" key={book.id}>
          <button type="button" className="kids-button kids-library-book" disabled={!canRead} aria-label={`원작 그림책 ${book.title} 읽기`}
            onClick={() => { setOpen(book); setPage(0); track({ name: 'kids_action', props: { action: 'story_select', activity: 'book' } }) }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={flatArt(book.pages[0].image)} alt="" draggable={false} />
            <BookOpen size={30} aria-hidden="true" />
          </button>
          <p lang="en" className="mt-1 text-center text-sm break-keep">{book.title}</p>
        </div>
      ))}
    </div>
    </div>
  )
}
