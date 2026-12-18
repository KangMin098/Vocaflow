// apps/web/src/components/kids/guide/BookLibrary.tsx
'use client'
import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, ChartNoAxesColumn, Compass, Headphones, Library, Mic, Search, X } from 'lucide-react'
import type { GuideBook, BookReadMode } from './guide-types'
import type { ShelfMode } from './reader-modes'
import { lastPage } from './reading-place'
import { shelfListeningPlace } from './useListeningPlace'
import { firstMarkedPage } from './ReaderHighlights'
import './folio.css'

type Entry = { reader: GuideBook; image?: string; launch: () => void; allows: (mode: BookReadMode) => boolean }
interface Props {
  today?: { book: GuideBook; start: () => void }
  child: string
  busy: boolean
  books: Entry[]
  next: GuideBook | null
  trials: GuideBook[]
  select: (book: GuideBook, explore: boolean) => void
  setMode: (mode: ShelfMode | undefined) => void
}

export function BookLibrary({ today, child, busy, books, next, trials, select, setMode }: Props) {
  const [show, setShow] = useState(false)
  const [progress, setProgress] = useState(false)
  const [id, setId] = useState('')
  const [term, setTerm] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const catalog = new Map<string, GuideBook>()
  if (today) catalog.set(today.book.id, today.book)
  for (const item of books) catalog.set(item.reader.id, item.reader)
  if (next) catalog.set(next.id, next)
  for (const item of trials) catalog.set(item.id, item)
  const current = catalog.get(id)
  const active = show && !busy && catalog.size > 0
  useLayoutEffect(() => {
    if (!active) return
    const el = dialog.current!
    el.showModal()
    const layout = window.matchMedia('(orientation:landscape) and (min-width:960px)')
    const leave = () => { if (!layout.matches) setShow(false) }
    layout.addEventListener('change', leave)
    return () => { layout.removeEventListener('change', leave); el.close() }
  }, [active])
  useLayoutEffect(() => { if (active) heading.current?.focus() }, [active, id, progress])
  if (!catalog.size) return null
  function entry(book: GuideBook) { return books.find(item => item.reader.id === book.id) }
  function cover(book: GuideBook) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt="" src={book.cover || entry(book)?.image || book.pages[0].image} />
  }
  function info(book: GuideBook) {
    const item = entry(book)
    const page = lastPage(item?.reader ?? book, child)
    return <small>{item && 'Finished · '}{page === null ? book.pages.length + ' pages' : 'Last opened · ' + (page + 1) + ' / ' + book.pages.length}</small>
  }
  function actions(book: GuideBook) {
    const item = entry(book)
    const page = lastPage(item?.reader ?? book, child)
    function start(mode?: ShelfMode) {
      if (!item) return
      setMode(mode)
      item.launch()
    }
    return <div className="folio-actions">
      {today?.book.id === book.id && <button onClick={() => { setShow(false); today.start() }}><BookOpen />Today’s book</button>}
      {item && <>
        <button onClick={() => start(page === null ? undefined : { start: page })}><BookOpen />{page === null ? 'Read' : 'Continue'}</button>
        {item.allows('listen') && <button onClick={() => start('listen')}><Headphones />Listen</button>}
        {item.allows('echo') && <button onClick={() => start('echo')}><Mic />Read aloud</button>}
        {shelfListeningPlace(item.reader, child) && <button onClick={() => start('resume')}>Resume audio</button>}
        {firstMarkedPage(item.reader, child) >= 0 && <button onClick={() => start('marked')}>Saved lines</button>}
      </>}
      {next?.id === book.id && <button onClick={() => select(next, false)}><BookOpen />Start story</button>}
      {trials.filter(t => t.id === book.id).map(t => <button key={t.id} onClick={() => select(t, true)}><Compass />STEM</button>)}
    </div>
  }
  const featured = books.find(item => lastPage(item.reader, child) !== null)
  const position = featured && lastPage(featured.reader, child)
  const results = [...catalog.values()].filter(b => b.title.toLowerCase().includes(term.trim().toLowerCase()))
  return <>
    <button type="button" className="folio-launch" onClick={() => { setId(''); setShow(true) }}><Library /> My bookshelf</button>
    {active && <dialog className="folio-library" ref={dialog} onCancel={() => setShow(false)} aria-label="My bookshelf">
      <svg className="folio-hills" aria-hidden="true" viewBox="0 0 1200 150" preserveAspectRatio="none">
        <circle cx="956" cy="91" r="53" fill="#f6ca7d" />
        <path fill="#e7dfc0" d="M0 75Q160 20 381 98T810 80Q1004 43 1200 104V150H0Z" />
        <path fill="#c4d5bf" d="M0 49C240 43 285 166 543 112S869 136 1200 28V150H0Z" />
        <path fill="#89b7a6" d="M0 83Q94 55 276 128T702 139Q980 156 1200 68V150H0Z" />
        <path fill="#477e70" d="M0 114Q80 97 232 150H0ZM939 150Q1048 144 1200 98V150Z" />
        <path fill="none" stroke="#577369" strokeLinecap="round" strokeWidth="3" d="M817 42q8-1 14 6 3-8 12-10m15-16q6 0 10 5 3-6 8-7" />
      </svg>
      <header>{current ? <button aria-label="Back to books" onClick={() => setId('')}><ArrowLeft /></button>
        : <BookOpen className="folio-emblem" aria-hidden />}
        <h1 tabIndex={-1} ref={heading}>{current ? 'Book details' : progress ? 'My reading' : 'My bookshelf'}</h1>
        <nav><button aria-pressed={!progress} onClick={() => { setId(''); setProgress(false) }}><Library />Books</button>
          <button aria-pressed={progress} onClick={() => { setId(''); setProgress(true) }}><ChartNoAxesColumn />Progress</button></nav>
        {!current && <label><Search aria-hidden /><input type="search" aria-label="Search my books" placeholder="Search books" value={term} onChange={e => setTerm(e.target.value)} /></label>}
        <button aria-label="Close library" onClick={() => setShow(false)}><X /></button>
      </header>
      <main>
        {current ? <div className="folio-details"><div>{cover(current)}</div><section>{info(current)}
          <h2>{current.title}</h2>{actions(current)}
          <div className="folio-scenes">{current.pages.slice(0, 3).map((scene, i) =>
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={scene.image} alt={scene.imageAlt} />)}</div></section></div>
          : <>{featured && position != null && !term && <section className="folio-continue">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={featured.reader.pages[position].image} alt="" />
            <div><small>Pick up where you left off</small><h2>{featured.reader.title}</h2>
              <progress value={position + 1} max={featured.reader.pages.length} aria-label="Last opened page" />
              <small>Page {position + 1} of {featured.reader.pages.length}</small></div>
            <button onClick={() => { setMode({ start: position }); featured.launch() }}>Continue</button>
          </section>}
          <div className={progress ? 'folio-log' : 'folio-grid'}>{results.map(book =>
            <article key={book.id}><button onClick={() => setId(book.id)}>{cover(book)}<span>{book.title}{info(book)}{progress && entry(book) && lastPage(entry(book)!.reader, child) !== null &&
                <progress aria-label="Last opened page" value={(lastPage(entry(book)!.reader, child) ?? 0) + 1} max={book.pages.length} />}</span></button>
              {progress && <button className="folio-open" onClick={() => setId(book.id)}>Open</button>}</article>)}
            {!results.length && <p role="status">No matching books</p>}</div></>}
      </main>
    </dialog>}
  </>
}
