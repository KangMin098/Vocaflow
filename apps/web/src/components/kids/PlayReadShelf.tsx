// apps/web/src/components/kids/PlayReadShelf.tsx
'use client'
/**
 * 영어 나무 Read 가지의 책장 한 줄과 지나온 낱말 이정표(PLAY_METHOD_ALIGNMENT_DESIGN §3.4).
 * 지나간 이정표만 보인다 — 다음 이정표·남은 수는 보이지 않는다. 보이는 글은 영어, 화면 읽기는 한국어.
 * 계단·금화·별과 잇지 않는다(보는 기록일 뿐).
 */
import { useEffect, useState } from 'react'
import { BookOpen, Flag, Footprints } from 'lucide-react'
import type { PlayGrowth } from '@/lib/play-content/growth'
import type { WalkSeen } from '@/lib/play-content/picture-walk'
import { readWalkSeen, seenWalkBooks, walkSeenOf } from '@/lib/play-device/walk-seen'
import './play-read-shelf.css'

const MILESTONE_KO: Record<number, string> = { 1000: '천', 5000: '오천', 10000: '만', 30000: '삼만', 50000: '오만', 100000: '십만' }

/** 이정표 표시 글(영어)과 화면 읽기 글(한국어). */
export function milestoneLabel(words: number): { en: string; ko: string } {
  return { en: `${words.toLocaleString('en-US')} words`, ko: `읽은 낱말 ${MILESTONE_KO[words] ?? words.toLocaleString('ko-KR')} 개를 지났어요` }
}

export function PlayReadShelf({ shelf, childId = null }: { shelf: NonNullable<PlayGrowth['readingShelf']>; childId?: string | null }) {
  // 그림 산책으로 본 책(계약 판 10) — 이 기기 기록. 읽은 책·낱말 이정표와 섞지 않고 따로 꽂는다.
  const [seen, setSeen] = useState<WalkSeen[]>([])
  // 아이별(10차) — 형제가 본 책은 꽂지 않는다. 아이를 모르는 옛 줄(10차 전)은 그대로 보인다.
  useEffect(() => { setSeen(seenWalkBooks(childId ? walkSeenOf(readWalkSeen(), childId, true) : readWalkSeen())) }, [childId])
  if (!shelf.books.length && !shelf.milestones.length && !seen.length) return null
  return <section className="play-read-shelf" data-skill="read" aria-labelledby="play-read-shelf-title">
    <h3 id="play-read-shelf-title"><BookOpen size={24} aria-hidden /><span lang="en" aria-hidden="true">My shelf</span><span className="kids-sr">내가 읽은 책장</span></h3>
    {shelf.books.length > 0 && <ul className="play-read-shelf-books">
      {shelf.books.map(book => <li key={book.id} title={book.title}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {book.cover ? <img src={book.cover} alt="" loading="lazy" /> : <span className="play-read-shelf-spine" aria-hidden />}
        <span lang="en" className="kids-sr">{book.title}</span>
      </li>)}
    </ul>}
    {seen.length > 0 && <div className="play-read-shelf-seen">
      <h4><Footprints size={20} aria-hidden /><span lang="en" aria-hidden="true">Seen</span><span className="kids-sr">그림 산책으로 본 책</span></h4>
      <ul className="play-read-shelf-books">
        {seen.map(book => <li key={book.bookId} title={book.title}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {book.cover ? <img src={book.cover} alt="" loading="lazy" /> : <span className="play-read-shelf-spine" aria-hidden />}
          {book.title && <span lang="en" className="kids-sr">{book.title}</span>}
        </li>)}
      </ul>
    </div>}
    {shelf.milestones.length > 0 && <ol className="play-read-shelf-flags">
      {shelf.milestones.map(words => { const label = milestoneLabel(words); return <li key={words}>
        <Flag size={20} aria-hidden /><span lang="en" aria-hidden="true">{label.en}</span><span className="kids-sr">{label.ko}</span>
      </li> })}
    </ol>}
  </section>
}
