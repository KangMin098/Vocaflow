// apps/web/src/components/kids/guide/GuideHomeShelf.tsx
'use client'
// 홈: 이끎이 붙은 오늘의 책 입구 + 내 책장(읽은 책 표지) + 우편 자리의 잇기 카드(「해 봤어요」). 이끎 책이 없으면 아무것도 그리지 않는다.
// 읽은 책 판정은 우편이 아니라 책 읽기 기록(readBooks — 끝까지 읽은 읽기)에서 한다(N2). 책장에서 다시 열면 열기·짚기 없이 읽기와 받아쓰기만.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { BookOpen, Compass, Ear, Hourglass, RotateCw, FileText, Highlighter, LayoutGrid, Library, Mic, Play, Search, Text, X } from 'lucide-react'
import type { RereadBook, TodayBookMode } from '@/lib/play-content/book-reads'
import { createPageClock } from '@/lib/play-content/reading-amount'
import { flatArt } from '@/lib/play-content/flat-art'
import { rememberArtRatio } from './ReaderArt'
import { shelfListeningPlace } from './useListeningPlace'
import { firstMarkedPage } from './ReaderHighlights'
import { normalizeSearch, readerModes, shelfMatch, type ShelfFilter, type ShelfMode } from './reader-modes'
import { TodayBookReader, todayReaderBook } from './TodayBookReader'
import { GuideBookFlow, type GuideFlowActions } from './GuideBookFlow'
import { PlayGuideMailCard } from './PlayGuideMailCard'
import type { GuideBook } from './guide-types'
import { verifyAndKeep } from '@/lib/play-device/book-store'
import { voiceHashIndex } from '@/lib/play-content/voice'
import { bookVoiceHashes, guideBookClips, upcomingGuideBooks } from './guide-clips'
import { flushOutbox } from '@/lib/play-content/guide-outbox'

/** 보낼 함 한 건이 응답 없이 멈추면 뒤가 영영 막힌다 — 10초를 넘기면 실패로 셈한다 */
const withTimeout = <T,>(work: Promise<T>, ms = 10000) => Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))])
import './guide.css'
import './guide-flow.css'
import { BookLibrary } from './BookLibrary'
import { ListenOnlyEntry } from './PlayListenOnly'

export interface GuideMailView { bookId: string; readAt: string; title: string; en: string; pipKo: string; done: boolean; reply?: string | null }
export interface GuideHomeActions extends GuideFlowActions {
  rereads?: () => Promise<RereadBook[]>
  books: () => Promise<GuideBook[]>
  mail: () => Promise<GuideMailView[]>
  /** 끝까지 읽은 책 id(최근부터) — 책 읽기 기록에서 */
  readBooks: () => Promise<string[]>
  linkDone: (bookId: string, readAt: string) => Promise<unknown>
  /** 내 책장 다시 읽기를 끝까지 넘겼다(읽은 양 §3.3·§3.4 — 같은 책은 하루 한 번만 센다). 쪽마다 머문 초를 함께 보낸다. */
  rereadDone?: (bookId: string, mode: TodayBookMode, pageSeconds: number[]) => Promise<unknown>
  /** 듣기만(§3.6)으로 한 권을 끝까지 들었다 — 들은 시간만 기록 */
  listened?: (bookId: string) => Promise<unknown>
}

/** 홈 우편 자리에 보이는 카드 수 */
export const GUIDE_MAIL_SHOWN = 7
const EMPTY_BOOKS: GuideBook[] = []
const EMPTY_IDS: string[] = []

/** 아직 끝까지 읽지 않은 첫 이끎 책(읽은 책 = 책 읽기 기록의 끝까지 읽은 책) */
export function nextGuideBook(books: readonly GuideBook[], readIds: readonly string[]): GuideBook | null {
  const read = new Set(readIds)
  return books.find(book => book.guide && !read.has(book.id)) ?? null
}

/** 내 책장: 읽은 책을 최근 읽은 차례로(지금 읽을 수 없는 책은 빠진다) */
export function shelfBooks(books: readonly GuideBook[], readIds: readonly string[]): GuideBook[] {
  const byId = new Map(books.map(book => [book.id, book]))
  return readIds.flatMap(id => byId.get(id) ?? [])
}

