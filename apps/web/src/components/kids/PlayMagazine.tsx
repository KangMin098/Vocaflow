// apps/web/src/components/kids/PlayMagazine.tsx
'use client'
/* eslint-disable @next/next/no-img-element -- Existing reviewed covers identify the selected content. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, BookOpen, Ear, Home, Images, Music2, Scissors, Users } from 'lucide-react'
import type { PlayMagazine as Magazine } from '@/app/kids/_data/magazine'
import type { PlayLibraryBook } from './PlayLibrary'
import { KidsActivityView } from './Activities'
import { KidsBookReplay } from './KidsJourney'
import { KidsFigure } from './KidsFigure'
import { PlayStoryTheater } from './PlayStoryTheater'
import { PLAY_PICNIC_STORY } from '@/lib/play-content/stories'
import { track } from '@/lib/analytics/client'
import './play-magazine.css'

const visit = () => track({ name: 'kids_action', props: { action: 'magazine_select', activity: 'none' } })
export function PlayMagazine({ issue, books, play, stop, onClose, onGuardian, audioRecovery, canStart = true }: { issue: Extract<Magazine, { available: true }>; books: PlayLibraryBook[]; play: (src: string) => void; stop: () => void; onClose: () => void; onGuardian: () => void; audioRecovery?: ReactNode; canStart?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null), callbacks = useRef({ stop }); callbacks.current = { stop }
  const [selected, setSelected] = useState<'story' | 'chant' | string | null>(null)
  const [capturing, setCapturing] = useState(false), [failedImages, setFailedImages] = useState<string[]>([])
  const selectedBooks = issue.books.flatMap(ref => { const book = books.find(item => item.courseId === ref.courseId && item.revision === ref.revision); return book ? [book] : [] })
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => { callbacks.current.stop(); node?.close() } }, [])
  function back() { stop(); setSelected(null); setCapturing(false) }
  function choose(value: string, audio: string) { if (!canStart) return; stop(); setSelected(value); play(audio); visit() }
  const book = selectedBooks.find(item => `${item.courseId}:${item.revision}` === selected)
  return <dialog ref={dialog} className="play-magazine" aria-label="이번 주 매거진" data-theme={issue.theme} onCancel={() => { stop(); onClose() }}>
    <header className="play-magazine-header"><span aria-hidden><BookOpen size={36} /></span><h2 className="kids-sr">{issue.title}</h2>
      <button className="kids-button" aria-label="매거진 안내 다시 듣기" disabled={capturing} onClick={() => play(issue.guideAudio)}><Ear size={32} /></button>
      {selected && <button className="kids-button" aria-label="매거진으로 돌아가기" onClick={back}><ArrowLeft size={32} /></button>}
      <button className="kids-button" aria-label="홈으로" onClick={() => { stop(); onClose() }}><Home size={32} /></button></header>
    {!selected && <div className="play-magazine-spread">
      <div className="play-magazine-theme" aria-label={issue.title}>{issue.words.map(word => <KidsFigure key={word.word} word={word} size={85} />)}</div>
      <div className="play-magazine-picks" role="group" aria-label="이번 주 그림과 소리">
        {issue.story && <button className="play-magazine-story" aria-label="이번 주 핍의 소풍 이야기" disabled={!canStart} onClick={() => choose('story', '/kids/media/expansion/space-theater.wav')}>
          <span className="play-magazine-story-crop">{!failedImages.includes('story') ? <img src={PLAY_PICNIC_STORY.image} alt="" onError={() => setFailedImages(old => [...old, 'story'])} /> : <Images size={84} />}</span><Images aria-hidden size={32} /></button>}
        <button className="play-magazine-chant" aria-label="이번 주 낱말 챈트" disabled={!canStart} onClick={() => choose('chant', '/kids/media/expansion/space-chant.wav')}><Music2 size={64} aria-hidden /><div>{issue.words.slice(0, 2).map(word => <KidsFigure key={word.word} word={word} size={78} />)}</div></button>
        {selectedBooks.map((item, index) => { const key = `${item.courseId}:${item.revision}`; return <button className="play-magazine-book" key={key} aria-label={`이번 주 ${index + 1}번째 그림책 읽기`} disabled={!canStart} onClick={() => choose(key, item.activity.instructionAudio)}>{!failedImages.includes(key) ? <img src={item.activity.pages[0].image} alt="" onError={() => setFailedImages(old => [...old, key])} /> : <BookOpen size={80} />}<BookOpen size={30} aria-hidden /></button> })}
        <button className="play-magazine-parent" aria-label="보호자와 인쇄 놀이 확인" onClick={() => { stop(); visit(); onGuardian() }}><Scissors size={48} aria-hidden /><Users size={38} aria-hidden /><span className="kids-sr">{issue.worksheetStatus === 'ready' ? issue.worksheet?.title : '인쇄 자료 준비 상태는 보호자와 확인해요.'}</span></button>
      </div>
    </div>}
    {selected === 'story' && issue.story && <PlayStoryTheater play={play} stop={stop} onExit={back} onCaptureChange={setCapturing} />}
    {selected === 'chant' && <section className="play-magazine-activity"><KidsActivityView activity={{ id: `${issue.id}-chant`, kind: 'chant', words: issue.words, instruction: '박자에 맞춰 소리를 따라 말해요.', instructionAudio: '/kids/media/expansion/space-chant.wav' }} play={play} stopAudio={stop} onComplete={back} /></section>}
    {book && <KidsBookReplay key={`${book.courseId}:${book.revision}`} activity={book.activity} play={play} stopAudio={stop} onClose={back} onBookBegin={book.onBegin} onBookPage={book.onPage ? async (readId, page) => { await book.onPage!(readId, page) } : undefined} audioRecovery={audioRecovery} />}
    {!book && audioRecovery}
  </dialog>
}
