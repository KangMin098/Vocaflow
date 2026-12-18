// apps/web/src/components/kids/guide/GuideHomeShelf.tsx
'use client'
// 홈: 이끎이 붙은 오늘의 책 입구 + 내 책장(읽은 책 표지) + 우편 자리의 잇기 카드(「해 봤어요」). 이끎 책이 없으면 아무것도 그리지 않는다.
// 읽은 책 판정은 우편이 아니라 책 읽기 기록(readBooks — 끝까지 읽은 읽기)에서 한다(N2). 책장에서 다시 열면 열기·짚기 없이 읽기와 받아쓰기만.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { BookOpen, Compass, Ear, FileText, Highlighter, Library, Mic, Play, Text, X } from 'lucide-react'
import type { RereadBook } from '@/lib/play-content/book-reads'
import { flatArt } from '@/lib/play-content/flat-art'
import { shelfListeningPlace } from './useListeningPlace'
import { firstMarkedPage } from './ReaderHighlights'
import { readerModes, type ShelfMode } from './reader-modes'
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

export interface GuideMailView { bookId: string; readAt: string; title: string; en: string; pipKo: string; done: boolean; reply?: string | null }
export interface GuideHomeActions extends GuideFlowActions {
  rereads?: () => Promise<RereadBook[]>
  books: () => Promise<GuideBook[]>
  mail: () => Promise<GuideMailView[]>
  /** 끝까지 읽은 책 id(최근부터) — 책 읽기 기록에서 */
  readBooks: () => Promise<string[]>
  linkDone: (bookId: string, readAt: string) => Promise<unknown>
}

/** 홈 우편 자리에 보이는 카드 수 */
export const GUIDE_MAIL_SHOWN = 7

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

