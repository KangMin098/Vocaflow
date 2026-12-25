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

/** 섬 이름(아이 화면은 영어, R9) — Play 학습계획의 섬(소리·글자 · 파닉스·낱말 · 문장·이야기)과 같은 묶음. */
const BAND_LABELS: Readonly<Record<PlayBookBand, string>> = { A: 'Sounds & Letters', B: 'Phonics & Words', C: 'Sentences & Stories' }
/** 서가 이름(영어) — 자료의 서가 값(이야기 · 과학·자연 · 세계·사람 · 생활)은 그대로 두고 보이는 이름만 바꾼다. */
const SHELF_LABELS: Readonly<Record<PlayBookShelf, string>> = { '이야기': 'Stories', '과학·자연': 'Science & Nature', '세계·사람': 'World & People', '생활': 'Everyday Life' }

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
      <section className="play-original-reader" lang="en" aria-label={`Reading ${open.title}`}>
        <header className="flex items-center justify-between gap-2">
          <h3 lang="en" className="text-lg font-semibold">{open.title}</h3>
          <button type="button" className="kids-button" aria-label="Close the book" onClick={() => { setOpen(null); setPage(0) }}><X size={32} /></button>
        </header>
        {end ? (
          <div className="space-y-2 break-keep text-sm" role="note" aria-label="Credits">
            <p lang="en">{open.credit}</p>
            {open.changes && <p lang="en">{open.changes}</p>}
            <p>License {open.license}{open.sourceUrl && <> · <a className="underline" href={open.sourceUrl} target="_blank" rel="noopener noreferrer">Original at {open.sourceName}</a></>}</p>
          </div>
        ) : (
          <figure className="space-y-2">
            {/* Archived original illustration of this exact page. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={flatArt(current.image)} alt={`Picture on page ${page + 1}`} className="max-h-[60vh] w-full object-contain" draggable={false} />
            {current.text && <figcaption lang="en" className={open.textInImage ? 'sr-only' : 'text-lg'}>{current.text}</figcaption>}
          </figure>
        )}
        <nav className="flex items-center justify-between gap-2" aria-label="Turn the page">
          <button type="button" className="kids-button" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ArrowLeft size={32} /></button>
          <span aria-live="polite">{end ? 'Credits' : `${page + 1} / ${open.pages.length}`}</span>
          <button type="button" className="kids-button" aria-label="Next page" disabled={end} onClick={() => setPage(page + 1)}><ArrowRight size={32} /></button>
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
    <div className="space-y-3" lang="en">
      {bands.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Pick an island">
          <button type="button" className="kids-button break-keep" aria-pressed={band === null} onClick={() => choose(() => { setBand(null); setShelf(null) })}>All islands</button>
          {bands.map((b) => (
            <button key={b} type="button" className="kids-button break-keep" aria-pressed={band === b} onClick={() => choose(() => { setBand(b); setShelf(null) })}>{BAND_LABELS[b]}</button>
          ))}
        </div>
      )}
      {shelves.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Pick a shelf">
          <button type="button" className="kids-button break-keep" aria-pressed={shelf === null} onClick={() => choose(() => setShelf(null))}>All shelves</button>
          {shelves.map((s) => (
            <button key={s} type="button" className="kids-button break-keep" aria-pressed={shelf === s} onClick={() => choose(() => setShelf(s))}>{SHELF_LABELS[s]}</button>
          ))}
        </div>
      )}
    <div className="kids-library-shelves" role="group" aria-label="Picture books">
      {shown.map((book) => (
        <div className="play-library-entry" key={book.id}>
          <button type="button" className="kids-button kids-library-book" disabled={!canRead} aria-label={`Read ${book.title}`}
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