function RereadDialog({ book, childId, close, shelfMode, onDone }: { shelfMode?: ShelfMode; book: RereadBook; childId: string; close: () => void; onDone?: (mode: TodayBookMode, pageSeconds: number[]) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  // 읽은 양: 쪽마다 머문 시간(시각은 여기서 주입) · 듣기로 열었거나 도움으로 바꾸면 더 쉬운 방식으로 기록한다(서버가 섬 기본을 넘지 못하게 다시 정한다).
  const [clock] = useState(() => createPageClock(book.pages.length, () => performance.now()))
  const way = useRef<TodayBookMode>(shelfMode === 'listen' ? 'aloud' : 'alone')
  const onPage = useCallback((page: number) => clock.at(page), [clock])
  const onMode = useCallback((mode: TodayBookMode) => { if (mode === 'aloud' || way.current === 'alone') way.current = mode }, [])
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={dialog} className="kids-today-book play-guide-flow" aria-label={book.title} onCancel={close}
    style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', border: 0, margin: 0 }}>
    <button type="button" className="play-guide-close" aria-label="책 닫기" onClick={close}><X size={32} /></button>
    <TodayBookReader reread shelfMode={shelfMode} book={book} childId={childId} onPage={onPage} onMode={onMode} onFinish={() => { onDone?.(way.current, clock.finish()); close() }} />
  </dialog>
}

// 목록마다 최신 요청만 반영한다. 재시도는 조회만 하며 보낼 함을 다시 비우지 않는다.
function useShelfSource<T>(load?: () => Promise<T[]>) {
  const [items, setItems] = useState<T[] | null>(null)
  const [pending, setPending] = useState(false)
  const [retry, setRetry] = useState<'none' | 'failed' | 'retrying'>('none')
  const request = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => { request.current++; clearTimeout(timer.current) }, [load])
  const reload = useCallback((after?: Promise<unknown>) => {
    if (!load) return
    const id = ++request.current
    clearTimeout(timer.current)
    setPending(true)
    setRetry(prev => prev === 'none' ? prev : 'retrying')
    void Promise.resolve(after).then(async () => {
      if (id !== request.current) return
      // 느린 응답은 다시 요청하기 전까지 받아들인다.
      timer.current = setTimeout(() => {
        if (id !== request.current) return
        setItems(null)
        setRetry('failed')
      }, 15000)
      try {
        const rows = await load()
        if (id !== request.current) return
        setItems(rows)
        setRetry('none')
      } catch {
        if (id !== request.current) return
        setItems(null)
        setRetry('failed')
      } finally {
        if (id === request.current) {
          clearTimeout(timer.current)
          setPending(false)
        }
      }
    })
  }, [load])
  return { items, retry, reload, pending }
}

function SentencePreview({ line, term }: { line: string; term: string }) {
  const at = normalizeSearch(line).indexOf(term)
  const end = at + term.length
  const from = at <= 26 ? 0 : at - 22
  const to = end + 34
  return <em className="shelf-preview" lang="en">
    {from > 0 && '…'}{line.slice(from, at)}<mark>{line.slice(at, end)}</mark>{line.slice(end, to)}{to < line.length && '…'}
  </em>
}

