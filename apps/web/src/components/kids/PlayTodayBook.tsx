// apps/web/src/components/kids/PlayTodayBook.tsx
'use client'
/**
 * 오늘의 책(PLAY_MOTTO_DESIGN §5.2) — 코스를 끝낸 뒤 여는 별도 순서. 코스 revision 밖이라 섬 1~2 코스는 그대로다.
 * 섬별 기본 방식: 1~2 읽어 주기 · 3~4 같이 읽기(줄을 누르면 소리) · 5~6 혼자 읽기. 언제든 더 쉬운 방식으로 바꿀 수 있고,
 * 바꾸면 도움 받아 함으로 기록한다(서버 storedBookMode). 끝에 질문 — 섬 1~2 그림 고르기 1개, 3~6 3개.
 * 첫 선택만 기록한다(다시 고른 것은 세지 않음). 시간 문(자유 활동)에서 면제.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { BookOpen, Check, Ear, X } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import { easierModes, todayBookQuestions, type TodayBookMode, type TodayBookPick } from '@/lib/play-content/book-reads'
import { flatArt } from '@/lib/play-content/flat-art'
import { useKidsAudio } from './useKidsAudio'
import { rememberArtRatio } from './guide/ReaderArt'
import { TodayBookReader } from './guide/TodayBookReader'
import { TodayChoiceArt } from './TodayChoiceArt'
import { koreanChildText } from '@/lib/play-content/scope'
import './today-book.css'

type Answer = { index: number; choice: string }
export type TodayBookRecorder = (bookId: string, mode: TodayBookMode, responses: Answer[]) => Promise<unknown>
/** 고른 뒤 정답 그림을 서버에 묻는다 — 아이 화면 값에는 정답이 없다(withoutAnswers). 없으면(미리보기) 책 값의 정답을 쓴다. */
export type TodayBookChecker = (bookId: string, index: number, choice: string) => Promise<{ answer: string }>

export function PlayTodayBook({ pick, childId = null, onRecord, onCheck }: { pick: TodayBookPick; childId?: string | null; onRecord?: TodayBookRecorder; onCheck?: TodayBookChecker }) {
  const { book } = pick
  const { play, stop } = useKidsAudio()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<TodayBookMode>(pick.mode)
  const turn = useRef(0)
  const pending = useRef(false)
  const korean = koreanChildText(book.level)
  useEffect(() => {
    const active = turn
    return () => { active.current++ }
  }, [])
  const [step, setStep] = useState<'read' | 'ask' | 'done'>('read')
  const [answers, setAnswers] = useState<Answer[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const questions = todayBookQuestions(book)
  const question = questions[answers.length]
  const assist = useCallback((next: TodayBookMode) => {
    setMode(previous => easierModes(previous).includes(next) ? next : previous)
  }, [])
  function close() {
    turn.current++
    pending.current = false
    stop()
    setOpen(false)
  }
  function begin() {
    turn.current++
    setOpen(true); setStep('read'); setAnswers([]); setPicked(null); setShown(null)
    track({ name: 'kids_action', props: { action: 'read_aloud_open', activity: 'read-alone' } })
  }
  function choose(choice: string) {
    if (!question || picked || pending.current) return
    pending.current = true
    const request = ++turn.current
    stop()
    setPicked(choice)
    const next = [...answers, { index: answers.length, choice }]
    track({ name: 'kids_action', props: { action: 'answer', activity: 'read-alone' } })
    const reveal = onCheck ? onCheck(book.id, answers.length, choice).then(result => result.answer, () => null) : Promise.resolve(question.answer || null)
    void reveal.then(answer => { if (turn.current === request) setShown(answer) })
    if (next.length >= questions.length) void onRecord?.(book.id, mode, next).catch(() => {})
    window.setTimeout(() => {
      if (turn.current !== request) return
      turn.current++
      pending.current = false
      setPicked(null); setShown(null); setAnswers(next)
      if (next.length >= questions.length) {
        setStep('done')
        track({ name: 'kids_action', props: { action: 'complete', activity: 'read-alone' } })
      } else void play(questions[next.length].promptAudio)
    }, 900)
  }

  if (!open) return <button type="button" className="kids-button kids-complete-choice" data-destination="today-book" aria-label={`오늘의 책 ${book.title} 읽기`} onClick={begin}>
    <span className="kids-complete-book-cover" aria-hidden="true"><Image src={flatArt(book.cover)} onLoad={event => rememberArtRatio(flatArt(book.cover), event.currentTarget)} alt="" width={160} height={100} /><BookOpen size={40} /></span>
    <span className="break-keep" lang={korean ? 'ko' : 'en'}>{korean ? '오늘의 책' : 'Today’s book'}</span>
  </button>

  return <section className="kids-today-book play-guide-flow" role="dialog" aria-modal="true" aria-label={`오늘의 책 ${book.title}`} data-step={step} data-mode={mode}>
    <button type="button" className="play-guide-close" aria-label="오늘의 책 닫기" onClick={close}><X size={32} /></button>
    {step === 'read' && <TodayBookReader book={book} childId={childId} initial={mode} onMode={assist}
      onFinish={() => { setStep('ask'); void play(questions[0].promptAudio) }} />}
    {step === 'ask' && question && <div style={{ display: 'grid', gap: 16, justifyItems: 'center', maxWidth: 820, width: '100%' }}>
      <p className="break-keep" style={{ color: 'var(--kids-ink, #1f2d3d)', fontSize: 22, fontWeight: 700 }}>{korean && '질문 '}{answers.length + 1} / {questions.length}</p>
      {question.prompt && <p lang="en" style={{ fontSize: 34, fontWeight: 700, color: 'var(--kids-ink, #1f2d3d)', textAlign: 'center' }}>{question.prompt}</p>}
      <button type="button" className="kids-button" aria-label="질문 듣기" onClick={() => void play(question.promptAudio)}><Ear size={36} /></button>
      <div role="group" aria-label="그림 고르기" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        {question.choices.map(choice => <button key={choice.image} type="button" className="kids-button" aria-label={choice.imageAlt} disabled={!!picked} data-picked={picked === choice.image} data-correct={picked && shown ? choice.image === shown : undefined} style={{ padding: 8, outline: picked && shown && choice.image === shown ? '4px solid #2E7D5A' : undefined }} onClick={() => choose(choice.image)}>
          {picked && shown === choice.image && <Check size={32} aria-hidden />}
          <TodayChoiceArt image={choice.image} />
        </button>)}
      </div>
      <p aria-live="polite" className={korean ? 'break-keep' : 'kids-sr'} style={{ color: 'var(--kids-ink, #1f2d3d)', fontSize: 24 }}>{picked && shown ? (picked === shown ? '맞았어요!' : '이 그림이었어요.') : ''}</p>
    </div>}
    {step === 'done' && <div style={{ display: 'grid', gap: 16, justifyItems: 'center' }}>
      <BookOpen size={64} aria-hidden="true" />
      <p className={korean ? 'break-keep' : 'kids-sr'} style={{ fontSize: 28, color: 'var(--kids-ink, #1f2d3d)' }}>오늘의 책을 다 읽었어요!</p>
      <button type="button" className="kids-button" aria-label="닫기" onClick={close}>{korean ? '닫기' : <Check size={32} aria-hidden />}</button>
    </div>}
  </section>
}
