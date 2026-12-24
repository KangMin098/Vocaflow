// apps/web/src/components/kids/PlayPictureWalk.tsx
'use client'
// 그림 산책(계약 판 10 · 구간 가 책 자리) — 글 없는 그림책을 낭독 없이 넘긴다. 쪽마다 핍의 손이 그림 속 한 가지(낱말 하나)를 가리키고,
// 섬 1~2 낱말이면 낱말 클립을 들려준다(클립이 없으면 가리키기만 — 기기 내장 음성으로 읽지 않는다).
// 기록: play_book_reads 에 쓰지 않는다(읽은 책·읽은 낱말·들은 시간 밖). 끝까지 넘기면 이 기기의 「본 책」에만 남긴다.
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Check, ChevronLeft, ChevronRight, Footprints, Pointer, Volume2, X } from 'lucide-react'
import { pickPictureWalk, type PictureWalkBook } from '@/lib/play-content/picture-walk'
import { markWalkSeen, readWalkSeen, walkSeenOf } from '@/lib/play-device/walk-seen'
import { createPortal } from 'react-dom'
import { usePlayArt } from '@/lib/play-device/art-mode'
import { PapercutRoot } from './papercut/PapercutRoot'
import { ClosedBook } from './papercut/art'
import './picture-walk.css'
import './papercut/paper-today-flow.css'

export function PlayPictureWalk({ walks, childId = null, now = () => new Date(), onDone }: { walks: readonly PictureWalkBook[]; childId?: string | null; now?: () => Date; onDone?: (bookId: string) => void }) {
  // 기기 기록으로 고르므로 화면에 붙은 뒤에 정한다(서버 그림과 어긋나지 않게).
  const [book, setBook] = useState<PictureWalkBook | null>(null)
  const [open, setOpen] = useState(false)
  const paper = usePlayArt() === 'papercut'
  const [page, setPage] = useState(0)
  const audio = useRef<HTMLAudioElement | null>(null)
  // 하루 한 권은 아이별(10차) — 형제가 본 책은 세지 않는다. 아이를 모르는 옛 줄은 함께 본다.
  useEffect(() => { setBook(pickPictureWalk(walks, childId ? walkSeenOf(readWalkSeen(), childId, true) : readWalkSeen(), now())) }, [walks, childId]) // eslint-disable-line react-hooks/exhaustive-deps -- now 는 주입 시계(바뀌어도 다시 고르지 않는다)
  const current = book && open ? book.pages[page] : null
  const say = (src: string | null) => {
    audio.current?.pause()
    if (!src) return
    const next = new Audio(src)
    audio.current = next
    next.play().catch(() => { /* 재생 막힘 — 가리키기만 */ })
  }
  useEffect(() => { if (current) say(current.sound) }, [current]) // eslint-disable-line react-hooks/exhaustive-deps -- 쪽이 바뀔 때만
  useEffect(() => () => audio.current?.pause(), [])
  if (!book) return null
  const last = page === book.pages.length - 1
  const close = () => { audio.current?.pause(); setOpen(false); setPage(0) }
  const finish = () => {
    markWalkSeen(book.id, now().toISOString(), { title: book.title, cover: book.cover, childId })
    close()
    setBook(null)
    onDone?.(book.id)
  }

  if (!open && paper) return <button type="button" className="pc-touch pt-entry" data-destination="picture-walk" aria-label={`그림 산책 ${book.title} 보기`} onClick={() => setOpen(true)}>
    <span className="pt-entry-cover" aria-hidden="true"><Image src={book.cover} alt="" width={160} height={100} unoptimized /></span>
    <span className="pt-entry-book" aria-hidden="true"><ClosedBook /></span>
    <span className="pt-entry-tag" lang="en" aria-hidden="true">Picture walk</span>
  </button>

  if (!open) return <button type="button" className="kids-button kids-complete-choice" data-destination="picture-walk" aria-label={`그림 산책 ${book.title} 보기`} onClick={() => setOpen(true)}>
    <span className="kids-complete-book-cover" aria-hidden="true"><Image src={book.cover} alt="" width={160} height={100} unoptimized /><Footprints size={40} /></span>
    <span className="break-keep" lang="en">Picture walk</span>
  </button>

  const walk = <section className="kids-today-book play-guide-flow picture-walk" role="dialog" aria-modal="true" aria-label={`그림 산책 ${book.title}`} data-page={page + 1}>
    <button type="button" className="play-guide-close" aria-label="그림 산책 닫기" onClick={close}><X size={32} /></button>
    {current && <figure className="picture-walk-page">
      <Image src={current.image} alt={current.imageAlt} width={900} height={620} unoptimized className="picture-walk-art" />
      {/* 「가리킬 것 없음」 쪽(계약 판 13): 그림만 — 가리키는 손·낱말·소리 없이 넘긴다. */}
      {current.point && <figcaption className="picture-walk-point">
        <span className="picture-walk-hand" aria-hidden="true"><Pointer size={52} strokeWidth={2.2} /></span>
        {/* 낱말 소리가 없으면(클립 0개 — 계약 판 3 §7 글자만) 꺼진 단추 대신 또렷한 글자로 — 꺼진 단추는 흐리게 보여 가리키는 낱말이 읽히지 않는다(10차). */}
        {current.sound
          ? <button type="button" className="kids-button picture-walk-word" lang="en" onClick={() => say(current.sound)} aria-label={`${current.point} 다시 듣기`}>
              {current.point}<Volume2 size={28} aria-hidden="true" />
            </button>
          : <span className="kids-button picture-walk-word" lang="en" data-silent="">{current.point}</span>}
      </figcaption>}
    </figure>}
    <nav className="picture-walk-turn" aria-label="쪽 넘기기">
      <button type="button" className="kids-button" aria-label="앞 쪽" disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))}><ChevronLeft size={40} /></button>
      <span className="kids-sr" aria-live="polite">{`${book.pages.length}쪽 가운데 ${page + 1}쪽`}</span>
      {last
        ? <button type="button" className="kids-button picture-walk-done" aria-label="그림 산책 마치기" onClick={finish}><Check size={40} /></button>
        : <button type="button" className="kids-button" aria-label="다음 쪽" onClick={() => setPage(p => Math.min(book.pages.length - 1, p + 1))}><ChevronRight size={40} /></button>}
    </nav>
  </section>
  if (!paper) return walk
  // 17차: 새 그래픽 — 종이 무대 위에 같은 산책을 띄운다(완료 화면의 크기 기준 상자에 갇히지 않게 body 로).
  const paperWalk = <div className="pt-flow pt-walk"><PapercutRoot screen="activity" className="pt-root">{walk}</PapercutRoot></div>
  return typeof document === 'undefined' ? paperWalk : createPortal(paperWalk, document.body)
}
