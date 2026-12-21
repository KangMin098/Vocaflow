// apps/web/src/components/kids/guide/TodayBookReader.tsx
'use client'
import { useCallback, useMemo } from 'react'
import type { RereadBook, TodayBookMode } from '@/lib/play-content/book-reads'
import { flatArt } from '@/lib/play-content/flat-art'
import type { BookReadMode } from '@/lib/play-content/guide-moments'
import { KidsFigure } from '../KidsFigure'
import { GuideBookReader } from './GuideBookReader'
import { useBookAudio } from './useBookAudio'
import type { GuideBook } from './guide-types'
import './guide-flow.css'

import type { ShelfMode } from './reader-modes'

// 질문과 보호자 자료는 재생기·음성 보관함에 넘기지 않는다.
export function todayReaderBook(book: RereadBook): GuideBook {
  const pages = book.pages.map(({ image, imageAlt, text, audio, voice }) => ({ image: flatArt(image), imageAlt, text, audio, voice }))
  return {
    id: book.id, title: book.title, cover: flatArt(book.cover), level: book.level, revision: book.revision ?? 1, pages,
    narrationMissing: pages.some(page => !page.audio && !page.voice?.length),
    twoVoice: pages.some(page => !!page.voice?.length),
    clearMissing: pages.some(page => page.voice?.some(s => !s.clear)),
    devOnly: false, guide: null, meet: [], names: [],
  }
}

interface Props {
  shelfMode?: ShelfMode
  book: RereadBook
  childId: string | null
  reread?: boolean
  initial?: TodayBookMode
  onMode?: (mode: TodayBookMode) => void
  onFinish: () => void
  /** 쪽을 펼칠 때마다 알린다(읽은 양 §3.4 — 쪽마다 머문 시간). 시각은 부르는 쪽이 주입한 시계로 잰다. */
  onPage?: (page: number) => void
  /** 책갈피로 이어 읽을 쪽 */
  startPage?: number
}

export function TodayBookReader({ book, childId, reread, shelfMode, initial, onMode, onFinish, onPage, startPage }: Props) {
  const reader = useMemo(() => todayReaderBook(book), [book])
  const audio = useBookAudio(reader, childId ?? '')
  const change = useCallback((mode: BookReadMode) => {
    if (mode !== 'alone') onMode?.(mode === 'together' ? 'together' : 'aloud')
  }, [onMode])
  return <GuideBookReader book={reader} shelfMode={shelfMode} reread={reread} island={book.level} todayMode={initial === 'aloud' ? 'listen' : initial}
    controls={audio.readerControls} stop={audio.stop} playingAudio={audio.playing ? audio.activeSrc : null} position={audio.position}
    play={(src, options) => {
      // 혼자 읽기 중 낱말·문장·낱말 순차 듣기도 도움이다.
      if (initial === 'alone') onMode?.('together')
      audio.play(src, options)
    }}
    onMode={change} onFinish={onFinish} onPage={onPage} startPage={startPage}
    pageArt={i => {
      const page = book.pages[i]
      if (!page.words?.length) return null
      return <div className="today-reader-scene">
        <img src={reader.pages[i].image} alt={page.imageAlt} className="guide-reader-picture" />
        <div aria-hidden="true">{page.words.map((word, index) => <KidsFigure key={index} word={word} size={150} />)}</div>
      </div>
    }} />
}