export function GuideHomeShelf({ childId, actions, today, readVersion = 0 }: { today?: { book: RereadBook; start: () => void }; childId: string; actions: GuideHomeActions; readVersion?: number }) {
  const [filter, setFilter] = useState<ShelfFilter>()
  const [query, setQuery] = useState('')
  const [grid, setGrid] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const term = normalizeSearch(query.trim().replace(/\s+/g, ' '))
  const [launchMode, setLaunchMode] = useState<ShelfMode>()
  const shelfId = useId()
  const opener = useRef<HTMLButtonElement | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const rereads = useShelfSource(actions.rereads)
  const catalog = useShelfSource(actions.books)
  const history = useShelfSource(actions.readBooks)
  const { reload: reloadPast } = rereads
  const { reload: reloadBooks } = catalog
  const { reload: reloadHistory } = history
  const past = rereads.items ?? []
  const [reading, setReading] = useState<RereadBook | null>(null)
  useEffect(() => {
    const load = () => reloadPast()
    load()
    window.addEventListener('online', load)
    return () => window.removeEventListener('online', load)
  }, [reloadPast, readVersion])
  const [mail, setMail] = useState<GuideMailView[]>([])
  const [open, setOpen] = useState<{ book: GuideBook; reread: boolean; explore?: boolean } | null>(null)
  useLayoutEffect(() => {
    if (reading || open || !opener.current) return
    // The native dialog has released focus, and the shortcut may have disappeared.
    if (opener.current.isConnected) opener.current.focus({ preventScroll: true })
    else list.current?.closest('.play-guide-shelf')?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus()
    opener.current = null
  }, [reading, open])
  const trials = catalog.items?.filter(book => book.exploration) ?? []
  const request = useRef(0)
  const refresh = useCallback(() => {
    const id = ++request.current
    // 서버가 현재 아이에게 허용한 탐험은 읽기 기록과 우편에 의존하지 않는다.
    reloadBooks()
    // 기기 보낼 함(오프라인에서 못 보낸 기록)을 먼저 차례대로 보낸 뒤 우편을 읽는다 — 그래야 그 책의 잇기 카드가 바로 보인다.
    const flush = (() => { try { return flushOutbox(localStorage, childId, item => withTimeout(item.kind === 'check' ? actions.check(item.bookId, item.readAt, item.response, item.assisted) : item.kind === 'dictation' ? (actions.dictation ? actions.dictation(item.bookId, item.readAt, item.dictation, item.response, item.replays) : Promise.resolve(null)) : actions.save(item.bookId, item.readAt, item.patch as Parameters<GuideHomeActions['save']>[2]))) } catch { return Promise.resolve(null) } })()
    const flushed = flush.catch(() => null)
    void flushed.then(() => actions.mail()).then(items => {
      if (id === request.current) setMail(items)
    }).catch(() => undefined)
    reloadHistory(flushed)
  }, [actions, childId, reloadBooks, reloadHistory])
  useEffect(() => {
    const pending = request
    refresh()
    window.addEventListener('online', refresh)
    return () => { pending.current++; window.removeEventListener('online', refresh) }
  }, [refresh])
  // 기록이 없다는 응답과 기록을 확인하지 못한 상태를 구별한다.
  const books = history.items && catalog.items ? catalog.items : EMPTY_BOOKS
  const readIds = history.items ?? EMPTY_IDS
  const checking = catalog.pending || history.pending
  // B5 내일 책: 오늘 책과 그다음 책의 클립을 받아 해시 대조한 바이트만 기기에 보관한다(연결이 있을 때만 · 이미 보관한 책은 건너뜀).
  useEffect(() => {
    if (checking || typeof caches === 'undefined' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return
    const read = new Set(readIds)
    const hashIndex = voiceHashIndex()
    const verify = { fetch: (src: string) => fetch(src, { credentials: 'omit' }), toUrl: () => '' }
    for (const book of upcomingGuideBooks(books, read)) void verifyAndKeep(book.id, guideBookClips(book), { ...hashIndex, urls: bookVoiceHashes(book.pages) }, verify, { skipIfStored: true }).catch(() => undefined)
  }, [books, readIds, checking])
  const next = checking ? null : nextGuideBook(books, readIds)
  const shelf = shelfBooks(books, readIds)
  const extra = past.filter(item => !shelf.some(book => book.id === item.id))
  const covers = [
    ...extra.map(book => {
      const reader = todayReaderBook(book)
      return { id: book.id, title: book.title, image: flatArt(book.cover), reader,
        allows: readerModes(reader, book.level), launch: () => setReading(book) }
    }),
    ...shelf.map(book => ({ id: book.id, title: book.title, image: book.cover || book.pages[0]?.image, reader: book,
      allows: readerModes(book, book.guide?.island ?? book.level), launch: () => setOpen({ book, reread: true }) })),
  ]
  const filters = [
    { mode: undefined, label: '책장 전체', Icon: Library, items: covers },
    { mode: 'listen', label: '듣기 가능한 책', Icon: Ear, items: covers.filter(c => c.allows('listen')) },
    { mode: 'echo', label: '따라 읽기 가능한 책', Icon: Mic, items: covers.filter(c => c.allows('echo')) },
    { mode: 'marked', label: '표시한 문장이 있는 책', Icon: Highlighter, items: covers.filter(c => firstMarkedPage(c.reader, childId) >= 0) },
  ] as const
  const active = filters.find(f => f.mode === filter && f.items.length) ?? filters[0]
  const results = active.items.flatMap(cover => {
    const match = term ? shelfMatch(cover.reader, term) : null
    return !term || match ? [{ cover, match }] : []
  })
  // 이름은 화면에 보이지 않는다 — 어느 책장 출처가 실패했는지 걷기·지원이 단추의 data-failed 로 가린다(17차 #2).
  const sources = [{ name: 'catalog', ...catalog }, { name: 'history', ...history }, { name: 'rereads', ...rereads }]
  const retrying = sources.some(source => source.retry === 'retrying')
  const failed = sources.filter(source => source.retry === 'failed')
  const [moreBooks, setMoreBooks] = useState(false)
  const home = useRef<HTMLElement>(null)
  const restore = useRef(false)
  const showRetry = retrying || failed.length > 0
  useLayoutEffect(() => {
    if (!showRetry && restore.current) {
      restore.current = false
      if (document.activeElement === document.body) home.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    }
  }, [showRetry])
  if (!today && !showRetry && !open && !reading && !next && !mail.length && !covers.length && !(actions.explore && trials.length)) return null
  return <section ref={home} className="play-guide-home" aria-label="오늘의 책과 우편">
    <BookLibrary today={today && { book: todayReaderBook(today.book), start: today.start }} child={childId} busy={!!reading || !!open} books={covers} next={next}
      trials={actions.explore ? trials : []} select={(book, explore) => setOpen({ book, reread: false, explore })}
      setMode={setLaunchMode} />
    {(covers.length > 0 || mail.length > 0 || next || trials.length > 0) && <button type="button" className="guide-more"
      aria-expanded={moreBooks} onClick={() => setMoreBooks(open => !open)}>
      <LayoutGrid aria-hidden />{moreBooks ? 'Close' : 'Reading tools'}
    </button>}
    {showRetry && <button type="button" className="shelf-retry" aria-disabled={retrying} data-failed={failed.map(source => source.name).join(' ') || undefined}
      aria-label={retrying ? '책장 불러오는 중' : '불러오지 못한 책장 다시 시도'}
      onClick={event => {
        if (retrying) return
        event.currentTarget.focus()
        restore.current = true
        failed.forEach(source => source.reload())
      }}>
      <BookOpen size={30} aria-hidden />
      {retrying ? <Hourglass size={26} aria-hidden /> : <RotateCw size={26} aria-hidden />}
    </button>}
    {next && <button type="button" className="kids-button play-guide-home-book" data-dev-only={next.devOnly || undefined} onClick={() => setOpen({ book: next, reread: false })}>
      {next.pages[0] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={next.cover || next.pages[0].image} alt="" onLoad={event => rememberArtRatio(next.cover || next.pages[0].image, event.currentTarget)} />}
      <span><BookOpen size={28} aria-hidden /> <b lang="en">{next.title}</b></span>
    </button>}
    {actions.explore && trials.map(book =>
      <button key={book.id} type="button" className="stem-launch" data-dev-only={book.devOnly || undefined}
        onClick={event => { opener.current = event.currentTarget; setOpen({ book, reread: false, explore: true }) }}>
        {book.pages[0]?.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={book.cover || book.pages[0].image} alt="" onLoad={event => rememberArtRatio(book.cover || book.pages[0].image, event.currentTarget)} />}
        <span lang="en"><small><Compass size={22} aria-hidden /> STEM · Explore</small>{book.title}</span>
      </button>)}
    {covers.length > 0 && <div className="play-guide-shelf" role="group" aria-label="내 책장">
      <div className="shelf-filters" role="group" aria-label="읽는 방식으로 고르기">
        {filters.map(({ mode, Icon, items, label }) => <button type="button" key={label} aria-label={label}
          aria-pressed={active.mode === mode} disabled={!items.length} onClick={() => {
            setFilter(mode)
            if (list.current) list.current.scrollLeft = 0
          }}><Icon aria-hidden size={26} />{items.length}</button>)}
      </div>
      <ListenOnlyEntry books={past} childId={childId} onListened={actions.listened} />
      <div className="shelf-search">
        <label>
          <Search size={24} aria-hidden />
          <input type="search" ref={input} lang="en" placeholder="Title or words" aria-label="책장에서 제목이나 문장 찾기"
            spellCheck={false} autoComplete="off" maxLength={100} value={query}
            onChange={event => setQuery(event.currentTarget.value)} />
          {term && <span role="status" aria-label="찾은 책 수">{results.length}</span>}
        </label>
        {query ? <button type="button" aria-label="책장 검색 지우기" onClick={() => { setQuery(''); input.current?.focus() }}>
          <X aria-hidden />
        </button> : <button type="button" aria-label="책장 펼쳐 보기" aria-pressed={grid} onClick={() => setGrid(!grid)}>
          <LayoutGrid aria-hidden />
        </button>}
      </div>
      {term && !results.length && <p lang="en" role="status">No matches</p>}
      <ul ref={list} aria-label={active.label} data-grid={term ? 'results' : grid || undefined}>{results.map(({ cover, match }, index) => {
        const hit = match?.count ? match : null
        const listen = cover.allows('listen'), echo = cover.allows('echo')
        const place = term || active.mode === 'echo' || active.mode === 'marked' ? null : shelfListeningPlace(cover.reader, childId)
        const description = shelfId + '-' + index
        return <li key={cover.id}><button type="button" className="play-guide-shelf-book"
          onClick={event => {
            opener.current = event.currentTarget
            setLaunchMode(hit ? { query: query.trim(), page: hit.page, mode: active.mode === 'marked' ? undefined : active.mode } : active.mode)
            cover.launch()
          }}
          aria-label={hit ? `${cover.title} 찾은 문장 ${hit.count}개 열기` : `${cover.title} ${active.mode === 'marked' ? '표시한 문장 열기' : '다시 읽기'}`} aria-describedby={description}>
          {cover.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={cover.image} alt="" onLoad={event => rememberArtRatio(cover.image!, event.currentTarget)} />}
          <b lang="en">{cover.title}</b>
          {hit && <SentencePreview line={hit.example} term={term} />}
          {hit && <small className="shelf-match" aria-hidden><Search size={16} />{hit.count}</small>}
          <span aria-hidden><BookOpen size={20} />{listen && <Ear size={20} />}{echo && <Mic size={20} />}</span>
        </button><span hidden id={description}>{hit?.example} {echo ? '듣기와 따라 읽기 가능' : listen ? '듣기 가능' : '책 읽기'}</span>
        {place && <button type="button" className="shelf-resume" aria-label={`${cover.title} 이어 듣기, ${place.page + 1}쪽 ${place.sentence + 1}번째 문장`}
          onClick={event => {
            opener.current = event.currentTarget.closest('li')?.querySelector<HTMLButtonElement>('.play-guide-shelf-book') ?? null
            setLaunchMode('resume')
            cover.launch()
          }}>
          <Play size={19} fill="currentColor" aria-hidden />
          <span><FileText size={17} aria-hidden />{place.page + 1}</span>
          <span><Text size={17} aria-hidden />{place.sentence + 1}</span>
        </button>}
        </li>
      })}</ul>
    </div>}
    {mail.length > 0 && <ul className="play-guide-mail" aria-label="우편">
      {mail.slice(0, GUIDE_MAIL_SHOWN).map(item => <li key={`${item.bookId}-${item.readAt}`}><PlayGuideMailCard title={item.title} en={item.en} pipKo={item.pipKo} done={item.done} reply={item.reply ?? null}
        onDidIt={() => { setMail(list => list.map(m => m === item ? { ...m, done: true } : m)); void actions.linkDone(item.bookId, item.readAt).catch(() => undefined) }} /></li>)}
    </ul>}
    {reading && <RereadDialog shelfMode={launchMode} book={reading} childId={childId} close={() => setReading(null)}
      onDone={actions.rereadDone ? (mode, pageSeconds) => { void actions.rereadDone?.(reading.id, mode, pageSeconds).catch(() => undefined) } : undefined} />}
    {open && <GuideBookFlow shelfMode={open.reread ? launchMode : undefined} key={`${open.book.id}-${open.reread}-${open.explore}`} book={open.book} explore={open.explore} reread={open.reread} childId={childId} actions={actions} onClose={() => {
      setOpen(null)
      refresh()
    }} />}
  </section>
}
