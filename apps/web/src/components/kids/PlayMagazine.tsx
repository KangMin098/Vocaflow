// apps/web/src/components/kids/PlayMagazine.tsx
'use client'
/* eslint-disable @next/next/no-img-element -- Existing reviewed covers identify the selected content. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { flatArt } from '@/lib/play-content/flat-art'
import { ArrowLeft, BookOpen, Ear, Home, Images, Music2, Scissors, Users } from 'lucide-react'
import type { PlayMagazine as Magazine } from '@/app/kids/_data/magazine'
import type { PlayLibraryBook } from './PlayLibrary'
import { KidsActivityView } from './Activities'
import { KidsBookReplay } from './KidsJourney'
import { KidsFigure } from './KidsFigure'
import { PlayStoryTheater } from './PlayStoryTheater'
import { PLAY_STORIES, type PlayStory } from '@/lib/play-content/stories'
import { track } from '@/lib/analytics/client'
import './play-magazine.css'
import { startCueSrc } from '@/lib/play-content/guide-cue'

const visit = () => track({ name: 'kids_action', props: { action: 'magazine_select', activity: 'none' } })
export function PlayMagazine({ issue, books, play, stop, onClose, onGuardian, audioRecovery, canStart = true, stories = PLAY_STORIES, playingAudio, audioPosition }: { playingAudio?: string | null; audioPosition?: () => number; stories?: readonly PlayStory[]; issue: Extract<Magazine, { available: true }>; books: PlayLibraryBook[]; play: (src: string) => void; stop: () => void; onClose: () => void; onGuardian: () => void; audioRecovery?: ReactNode; canStart?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null), callbacks = useRef({ stop }); callbacks.current = { stop }
  const [selected, setSelected] = useState<'story' | 'chant' | string | null>(null)
  const [capturing, setCapturing] = useState(false), [failedImages, setFailedImages] = useState<string[]>([])
  const capturePending = useRef(false), returnTo = useRef<HTMLButtonElement | null>(null)
  const captureChanged = useCallback((value: boolean) => { capturePending.current = value; setCapturing(value) }, [])
  const story = issue.story ? stories.find(item => item.id === issue.storyId) : undefined
  const selectedBooks = issue.books.flatMap(ref => { const book = books.find(item => item.courseId === ref.courseId && item.revision === ref.revision); return book ? [book] : [] })
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => { callbacks.current.stop(); node?.close() } }, [])
  useEffect(() => {
    if (!selected && returnTo.current) {
      const label = returnTo.current.getAttribute('aria-label')
      dialog.current?.querySelectorAll<HTMLButtonElement>('.play-magazine-picks>button').forEach(button => { if (button.getAttribute('aria-label') === label) button.focus() })
    }
  }, [selected])
  function back() { if (capturePending.current) return; stop(); setSelected(null) }
  function choose(value: string, audio: string | null, button: HTMLButtonElement) { if (!canStart || capturePending.current) return; returnTo.current = button; stop(); setSelected(value); if (audio) play(audio); visit() }
  const book = selectedBooks.find(item => `${item.courseId}:${item.revision}` === selected)
  return <dialog ref={dialog} className="play-magazine" aria-label="이번 주 매거진" data-theme={issue.theme} onCancel={event => { if (capturePending.current) event.preventDefault(); else { stop(); onClose() } }}>
    <header className="play-magazine-header"><span aria-hidden><BookOpen size={36} /></span><h2 className="kids-sr">{issue.title}</h2>
      <button className="kids-button" aria-label="매거진 안내 다시 듣기" disabled={capturing} onClick={() => { if (!capturePending.current) play(issue.guideAudio) }}><Ear size={32} /></button>
      {selected && <button className="kids-button" aria-label="매거진으로 돌아가기" disabled={capturing} onClick={back}><ArrowLeft size={32} /></button>}
      <button className="kids-button" aria-label="홈으로" disabled={capturing} onClick={() => { if (capturePending.current) return; stop(); onClose() }}><Home size={32} /></button></header>
    {!selected && <div className="play-magazine-spread">
      <div className="play-magazine-theme" aria-label={issue.title}>{issue.words.map(word => <KidsFigure key={word.word} word={word} size={85} />)}</div>
      <div className="play-magazine-picks" role="group" aria-label="이번 주 그림과 소리">
        {story && <button className="play-magazine-story" aria-label={`이번 주 ${story.title} 이야기`} disabled={!canStart} onClick={event => choose('story', '/kids/media/expansion/space-theater.wav', event.currentTarget)}>
          <span className="play-magazine-story-crop">{!failedImages.includes(story.id) ? <img src={flatArt(story.image)} alt="" onError={() => setFailedImages(old => [...old, story.id])} /> : <Images size={84} />}</span><Images aria-hidden size={32} /></button>}
        <button className="play-magazine-chant" aria-label="이번 주 낱말 챈트" disabled={!canStart} onClick={event => choose('chant', '/kids/media/expansion/space-chant.wav', event.currentTarget)}><Music2 size={64} aria-hidden /><div>{issue.words.slice(0, 2).map(word => <KidsFigure key={word.word} word={word} size={78} />)}</div></button>
        {selectedBooks.map((item, index) => { const key = `${item.courseId}:${item.revision}`; return <button className="play-magazine-book" key={key} aria-label={`이번 주 ${index + 1}번째 그림책 읽기`} disabled={!canStart} onClick={event => choose(key, startCueSrc(item.activity), event.currentTarget)}>{!failedImages.includes(key) ? <img src={flatArt(item.activity.pages[0].image)} alt="" onError={() => setFailedImages(old => [...old, key])} /> : <BookOpen size={80} />}<BookOpen size={30} aria-hidden /></button> })}
        <button className="play-magazine-parent" aria-label="보호자와 인쇄 놀이 확인" onClick={() => { stop(); visit(); onGuardian() }}><Scissors size={48} aria-hidden /><Users size={38} aria-hidden /><span className="kids-sr">{issue.worksheetStatus === 'ready' ? issue.worksheet?.title : '인쇄 자료 준비 상태는 보호자와 확인해요.'}</span></button>
      </div>
    </div>}
    {selected === 'story' && story && <PlayStoryTheater key={`${story.id}:${story.publicationHash ?? "legacy"}`} story={story} captionWordPlayback={story.captionWordPlayback} play={play} stop={stop} onExit={back} onCaptureChange={captureChanged} />}
    {selected === 'chant' && <section className="play-magazine-activity"><KidsActivityView activity={{ id: `${issue.id}-chant`, kind: 'chant', words: issue.words, instruction: '박자에 맞춰 소리를 따라 말해요.', instructionAudio: '/kids/media/expansion/space-chant.wav' }} play={play} stopAudio={stop} onComplete={back} /></section>}
    {book && <KidsBookReplay key={`${book.courseId}:${book.revision}`} activity={book.activity} play={play} stopAudio={stop} playingAudio={playingAudio} audioPosition={audioPosition} onClose={back} onBookBegin={book.onBegin} onBookPage={book.onPage ? async (readId, page) => { await book.onPage!(readId, page) } : undefined} audioRecovery={audioRecovery} />}
    {!book && audioRecovery}
  </dialog>
}
