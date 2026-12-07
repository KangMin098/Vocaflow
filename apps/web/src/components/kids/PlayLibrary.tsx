// apps/web/src/components/kids/PlayLibrary.tsx
'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Ear, X } from 'lucide-react'
import type { KidsActivity, KidsBookPosition } from './contracts'
import type { KidsRewardsState } from '@/app/kids/_data/rewards'
import { KidsBookReplay } from './KidsJourney'

export interface PlayLibraryBook {
  courseId: string
  revision: string
  activity: Extract<KidsActivity, { kind: 'book' }>
  onBegin?: (readId: string) => Promise<void | KidsBookPosition>
  onPage?: (readId: string, page: number) => Promise<void | KidsRewardsState>
}

export function PlayLibrary({ books, canRead, play, stop, onClose, audioRecovery }: { books: PlayLibraryBook[]; canRead: boolean; play: (src: string) => void; stop: () => void; onClose: () => void; audioRecovery?: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState<PlayLibraryBook | null>(null)
  const [failedCovers, setFailedCovers] = useState<string[]>([])
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  return <>
    <dialog ref={dialog} className="kids-library-dialog" aria-label="그림책 도서관" onCancel={onClose}>
      <header className="kids-library-header"><BookOpen size={42} aria-hidden="true" /><button type="button" className="kids-button" aria-label="도서관 닫기" onClick={onClose}><X size={36} /></button></header>
      <div className="kids-library-shelves" role="group" aria-label="다시 만나는 그림책">{books.map(book => <button type="button" key={`${book.courseId}:${book.revision}`} className="kids-button kids-library-book" disabled={!canRead} aria-label={`${book.activity.pages[0].imageAlt} 그림책 읽기`} onClick={() => { stop(); setSelected(book); play(book.activity.instructionAudio) }}>
        {!failedCovers.includes(book.courseId) ? <>
          {/* The published page artwork identifies this exact book, not decorative stock art. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={book.activity.pages[0].image} alt="" draggable={false} onError={() => setFailedCovers(previous => [...new Set([...previous, book.courseId])])} />
        </> : <BookOpen size={72} />}
        <Ear size={30} aria-hidden="true" />
      </button>)}</div>
      {!selected && audioRecovery}
    </dialog>
    {selected && <KidsBookReplay key={`${selected.courseId}:${selected.revision}`} activity={selected.activity} play={play} stopAudio={stop} onClose={() => { stop(); setSelected(null) }} onBookBegin={selected.onBegin} onBookPage={selected.onPage ? async (readId, page) => { await selected.onPage!(readId, page) } : undefined} audioRecovery={audioRecovery} />}
  </>
}
