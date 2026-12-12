// apps/web/src/components/kids/PlayOriginalBooks.tsx
'use client'
// Play 「원작 그림책」 — 도서 파이프라인에서 발행한 StoryWeaver 원작을 그대로 넘겨 본다.
// 원문 글은 바꾸지 않고, 마지막 쪽 뒤에 출처 표기(CC BY)를 보인다. 낭독 음원 없음 · 숙달 기록 없음.
import { flatArt } from '@/lib/play-content/flat-art'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, X } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import type { PlayOriginalBook } from '@/lib/play-content/original-books'

export function PlayOriginalBooks({ books, canRead }: { books: PlayOriginalBook[]; canRead: boolean }) {
  const [open, setOpen] = useState<PlayOriginalBook | null>(null)
  const [page, setPage] = useState(0)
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
            <p>라이선스 {open.license}{open.sourceUrl && <> · <a className="underline" href={open.sourceUrl} target="_blank" rel="noopener noreferrer">StoryWeaver 원작</a></>}</p>
          </div>
        ) : (
          <figure className="space-y-2">
            {/* Archived original illustration of this exact page. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={flatArt(current.image)} alt={`${page + 1}쪽 그림`} className="max-h-[60vh] w-full object-contain" draggable={false} />
            {current.text && <figcaption lang="en" className="text-lg">{current.text}</figcaption>}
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
  return (
    <div className="kids-library-shelves" role="group" aria-label="원작 그림책">
      {books.map((book) => (
        <div className="play-library-entry" key={book.id}>
          <button type="button" className="kids-button kids-library-book" disabled={!canRead} aria-label={`원작 그림책 ${book.title} 읽기`}
            onClick={() => { setOpen(book); setPage(0); track({ name: 'kids_action', props: { action: 'story_select', activity: 'book' } }) }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={flatArt(book.pages[0].image)} alt="" draggable={false} />
            <BookOpen size={30} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  )
}
