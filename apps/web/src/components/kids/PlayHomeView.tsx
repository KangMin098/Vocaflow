// apps/web/src/components/kids/PlayHomeView.tsx
'use client'
import { useEffect, useMemo, useState, useRef } from 'react'
import { flushBookReads } from '@/lib/play-content/book-read-outbox'
import { KidsHome } from './KidsApp'
import { bindHome, type PlayHomeData } from '@/lib/play-port/home'
import type { PlayCommands } from '@/lib/play-port/contract'
import { PlayTodayBook } from './PlayTodayBook'
import { PlayPictureWalk } from './PlayPictureWalk'
import { checkTodayBookAnswer, loadMoreBooks, loadTodayRereads, recordListenOnly, recordTodayBookRead } from '@/app/kids/_data/today-book-actions'
import { checkGuideDictation, checkGuideFirstResponse, loadGuideBooksFor, loadGuideMail, loadGuideReadBooks, markGuideLinkDone, resumeGuide, saveGuideMoments } from '@/app/kids/_data/guide-actions'
import { GuideHomeShelf, type GuideHomeActions } from './guide/GuideHomeShelf'
import { finishStemTrial } from '@/app/kids/_data/guide-actions'
import { usePlayArt } from '@/lib/play-device/art-mode'

/** 이끎 흐름의 서버 액션 묶음(웹). 패드 앱은 같은 모양을 HTTP 로 채운다. */
function guideActions(childId: string): GuideHomeActions {
  return {
    rereads: () => loadTodayRereads(childId),
    listened: bookId => recordListenOnly(childId, bookId),
    rereadDone: (bookId, mode, pageSeconds) => recordTodayBookRead(childId, bookId, mode, [], { source: 'shelf', pageSeconds }),
    books: () => loadGuideBooksFor(childId),
    explore: (bookId, response) => finishStemTrial(childId, bookId, response),
    mail: () => loadGuideMail(childId),
    readBooks: () => loadGuideReadBooks(childId),
    linkDone: (bookId, readAt) => markGuideLinkDone(childId, bookId, readAt),
    check: (bookId, readAt, response, assisted) => checkGuideFirstResponse(childId, bookId, readAt, response, assisted),
    save: (bookId, readAt, patch) => saveGuideMoments(childId, bookId, readAt, patch),
    resume: bookId => resumeGuide(childId, bookId),
    dictation: (bookId, readAt, kind, response, replays) => checkGuideDictation(childId, bookId, readAt, kind, response, replays),
  }
}

/** 홈 스냅샷 + 데이터 입구(웹: 서버 액션 · 패드 앱: HTTP) → 같은 Play 홈 화면. */
export function PlayHomeView({ data, port }: { data: PlayHomeData; port: PlayCommands }) {
  const childId = data.selectedProfileId
  // 홈 첫 순서의 오늘의 책 — 구간 다·라, 또는 가·나에서 마지막 활동을 내일로 넘기는 날(PLAY_METHOD_ALIGNMENT_DESIGN §3.2).
  const todayBook = data.mode === 'curriculum' && data.todayBook ? data.todayBook : null
  const actions = useMemo(() => childId ? guideActions(childId) : null, [childId])
  const [readVersion, setReadVersion] = useState(0)
  // 지난 실행에서 못 보낸 읽기 기록(기기 보낼 함)을 다시 보낸다 — 같은 날 같은 기록은 서버 액션이 두 번 쓰지 않는다(5차 §2).
  useEffect(() => {
    if (!childId) return
    let live = true
    try {
      void flushBookReads(localStorage, childId, item => recordTodayBookRead(childId, item.bookId, item.mode, item.responses, { ...item.reading, readAt: item.readAt }))
        .then(result => { if (live && result.sent) setReadVersion(n => n + 1) }, () => { /* 함에 남아 다음에 다시 */ })
    } catch { /* 기기 저장 불가 */ }
    return () => { live = false }
  }, [childId])
  const todaySlot = useRef<HTMLDivElement>(null)
  // D2 §95 라: 종이 홈에서는 홈 위의 두 띠(「Today's book」 입구 · 책장/읽기 도구)를 걷는다 — 홈 안의 책과 나무 집이 같은 일을 한다.
  // 오늘의 책 입구는 홈의 책이 누르는 자리라 DOM 에 남기고 보이지만 않게 한다(paper-today-flow.css [data-paper-home]).
  const paper = usePlayArt() === 'papercut'
  const guide = !paper && data.mode === 'curriculum' && childId && actions ? <GuideHomeShelf key={`guide-${childId}`} childId={childId} actions={actions} readVersion={readVersion}
    today={todayBook ? { book: todayBook.book, start: () => todaySlot.current?.querySelector<HTMLButtonElement>('[data-destination="today-book"]')?.click() } : undefined} /> : null
  const home = <>{guide}<KidsHome key={childId ?? 'none'} {...bindHome(data, port)} /></>
  // 구간 가: 읽어 줄 책이 없을 때만 그림 산책(계약 판 10). 기록은 기기의 「본 책」에만.
  const walks = data.mode === 'curriculum' && !todayBook ? data.pictureWalks ?? [] : []
  if (!todayBook && walks.length) return <>
    <div className="kids-today-book-first" data-slot="first" style={{ display: 'flex', justifyContent: 'center', padding: 16 }}><PlayPictureWalk key={childId} childId={childId} walks={walks} /></div>
    {home}
  </>
  if (!todayBook) return home
  return <>
    <div ref={todaySlot} className="kids-today-book-first" data-slot="first" data-paper-home={paper || undefined} style={{ display: 'flex', justifyContent: 'center', padding: 16 }}>
      <PlayTodayBook key={childId} childId={childId} pick={todayBook} island={todayBook.island} onRecord={childId ? (bookId, mode, responses, reading) => recordTodayBookRead(childId, bookId, mode, responses, reading).then(result => {
        setReadVersion(n => n + 1)
        return result
      }) : undefined} onCheck={childId ? (bookId, index, choice) => checkTodayBookAnswer(childId, bookId, index, choice) : undefined} onMore={childId ? (afterId, bookmarkId) => loadMoreBooks(childId, afterId, bookmarkId) : undefined} />
    </div>
    {home}
  </>
}
