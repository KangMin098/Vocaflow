// apps/web/src/components/kids/PlayBedtimeStory.tsx
'use client'
// 잠자리 이야기(설계 L6): 화면을 어둡게 하고 그림책을 쪽마다 끝까지 읽어 준다 — 소리가 끝나면 저절로 다음 쪽.
// 잠들기 전 「듣기」 노출을 늘리는 것이 목적이다. 누르는 활동·점수·별이 없고, 마지막엔 「잘 자요」로 끝난다.
// 근거: 반복 듣기·읽어 주기는 어휘 노출을 늘린다(PLAY_GROWTH_DESIGN §6 노출 10~20회). 숙달로 세지 않는다.
import { flatArt } from '@/lib/play-content/flat-art'
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Moon, X } from 'lucide-react'
import type { KidsActivity } from './contracts'

type Book = Extract<KidsActivity, { kind: 'book' }>

/** 다음 상태: 지금 쪽 소리가 시작됐다가 끝나면 다음 쪽(마지막이면 끝). 다른 소리가 끼면 멈춤. */
export function bedtimeStep(state: { page: number; started: boolean; done: boolean; stopped: boolean }, pageAudio: string, playingAudio: string | null, pages: number) {
  if (state.done || state.stopped) return state
  if (playingAudio === pageAudio) return state.started ? state : { ...state, started: true }
  if (!state.started) return state
  if (playingAudio) return { ...state, stopped: true }
  return state.page + 1 < pages ? { page: state.page + 1, started: false, done: false, stopped: false } : { ...state, done: true }
}

export function PlayBedtimeStory({ activity, play, stop, playingAudio, onClose }: { activity: Book; play: (src: string) => void; stop: () => void; playingAudio: string | null; onClose: () => void }) {
  const [state, setState] = useState({ page: 0, started: false, done: false, stopped: false })
  const requested = useRef(-1)
  const dialog = useRef<HTMLDialogElement>(null)
  // 도서관 대화상자(맨 위 층) 위에 뜨도록 모달 dialog 로 연다.
  useEffect(() => { const element = dialog.current; if (element && !element.open) element.showModal?.(); return () => element?.close?.() }, [])
  const page = activity.pages[state.page]
  useEffect(() => {
    if (state.done || state.stopped || requested.current === state.page) return
    requested.current = state.page
    play(page.audio)
  }, [state, page.audio, play])
  useEffect(() => { setState(current => bedtimeStep(current, activity.pages[current.page].audio, playingAudio, activity.pages.length)) }, [playingAudio, activity.pages])
  const stopRef = useRef(stop); stopRef.current = stop
  useEffect(() => () => stopRef.current(), [])
  return <dialog ref={dialog} className="play-bedtime" lang="en" aria-label="Bedtime story" onCancel={event => { event.preventDefault(); stop(); onClose() }}>
    <button type="button" className="kids-button play-bedtime-close" aria-label="Close the bedtime story" onClick={() => { stop(); onClose() }}><X aria-hidden /></button>
    {state.done ? <div className="play-bedtime-end"><Moon size={96} aria-hidden /><p role="status">The end! Good night.</p></div>
      : <figure className="play-bedtime-page">
        <Image src={flatArt(page.image)} alt={page.imageAlt} width={960} height={600} unoptimized />
        <figcaption><span aria-live="polite">Page {state.page + 1} / {activity.pages.length}</span>{state.stopped && <button type="button" className="kids-button" onClick={() => { requested.current = -1; setState({ ...state, started: false, stopped: false }) }}>Keep listening</button>}</figcaption>
      </figure>}
  </dialog>
}
