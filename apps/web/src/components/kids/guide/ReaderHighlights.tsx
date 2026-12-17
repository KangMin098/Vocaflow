// apps/web/src/components/kids/guide/ReaderHighlights.tsx
'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Highlighter, ListMusic, Search, Speech, Square, Volume2, X } from 'lucide-react'
import { splitSentences } from '@/lib/play-content/sentences'
import type { GuideBook, PlayClip } from './guide-types'

function readIds(key: string | null): Set<string> {
  try {
    const ids: unknown = key && JSON.parse(localStorage.getItem(key) ?? '[]')
    if (Array.isArray(ids)) return new Set(ids.filter(id => typeof id === 'string' && /^\d+-\d+$/.test(id)))
  } catch { /* 기기 보관함을 쓸 수 없으면 현재 읽기에서만 유지 */ }
  return new Set()
}

export function useSentenceMarks(book: GuideBook, childId?: string) {
  const key = childId ? JSON.stringify(['everyen-play-lines:v1', childId, book.id, book.revision]) : null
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
  disabled: boolean
}

export function ReaderHighlights({ book, page, through, marks, rate, play, stop, onHelp, locate, practice, disabled }: Props) {
  const [view, setView] = useState<'page' | 'saved' | null>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const ticket = useRef(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const lines = useMemo(() => book.pages.slice(0, through + 1).flatMap((p, n) => {
    const texts = splitSentences(p.text)
    const voice = p.voice
    const aligned = voice && voice.length === texts.length && voice.every((v, i) => v.text.trim().replace(/\s+/g, ' ') === texts[i])
    return texts.map((text, i) => ({ id: n + '-' + i, page: n, index: i, text, src: aligned ? voice[i].clear?.url : null }))
  }), [book.pages, through])
  const saved = lines.filter(line => marks.ids.has(line.id))
  const normalize = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'")
  const term = normalize(query.trim().replace(/\s+/g, ' '))
  const visible = term ? lines.filter(line => normalize(line.text).includes(term)) : view === 'saved' ? saved : lines.filter(line => line.page === page)
  function cancel() {
    ticket.current++
    stop()
    setActive(null)
    setFailed(false)
  }
  useEffect(() => {
    if (!view) return
    const session = ticket
    dialog.current?.querySelector<HTMLButtonElement>('header [aria-pressed=true]')?.focus()
    const hide = () => { if (document.visibilityState === 'hidden') cancel() }
    document.addEventListener('visibilitychange', hide)
    return () => { session.current++; document.removeEventListener('visibilitychange', hide) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])
  function listen(items: typeof lines) {
    cancel()
    const id = ticket.current
    function advance(i: number) {
      if (ticket.current !== id) return
      const item = items[i]
      if (!item?.src) { setActive(null); return }
      setActive(item.id)
      onHelp?.(item.page, item.text.split(' ')[0])
      play(item.src, { rate, onEnd(ok) {
        if (ticket.current !== id) return
        if (!ok) { setFailed(true); setActive(null); return }
        advance(i + 1)
      } })
    }
    advance(0)
  }
  function close() { cancel(); setQuery(''); dialog.current?.close(); setView(null) }
  useEffect(() => {
    if (active) dialog.current?.querySelector('[data-speaking]')?.scrollIntoView?.({ block: 'nearest' })
  }, [active])
  return <div className="reader-highlights">
    <button type="button" aria-label="문장 표시와 모아 듣기, 문장 찾기" aria-haspopup="dialog" disabled={disabled}
      onClick={() => { cancel(); setQuery(''); setView('page'); dialog.current?.showModal() }}>
      <Highlighter aria-hidden />{saved.length > 0 && saved.length}<Search aria-hidden size={20} />
    </button>
    <dialog ref={dialog} aria-label="표시한 문장" onCancel={e => { e.preventDefault(); e.stopPropagation(); close() }}
      onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }}>
      {view && <>
        <header>
          <button type="button" aria-label="현재 쪽 문장" aria-pressed={!term && view === 'page'} onClick={() => { cancel(); setQuery(''); setView('page') }}><BookOpen aria-hidden />{page + 1}</button>
          <button type="button" aria-label="표시한 문장만 보기" aria-pressed={!term && view === 'saved'} disabled={!saved.length}
            onClick={() => { cancel(); setQuery(''); setView('saved') }}><Highlighter aria-hidden />{saved.length}</button>
          <button type="button" aria-label="문장 목록 닫기" onClick={close}><X aria-hidden /></button>
        </header>
        <label className="reader-find">
          <Search aria-hidden />
          <input type="search" lang="en" aria-label="읽은 쪽에서 문장 찾기" autoComplete="off" spellCheck={false}
            maxLength={100} value={query} onChange={event => { cancel(); setQuery(event.currentTarget.value) }} />
          <output aria-live="polite" aria-label="찾은 문장 수">{visible.length}</output>
        </label>
        {term && !visible.length && <p lang="en">No matches</p>}
        <ol key={term} data-results={!!term || undefined}>{visible.map(line => {
          const start = term ? normalize(line.text).indexOf(term) : -1
          return <li key={line.id} data-speaking={active === line.id || undefined}>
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
              <small aria-hidden><Highlighter size={23} />{line.page + 1} · {line.index + 1}</small><span lang="en">{start < 0 ? line.text : <>
                {line.text.slice(0, start)}<mark>{line.text.slice(start, start + term.length)}</mark>{line.text.slice(start + term.length)}
              </>}</span>
            </button>
            {term && locate && <button type="button" className="reader-found-page" aria-label={`${line.page + 1}쪽 ${line.index + 1}번째 문장 펼치기`}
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
            {line.src && <button type="button" aria-label={`${line.page + 1}쪽 ${line.index + 1}번째 문장 ${active === line.id ? '멈추기' : '듣기'}`}
              onClick={() => active === line.id ? cancel() : listen([line])}>
              {active === line.id ? <Square aria-hidden /> : <Volume2 aria-hidden />}
            </button>}
          </li>
        })}</ol>
        {failed && <p role="alert" lang="en">Audio unavailable</p>}
        {!term && view === 'saved' && saved.length > 1 && saved.every(line => !!line.src) &&
          <button type="button" className="reader-mark-play" aria-label={active ? '모아 듣기 멈추기' : '표시한 문장 이어 듣기'}
            onClick={() => active ? cancel() : listen(saved)}>
            {active ? <Square aria-hidden /> : <ListMusic aria-hidden />}{saved.length}
          </button>}
      </>}
    </dialog>
  </div>
}