function RereadDialog({ book, childId, close, shelfMode }: { shelfMode?: ShelfMode; book: RereadBook; childId: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={dialog} className="kids-today-book play-guide-flow" aria-label={book.title} onCancel={close}
    style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', border: 0, margin: 0 }}>
    <button type="button" className="play-guide-close" aria-label="책 닫기" onClick={close}><X size={32} /></button>
    <TodayBookReader reread shelfMode={shelfMode} book={book} childId={childId} onFinish={close} />
  </dialog>
}

export function GuideHomeShelf({ childId, actions, readVersion = 0 }: { childId: string; actions: GuideHomeActions; readVersion?: number }) {
  const [filter, setFilter] = useState<Exclude<ShelfMode, 'resume'>>()
  const [launchMode, setLaunchMode] = useState<ShelfMode>()
  const shelfId = useId()
  const opener = useRef<HTMLButtonElement | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const [past, setPast] = useState<RereadBook[]>([])
  const [reading, setReading] = useState<RereadBook | null>(null)
  useEffect(() => {
    let active = true
    const load = () => {
      void actions.rereads?.().then(items => { if (active) setPast(items) }).catch(() => undefined)
    }
    load()
    window.addEventListener('online', load)
    return () => { active = false; window.removeEventListener('online', load) }
  }, [actions, readVersion])
  const [books, setBooks] = useState<GuideBook[]>([])
  const [mail, setMail] = useState<GuideMailView[]>([])
  const [readIds, setReadIds] = useState<string[]>([])
  const [open, setOpen] = useState<{ book: GuideBook; reread: boolean; explore?: boolean } | null>(null)
  useLayoutEffect(() => {
    if (reading || open || !opener.current) return
    // The native dialog has released focus, and the shortcut may have disappeared.
    if (opener.current.isConnected) opener.current.focus({ preventScroll: true })
    else list.current?.closest('.play-guide-shelf')?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus()
    opener.current = null
  }, [reading, open])
  const [trials, setTrials] = useState<GuideBook[]>([])
  const request = useRef(0)
  const refresh = useCallback(() => {
    const id = ++request.current
    // 서버가 현재 아이에게 허용한 탐험은 읽기 기록과 우편에 의존하지 않는다.
    const catalog = Promise.resolve().then(() => actions.books())
    void catalog.then(items => {
      if (id === request.current) setTrials(items.filter(book => book.exploration))
    }).catch(() => undefined)
    // 기기 보낼 함(오프라인에서 못 보낸 기록)을 먼저 차례대로 보낸 뒤 우편을 읽는다 — 그래야 그 책의 잇기 카드가 바로 보인다.
    const flush = (() => { try { return flushOutbox(localStorage, childId, item => withTimeout(item.kind === 'check' ? actions.check(item.bookId, item.readAt, item.response, item.assisted) : item.kind === 'dictation' ? (actions.dictation ? actions.dictation(item.bookId, item.readAt, item.dictation, item.response, item.replays) : Promise.resolve(null)) : actions.save(item.bookId, item.readAt, item.patch as Parameters<GuideHomeActions['save']>[2]))) } catch { return Promise.resolve(null) } })()
    const flushed = flush.catch(() => null)
    void flushed.then(() => actions.mail()).then(items => {
      if (id === request.current) setMail(items)
    }).catch(() => undefined)
    // 읽기 기록을 못 받았을 때 이미 읽은 책을 새 책으로 제안하지 않는다.
    void Promise.all([catalog, flushed.then(() => actions.readBooks())]).then(([items, ids]) => {
      if (id !== request.current) return
      setBooks(items)
      setReadIds(ids)
    }).catch(() => undefined)
  }, [actions, childId])
  useEffect(() => {
    const pending = request
    refresh()
    window.addEventListener('online', refresh)
    return () => { pending.current++; window.removeEventListener('online', refresh) }
  }, [refresh])
  // B5 내일 책: 오늘 책과 그다음 책의 클립을 받아 해시 대조한 바이트만 기기에 보관한다(연결이 있을 때만 · 이미 보관한 책은 건너뜀).
  useEffect(() => {
    if (typeof caches === 'undefined' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return
    const read = new Set(readIds)
    const hashIndex = voiceHashIndex()
    const verify = { fetch: (src: string) => fetch(src, { credentials: 'omit' }), toUrl: () => '' }
    for (const book of upcomingGuideBooks(books, read)) void verifyAndKeep(book.id, guideBookClips(book), { ...hashIndex, urls: bookVoiceHashes(book.pages) }, verify, { skipIfStored: true }).catch(() => undefined)
  }, [books, readIds])
  const next = nextGuideBook(books, readIds)
  const shelf = shelfBooks(books, readIds)
  const extra = past.filter(item => !shelf.some(book => book.id === item.id))
  const covers = [
    ...extra.map(book => {
      const reader = todayReaderBook(book)
      return { id: book.id, title: book.title, image: flatArt(book.cover), reader,
        allows: readerModes(reader, book.level), launch: () => setReading(book) }
    }),
    ...shelf.map(book => ({ id: book.id, title: book.title, image: book.pages[0]?.image, reader: book,
      allows: readerModes(book, book.guide?.island ?? book.level), launch: () => setOpen({ book, reread: true }) })),
  ]
  const filters = [
    { mode: undefined, label: '책장 전체', Icon: Library, items: covers },
    { mode: 'listen', label: '듣기 가능한 책', Icon: Ear, items: covers.filter(c => c.allows('listen')) },
    { mode: 'echo', label: '따라 읽기 가능한 책', Icon: Mic, items: covers.filter(c => c.allows('echo')) },
    { mode: 'marked', label: '표시한 문장이 있는 책', Icon: Highlighter, items: covers.filter(c => firstMarkedPage(c.reader, childId) >= 0) },
  ] as const
  const active = filters.find(f => f.mode === filter && f.items.length) ?? filters[0]
  if (!open && !reading && !next && !mail.length && !covers.length && !(actions.explore && trials.length)) return null
  return <section className="play-guide-home" aria-label="오늘의 책과 우편">
    {next && <button type="button" className="kids-button play-guide-home-book" data-dev-only={next.devOnly || undefined} onClick={() => setOpen({ book: next, reread: false })}>
      {next.pages[0] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={next.pages[0].image} alt="" />}
      <span><BookOpen size={28} aria-hidden /> <b lang="en">{next.title}</b></span>
    </button>}
    {actions.explore && trials.map(book =>
      <button key={book.id} type="button" className="stem-launch" data-dev-only={book.devOnly || undefined}
        onClick={event => { opener.current = event.currentTarget; setOpen({ book, reread: false, explore: true }) }}>
        {book.pages[0]?.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={book.pages[0].image} alt="" />}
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
      <ul ref={list} aria-label={active.label}>{active.items.map((cover, index) => {
        const listen = cover.allows('listen'), echo = cover.allows('echo')
        const place = active.mode === 'echo' || active.mode === 'marked' ? null : shelfListeningPlace(cover.reader, childId)
        const description = shelfId + '-' + index
        return <li key={cover.id}><button type="button" className="play-guide-shelf-book"
          onClick={event => { opener.current = event.currentTarget; setLaunchMode(active.mode); cover.launch() }}
          aria-label={`${cover.title} ${active.mode === 'marked' ? '표시한 문장 열기' : '다시 읽기'}`} aria-describedby={description}>
          {cover.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={cover.image} alt="" />}
          <b lang="en">{cover.title}</b>
          <span aria-hidden><BookOpen size={20} />{listen && <Ear size={20} />}{echo && <Mic size={20} />}</span>
        </button><span hidden id={description}>{echo ? '듣기와 따라 읽기 가능' : listen ? '듣기 가능' : '책 읽기'}</span>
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
    {reading && <RereadDialog shelfMode={launchMode} book={reading} childId={childId} close={() => setReading(null)} />}
    {open && <GuideBookFlow shelfMode={open.reread ? launchMode : undefined} key={`${open.book.id}-${open.reread}-${open.explore}`} book={open.book} explore={open.explore} reread={open.reread} childId={childId} actions={actions} onClose={() => {
      setOpen(null)
      refresh()
    }} />}
  </section>
}
