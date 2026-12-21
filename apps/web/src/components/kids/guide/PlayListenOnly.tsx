// apps/web/src/components/kids/guide/PlayListenOnly.tsx
'use client'
/**
 * 듣기만(PLAY_METHOD_ALIGNMENT_DESIGN §3.6) — 이미 읽은 책의 이야기 낭독을 이어서 들려준다. 화면은 어두운 바탕에 표지 한 장.
 * 이 기기에 보관한 책만, 새 합성 없음. 잠자리 타이머(15·30분)가 다 되면 멈춘다. 끝까지 들은 책마다 onListened(들은 시간만 기록 — 읽은 책·스스로 근거 아님).
 * 화면이 꺼져도 소리가 이어지는지는 기기에 달렸다 — 미디어 세션 정보를 걸어 두고, 화면은 어둡게 둔다.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Headphones, Moon, Pause, Play, X } from 'lucide-react'
import type { RereadBook } from '@/lib/play-content/book-reads'
import { listenOnlyBooks, storyClips, useListenOnly } from '@/lib/play-device/listen-only'
import { storedBookIds } from '@/lib/play-device/book-store'
import { todayReaderBook } from './TodayBookReader'
import { useBookAudio } from './useBookAudio'

interface Props { books: readonly RereadBook[]; childId: string; minutes: number; onListened: (bookId: string) => void; onClose: () => void }

export function PlayListenOnly({ books, childId, minutes, onListened, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [at, setAt] = useState({ book: 0, clip: 0 })
  const [running, setRunning] = useState(true)
  const [ended, setEnded] = useState(false)
  const book = books[at.book % books.length]
  const reader = useMemo(() => todayReaderBook(book), [book])
  const clips = useMemo(() => storyClips(book), [book])
  const audio = useBookAudio(reader, childId)
  const listened = useRef(onListened)
  useEffect(() => { listened.current = onListened }, [onListened])
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  // 잠자리 타이머 — 다 되면 소리를 멈추고 끝 화면.
  useEffect(() => {
    const timer = window.setTimeout(() => { setRunning(false); setEnded(true) }, minutes * 60000)
    return () => window.clearTimeout(timer)
  }, [minutes])
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return
    navigator.mediaSession.metadata = new MediaMetadata({ title: book.title, artist: 'everyEn Play', artwork: reader.cover ? [{ src: reader.cover }] : [] })
  }, [book, reader.cover])
  // 지금 클립을 틀고, 끝나면 다음 문장 → 책 끝이면 기록하고 다음 책. 재생 실패(보관 어긋남)도 다음으로 넘어간다.
  const { play, stop } = audio
  useEffect(() => {
    if (!running) { stop(); return }
    const src = clips[at.clip]
    if (!src) return
    play(src, { onEnd: () => {
      if (at.clip + 1 < clips.length) setAt({ book: at.book, clip: at.clip + 1 })
      else { listened.current(book.id); setAt({ book: (at.book + 1) % books.length, clip: 0 }) }
    } })
  }, [running, at, clips, book.id, books.length, play, stop])
  function close() { stop(); onClose() }
  return <dialog ref={dialog} className="play-listen-only" aria-label="듣기만" onCancel={close}
    style={{ width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', border: 0, margin: 0, background: '#0d1418', color: '#c9d3d8', display: 'grid', placeItems: 'center' }}>
    <button type="button" className="play-guide-close" aria-label="듣기만 닫기" onClick={close} style={{ position: 'absolute', top: 16, right: 16 }}><X size={32} /></button>
    <div style={{ display: 'grid', gap: 20, justifyItems: 'center', opacity: 0.75 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={reader.cover} alt="" width={320} height={220} style={{ objectFit: 'cover', borderRadius: 12, filter: 'brightness(0.7)' }} />
      <p lang="en" style={{ fontSize: 24, margin: 0 }}>{book.title}</p>
      {ended
        ? <p style={{ fontSize: 24, margin: 0 }}><Moon size={28} aria-hidden /> <span lang="en" aria-hidden="true">Good night</span><span className="kids-sr">타이머가 끝났어요. 잘 자요.</span></p>
        : <button type="button" className="kids-button" aria-label={running ? '잠깐 멈추기' : '다시 듣기'} onClick={() => setRunning(value => !value)} style={{ minWidth: 64, minHeight: 64 }}>
          {running ? <Pause size={32} aria-hidden /> : <Play size={32} aria-hidden />}
        </button>}
    </div>
  </dialog>
}

/**
 * 내 책장의 「듣기만」 단추 — 보호자가 이 기기에서 켰고, 보관된 읽은 책이 있을 때만 보인다.
 * onListened 가 없으면(미리보기) 기록 없이 듣기만 한다.
 */
export function ListenOnlyEntry({ books, childId, onListened }: { books: readonly RereadBook[]; childId: string; onListened?: (bookId: string) => Promise<unknown> }) {
  const [setting] = useListenOnly()
  const [stored, setStored] = useState<ReadonlySet<string> | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!setting.on) return
    let alive = true
    void storedBookIds().then(ids => { if (alive) setStored(ids) })
    return () => { alive = false }
  }, [setting.on, books])
  const playable = useMemo(() => stored ? listenOnlyBooks(books, stored) : [], [books, stored])
  if (!setting.on || !playable.length) return null
  return <>
    <button type="button" className="kids-button shelf-listen-only" aria-label={`듣기만, 읽은 책 ${playable.length}권 이어 듣기, ${setting.minutes}분 뒤 멈춤`} onClick={() => setOpen(true)}>
      <Headphones size={26} aria-hidden /><span lang="en" aria-hidden="true">Just listen</span>
    </button>
    {open && <PlayListenOnly books={playable} childId={childId} minutes={setting.minutes}
      onListened={bookId => { void onListened?.(bookId).catch(() => undefined) }} onClose={() => setOpen(false)} />}
  </>
}
