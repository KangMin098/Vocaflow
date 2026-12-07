// apps/web/src/components/kids/KidsHomeDock.tsx
'use client'
import { useState } from 'react'
import { BookOpen, LockKeyhole } from 'lucide-react'
import type { KidsCourse } from './contracts'

export interface KidsHomeDockProps {
  course: KidsCourse | null
  onBook: () => void
  onRoom: () => void
  onAdult: () => void
  rewardsEnabled: boolean
  bookDisabled?: boolean
  libraryCover?: string
}

/** An illustration of the room destination, not a projection of owned furniture. */
function RoomMiniature() {
  return <svg className="kids-home-dock-room-art" viewBox="0 0 152 100" aria-hidden="true" focusable="false">
    <path d="M13 84V38Q13 26 25 26H127Q139 26 139 38V84Z" fill="#ffedcf" stroke="#bc8761" strokeWidth="2.5" />
    <path d="M9 33L70 7Q76 4 82 7L143 33" fill="none" stroke="#5f9e89" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M15 74H137L144 91H8Z" fill="#e9bd8d" />
    <path d="M17 82H134M26 90L32 75M114 90L109 75" stroke="#cd9e72" strokeWidth="1.5" />
    <rect x="86" y="31" width="31" height="29" rx="9" fill="#b9e5e4" stroke="#fffdf0" strokeWidth="4" />
    <path d="M101 32V58M88 46H115" stroke="#fffdf0" strokeWidth="3" />
    <ellipse cx="68" cy="83" rx="31" ry="7" fill="#99cfbd" />
    <g stroke="#9d6959" strokeWidth="2" strokeLinejoin="round">
      <path d="M44 69Q29 49 43 44Q49 30 59 39Q69 27 77 40Q94 34 95 51Q107 61 94 72Z" fill="#ffbdab" />
      <path d="M49 64L43 47M61 63L59 41M74 63L77 43M86 64L92 51" fill="none" />
      <path d="M42 66Q68 57 96 67L93 78Q68 85 45 78Z" fill="#ffe3b2" />
      <path d="M47 79L45 86M89 79L92 86" fill="none" strokeWidth="3" strokeLinecap="round" />
    </g>
    <path d="M119 69V51M119 60Q103 61 108 49Q120 49 119 60M119 55Q119 40 131 43Q136 55 119 55" fill="#7cba82" stroke="#4d8e68" strokeWidth="2" strokeLinejoin="round" />
    <path d="M109 67H130L127 81H112Z" fill="#f4b474" stroke="#b67e50" strokeWidth="2" strokeLinejoin="round" />
  </svg>
}

export function KidsHomeDock({ course, onBook, onRoom, onAdult, rewardsEnabled, bookDisabled = false, libraryCover }: KidsHomeDockProps) {
  const book = course?.activities.find(activity => activity.kind === 'book')
  const cover = (book?.kind === 'book' ? book.pages[0]?.image : undefined) ?? libraryCover
  const [failedCover, setFailedCover] = useState<string | null>(null)
  return <nav className="kids-home-dock kids-home-nav" aria-label="섬에서 더 놀기">
    <button type="button" className="kids-button kids-home-dock-button kids-home-dock-book" aria-label={libraryCover ? '그림책 도서관 열기' : '그림책 다시 읽기'} disabled={!cover || bookDisabled} onClick={onBook}>
      <span className="kids-home-dock-book-object" aria-hidden="true">
        <span className="kids-home-dock-pages" />
        <span className="kids-home-dock-cover">
          {cover && failedCover !== cover ? <>
            {/* This is the actual supplied book illustration, never an answer preview. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt="" draggable={false} onError={() => setFailedCover(cover)} />
          </> : <BookOpen size={44} />}
        </span>
      </span>
    </button>
    <button type="button" className="kids-button kids-home-dock-button kids-home-dock-room" aria-label={rewardsEnabled ? '핍의 방 꾸미기' : '핍의 방 미리보기'} onClick={onRoom}><RoomMiniature /></button>
    <button type="button" className="kids-button kids-home-dock-button kids-home-dock-adult" aria-label="보호자 안내" onClick={onAdult}><LockKeyhole size={32} aria-hidden="true" /></button>
  </nav>
}
