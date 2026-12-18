// apps/web/src/components/kids/guide/ReaderHighlights.tsx
'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Hourglass, VolumeX, Images, BookOpen, Highlighter, ListMusic, Search, Speech, Square, Volume2, X } from 'lucide-react'
import { normalizeSearch as normalize } from './reader-modes'
import { speakingRatio } from './ReaderSettings'
import { echoPauseMs, sentenceWords, splitSentences } from '@/lib/play-content/sentences'
import type { GuideBook, PlayClip } from './guide-types'

function wordsIn(text: string) {
  return [...text.matchAll(/[A-Za-z]+(?:[’'][A-Za-z]+)*/g)]
}

function readIds(key: string | null): Set<string> {
  try {
    const ids: unknown = key && JSON.parse(localStorage.getItem(key) ?? '[]')
    if (Array.isArray(ids)) return new Set(ids.filter(id => typeof id === 'string' && /^\d+-\d+$/.test(id)))
  } catch { /* 기기 보관함을 쓸 수 없으면 현재 읽기에서만 유지 */ }
  return new Set()
}

function markKey(book: GuideBook, childId?: string) {
  return childId ? JSON.stringify(['everyen-play-lines:v1', childId, book.id, book.revision]) : null
}

export function firstMarkedPage(book: GuideBook, childId?: string) {
  const ids = readIds(markKey(book, childId))
  if (!ids.size) return -1
  return book.pages.findIndex((p, n) => splitSentences(p.text).some((_, i) => ids.has(n + '-' + i)))
}

export function useSentenceMarks(book: GuideBook, childId?: string) {
  const key = markKey(book, childId)
  const [stored, setStored] = useState(() => ({ key, ids: readIds(key) }))
  const ids = stored.key === key ? stored.ids : readIds(key)
  function toggle(id: string) {
    const next = new Set(ids)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setStored({ key, ids: next })
    try { if (key) localStorage.setItem(key, JSON.stringify([...next])) } catch { /* 현재 읽기에서만 유지 */ }
  }
  return { ids, toggle }
}

// 짧은 문장 사이에는 표시를 깜박이지 않고, 오래 걸리는 요청만 알린다.
export function useAudioWait(pending: boolean) {
  const [delayed, setDelayed] = useState(false)
  useEffect(() => {
    if (!pending) { setDelayed(false); return }
    const timer = setTimeout(() => setDelayed(true), 400)
    return () => clearTimeout(timer)
  }, [pending])
  return pending && delayed
}

interface Props {
  book: GuideBook
  page: number
  through: number
  marks: ReturnType<typeof useSentenceMarks>
  rate: number
  play: PlayClip
  stop: () => void
  onHelp?: (page: number, word: string) => void
  locate?: (page: number, sentence: number) => void
  practice?: (page: number, sentence: number) => void
  playingAudio?: string | null
  manualTurns: boolean
  extraTime: boolean
  initialSaved?: boolean
  initialQuery?: string
  disabled: boolean
}

export function ReaderHighlights({ book, page, through, marks, rate, play, stop, onHelp, locate, practice, disabled, initialSaved, initialQuery, manualTurns, extraTime, playingAudio }: Props) {
  const [view, setView] = useState<'page' | 'saved' | null>(initialSaved ? 'saved' : initialQuery ? 'page' : null)
  const [query, setQuery] = useState(initialQuery ?? '')
  const [choosing, setChoosing] = useState(false)
  const [exact, setExact] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const picker = useRef<HTMLButtonElement>(null)
  function search(value: string, fromPicture = false) {
    cancel()
    setChoosing(false)
    setExact(fromPicture)
    setQuery(value)
    if (fromPicture) picker.current?.focus()
  }
  const [active, setActive] = useState<{ id: string; position: number; echo: boolean } | null>(null)
  const [turn, setTurn] = useState<{ delay: number; finish: () => void } | null>(null)
  useEffect(() => {
    if (!turn || manualTurns) return
    const timer = setTimeout(turn.finish, turn.delay)
    return () => clearTimeout(timer)
  }, [turn, manualTurns])
  const [failed, setFailed] = useState(false)
  const ticket = useRef(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const lines = useMemo(() => book.pages.slice(0, through + 1).flatMap((p, n) => {
    const texts = splitSentences(p.text)
    const voice = p.voice
    const aligned = voice && voice.length === texts.length && voice.every((v, i) => v.text.trim().replace(/\s+/g, ' ') === texts[i])
    return texts.map((text, i) => ({ id: n + '-' + i, page: n, index: i, text, src: aligned ? voice[i].clear?.url : null, seconds: aligned ? voice[i].clear?.seconds ?? null : null }))
  }), [book.pages, through])
  const saved = lines.filter(line => marks.ids.has(line.id))
  const term = normalize(query.trim().replace(/\s+/g, ' '))
  const pageWords = new Map<string, string>()
  if (choosing) for (const match of wordsIn(book.pages[page].text)) {
    const key = normalize(match[0])
    if (!pageWords.has(key)) pageWords.set(key, match[0])
  }
  const matches = (text: string) => wordsIn(text).filter(m => normalize(m[0]) === term)
  const visible = term ? lines.filter(line => exact ? matches(line.text).length : normalize(line.text).includes(term)) : view === 'saved' ? saved : lines.filter(line => line.page === page)
  const playlist = term ? visible : view === 'saved' ? saved : []
  const waiting = useAudioWait(!!active && !turn && playingAudio === null)
  const playingList = !!active?.position
  function cancel() {
    ticket.current++
    stop()
    setActive(null)
    setTurn(null)
    setFailed(false)
  }
  useEffect(() => {
    if (!view) return
    const session = ticket
    if (!dialog.current?.open) {
      opener.current?.focus()
      dialog.current?.showModal()
    }
    dialog.current?.querySelector<HTMLButtonElement>('header [aria-pressed=true]')?.focus()
    const hide = () => { if (document.visibilityState === 'hidden') cancel() }
    document.addEventListener('visibilitychange', hide)
    return () => { session.current++; document.removeEventListener('visibilitychange', hide) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])
  function listen(items: typeof lines, echo = false) {
    cancel()
    const id = ticket.current
    function advance(i: number) {
      if (ticket.current !== id) return
      const item = items[i]
      if (!item?.src) { setActive(null); return }
      setActive({ id: item.id, echo, position: items.length > 1 ? i + 1 : 0 })
      onHelp?.(item.page, item.text.split(' ')[0])
      play(item.src, { rate, onEnd(ok) {
        if (ticket.current !== id) return
        if (!ok) { setFailed(true); setActive(null); return }
        if (!echo) { advance(i + 1); return }
        let done = false
        setTurn({
          delay: echoPauseMs(item.seconds, sentenceWords(item.text).length, speakingRatio(extraTime)),
          finish() {
            if (done || ticket.current !== id) return
            done = true
            setTurn(null)
            advance(i + 1)
          },
        })
      } })
    }
    advance(0)
  }
  function close() { search(''); dialog.current?.close(); setView(null) }
  useEffect(() => {
    if (active) dialog.current?.querySelector('[data-speaking]')?.scrollIntoView?.({ block: 'nearest' })
  }, [active])
  return <div className="reader-highlights">
    <button ref={opener} type="button" aria-label="문장 표시와 모아 듣기, 문장 찾기" aria-haspopup="dialog" disabled={disabled}
      onClick={() => { search(''); setView('page') }}>
      <Highlighter aria-hidden />{saved.length > 0 && saved.length}<Search aria-hidden size={20} />
    </button>
    <dialog ref={dialog} aria-label="표시한 문장" onCancel={e => { e.preventDefault(); e.stopPropagation(); close() }}
      onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }}>
      {view && <>
        <header>
          <button type="button" aria-label="현재 쪽 문장" aria-pressed={!choosing && !term && view === 'page'} onClick={() => { search(''); setView('page') }}><BookOpen aria-hidden />{page + 1}</button>
          <button type="button" aria-label="표시한 문장만 보기" aria-pressed={!term && view === 'saved'} disabled={!saved.length}
            onClick={() => { search(''); setView('saved') }}><Highlighter aria-hidden />{saved.length}</button>
          <button type="button" aria-label="문장 목록 닫기" onClick={close}><X aria-hidden /></button>
        </header>
        <div className="reader-lookup">
        <button type="button" className="reader-pick-word" aria-label="이 쪽 그림에서 낱말 고르기" aria-pressed={choosing}
          ref={picker} onClick={() => { search(''); setView('page'); setChoosing(!choosing) }}><Images aria-hidden /></button>
        <label className="reader-find">
          <Search aria-hidden />
          <input type="search" lang="en" aria-label="읽은 쪽에서 문장 찾기" autoComplete="off" spellCheck={false}
            maxLength={100} value={query} onChange={event => { search(event.currentTarget.value) }} />
          {!choosing && <output aria-live="polite" aria-label="찾은 문장 수">{visible.length}</output>}
        </label>
        </div>
        {choosing ? <div className="reader-scene-words" role="group" aria-label="이 쪽에 나온 낱말">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={book.pages[page].image} alt={book.pages[page].imageAlt} />
          <div>{Array.from(pageWords, ([key, word]) => <button type="button" key={key} lang="en"
            onClick={() => search(word, true)}>{word}</button>)}</div>
        </div> : <>
        {term && !visible.length && <p lang="en">No matches</p>}
        <ol key={term} data-results={!!term || view === 'saved' || undefined}>{visible.map(line => {
          const start = term ? normalize(line.text).indexOf(term) : -1
          let cursor = 0
          const pieces = exact ? matches(line.text).map(m => {
            const offset = m.index!
            const prefix = line.text.slice(cursor, offset)
            cursor = offset + m[0].length
            return <span key={offset}>{prefix}<mark>{m[0]}</mark></span>
          }) : null
          return <li key={line.id} data-speaking={active?.id === line.id || undefined} aria-busy={waiting && active?.id === line.id || undefined} data-turn={!!turn && active?.id === line.id || undefined}>
            <button type="button" className="reader-mark" aria-pressed={marks.ids.has(line.id)}
              aria-label={`${line.page + 1}쪽 ${line.index + 1}번째 문장 표시 ${line.text}`}
              onClick={() => {
                cancel()
                marks.toggle(line.id)
                if (!term && view === 'saved') {
                  if (saved.length === 1) setView('page')
                  else dialog.current?.querySelector<HTMLButtonElement>('header [aria-pressed=true]')?.focus()
                }
              }}>
              <small aria-hidden><Highlighter size={23} />{line.page + 1} · {line.index + 1}</small><span lang="en">{pieces ? <>{pieces}{line.text.slice(cursor)}</> : start < 0 ? line.text : <>
                {line.text.slice(0, start)}<mark>{line.text.slice(start, start + term.length)}</mark>{line.text.slice(start + term.length)}
              </>}</span>
            </button>
            {(term || view === 'saved') && locate && <button type="button" className="reader-found-page" aria-label={`${line.page + 1}쪽 ${line.index + 1}번째 문장 펼치기`}
              onClick={() => { close(); locate(line.page, line.index) }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img loading="lazy" alt="" src={book.pages[line.page].image} />
              <BookOpen aria-hidden size={20} />
            </button>}
            {(term || view === 'saved') && line.src && practice && <button type="button" className="reader-mark-echo"
              aria-label={`${line.page + 1}쪽 ${line.index + 1}번째 문장 그림과 함께 따라 읽기`}
              onClick={() => { close(); practice(line.page, line.index) }}>
              <Speech aria-hidden />
            </button>}
            {(term || view === 'saved') && !line.src && <span className="reader-mark-missing" role="img"
              aria-label={`${line.page + 1}쪽 ${line.index + 1}번째 문장 소리 없음`}><VolumeX aria-hidden /></span>}
            {line.src && <button type="button" aria-label={`${line.page + 1}쪽 ${line.index + 1}번째 문장 ${active?.id === line.id ? waiting ? '소리 준비 취소' : '멈추기' : '듣기'}`}
              onClick={() => active?.id === line.id ? cancel() : listen([line])}>
              {active?.id === line.id ? waiting ? <><Hourglass size={19} aria-hidden /><Square size={16} aria-hidden /></> : <Square aria-hidden /> : <Volume2 aria-hidden />}
            </button>}
          </li>
        })}</ol>
        </>}
        {failed && <p role="alert" lang="en">Audio unavailable</p>}
        {playlist.length > 1 && playlist.every(line => !!line.src) &&
          <div className="reader-mark-actions">
            <span className="kids-sr" role="status">{turn ? '따라 말할 차례' : waiting ? '소리 준비 중' : ''}</span>
            <button type="button" className="reader-mark-play" aria-label={playingList ? '모아 듣기 멈추기' : term ? '찾은 문장 이어 듣기' : '표시한 문장 이어 듣기'}
              onClick={() => playingList ? cancel() : listen(playlist)}>
              {playingList ? <Square aria-hidden /> : <ListMusic aria-hidden />}
              {playingList ? [active.position, playlist.length].join(' / ') : playlist.length}
            </button>
            {practice && <button type="button" className="reader-mark-echo" data-turn={!!turn || undefined}
              aria-disabled={active?.echo && !turn || undefined}
              aria-label={turn ? '말하기 완료' : active?.echo ? waiting ? '소리 준비 중' : '문장 듣는 중' : term ? '찾은 문장 차례로 따라 말하기' : '표시한 문장 차례로 따라 말하기'}
              onClick={() => { if (turn) turn.finish(); else if (!active?.echo) listen(playlist, true) }}>
              {active?.echo && !turn ? waiting ? <Hourglass aria-hidden /> : <Volume2 aria-hidden /> : <Speech aria-hidden />}{turn && <Check aria-hidden />}
            </button>}
          </div>}
      </>}
    </dialog>
  </div>
}
