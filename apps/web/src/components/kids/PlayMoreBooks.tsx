// apps/web/src/components/kids/PlayMoreBooks.tsx
'use client'
/**
 * 한 권 더(PLAY_METHOD_ALIGNMENT_DESIGN §3.3) — 오늘의 책을 마친 뒤 쉬운 책 표지 셋. 아이가 하나 고른다.
 * 시간이 다 되었거나 맞는 책이 없으면 아무것도 그리지 않는다(재촉·남은 수 없음). 보이는 글은 영어, 화면 읽기는 한국어.
 * paper: 오린 종이 판 — 표지는 받침 위에 선 종이 책, 발자국이 고를 곳을 가리킨다. 단추·라벨·onPick 은 기본 판과 같다.
 * 섬 4+ 혼자 읽을 수 있는 책(reading === 'solo')은 표지에 「Read by myself」 리본(오늘의 책 입구와 같은 SoloRibbon).
 */
import { useEffect, useState } from 'react'
import { Bookmark, BookOpen } from 'lucide-react'
import { flatArt } from '@/lib/play-content/flat-art'
import type { TodayBookPick } from '@/lib/play-content/book-reads'
import { CutButton } from './papercut/CutPaper'
import { seedOf } from './papercut/cut-shapes'
import { Footprint } from './papercut/art'
import './papercut/paper-meet.css'

export type MoreBooksLoad = () => Promise<{ picks: TodayBookPick[]; remainingSeconds: number | null }>

/** 혼자 읽을 수 있는 책(섬 4+ solo) — 화면 읽기 이름 끝에 붙인다. 리본은 aria-hidden 이라 뜻은 여기로만 전한다. */
export const SOLO_LABEL = ' · 혼자 읽을 수 있어요'

/** 혼자 읽을 수 있는 책 리본 — 기호 + 영어 한 줄(숫자 없음 · 색만으로 뜻을 전하지 않음). 오늘의 책 입구와 한 권 더 표지가 같이 쓴다. */
export function SoloRibbon({ paper = false }: { paper?: boolean }) {
  return <span className={`kids-solo-ribbon break-keep${paper ? ' kids-solo-ribbon-paper' : ''}`} data-solo-ribbon="" aria-hidden="true">
    <BookOpen size={paper ? 18 : 22} aria-hidden="true" /><span lang="en">Read by myself</span>
  </span>
}

const BOOK_PAPERS = ['var(--pc-a-pink, #FF4F8B)', 'var(--pc-a-orange, #FF8A1F)', 'var(--pc-a-blue, #2F80ED)'] as const

export function PlayMoreBooks({ load, bookmarkId, onPick, paper = false }: { load: MoreBooksLoad; bookmarkId: string | null; onPick: (pick: TodayBookPick, remainingSeconds: number | null) => void; paper?: boolean }) {
  const [result, setResult] = useState<Awaited<ReturnType<MoreBooksLoad>> | null>(null)
  useEffect(() => {
    let alive = true
    void load().then(value => { if (alive) setResult(value) }, () => { if (alive) setResult({ picks: [], remainingSeconds: 0 }) })
    return () => { alive = false }
  }, [load])
  if (!result?.picks.length) return null
  const labelOf = (pick: TodayBookPick) => `${pick.book.title}${pick.book.id === bookmarkId ? ', 책갈피에서 이어 읽기' : ' 읽기'}${pick.reading === 'solo' ? SOLO_LABEL : ''}`
  if (paper) {
    return <section className="kids-more-books pm-more" aria-labelledby="kids-more-books-title">
      <h3 id="kids-more-books-title" className="pm-more-title"><span lang="en" aria-hidden="true">One more book?</span><span className="kids-sr">한 권 더 읽을래요? 읽고 싶은 책을 골라요.</span></h3>
      <ul className="pm-more-row">
        {result.picks.map((pick, i) => <li key={pick.book.id} className="pm-stand-in" style={{ ['--pm-i' as string]: i }}>
          <CutButton kind="strip" seed={seedOf(pick.book.id)} fill={BOOK_PAPERS[i % BOOK_PAPERS.length]} aspect={0.8} lift={2} className="pm-book" data-more-book={pick.book.id} aria-label={labelOf(pick)} onClick={() => onPick(pick, result.remainingSeconds)}>
            <span className="pm-book-spine" aria-hidden="true" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="pm-book-cover" src={flatArt(pick.book.cover)} alt="" width={180} height={120} />
            <span lang="en" className="pm-book-title break-keep">{pick.book.id === bookmarkId ? <Bookmark size={20} aria-hidden /> : <BookOpen size={20} aria-hidden />} {pick.book.title}</span>
            {pick.reading === 'solo' && <SoloRibbon paper />}
            <span className="pm-book-step" aria-hidden="true"><Footprint size={30} /></span>
          </CutButton>
        </li>)}
      </ul>
    </section>
  }
  return <section className="kids-more-books" aria-labelledby="kids-more-books-title" style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
    <h3 id="kids-more-books-title" style={{ margin: 0, fontSize: 26, color: 'var(--kids-ink, #1f2d3d)' }}><span lang="en" aria-hidden="true">One more book?</span><span className="kids-sr">한 권 더 읽을래요? 읽고 싶은 책을 골라요.</span></h3>
    <ul style={{ display: 'flex', gap: 16, margin: 0, padding: 0, listStyle: 'none' }}>
      {result.picks.map(pick => <li key={pick.book.id}>
        <button type="button" className="kids-button kids-complete-choice" data-more-book={pick.book.id} aria-label={labelOf(pick)} onClick={() => onPick(pick, result.remainingSeconds)}
          style={{ display: 'grid', gap: 8, justifyItems: 'center', width: 200, padding: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={flatArt(pick.book.cover)} alt="" width={180} height={120} style={{ objectFit: 'cover', borderRadius: 8 }} />
          <span lang="en" className="break-keep" style={{ fontSize: 18, fontWeight: 700 }}>{pick.book.id === bookmarkId ? <Bookmark size={20} aria-hidden /> : <BookOpen size={20} aria-hidden />} {pick.book.title}</span>
          {pick.reading === 'solo' && <SoloRibbon />}
        </button>
      </li>)}
    </ul>
  </section>
}
