// apps/web/src/components/kids/PlayTodayBook.tsx
'use client'
/**
 * 오늘의 책(PLAY_MOTTO_DESIGN §5.2) — 코스를 끝낸 뒤 여는 별도 순서. 코스 revision 밖이라 섬 1~2 코스는 그대로다.
 * 섬별 기본 방식: 1~2 읽어 주기 · 3~4 같이 읽기(줄을 누르면 소리) · 5~6 혼자 읽기. 언제든 더 쉬운 방식으로 바꿀 수 있고,
 * 바꾸면 도움 받아 함으로 기록한다(서버 storedBookMode). 끝에 질문 — 섬 1~2 그림 고르기 1개, 3~6 3개.
 * 첫 선택만 기록한다(다시 고른 것은 세지 않음). 시간 문(자유 활동)에서 면제.
 */
import { useState } from 'react'
import Image from 'next/image'
import { BookOpen, ChevronLeft, ChevronRight, Ear, Hand, Volume2, X } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import { easierModes, todayBookQuestions, type TodayBookMode, type TodayBookPick } from '@/lib/play-content/book-reads'
import { flatArt } from '@/lib/play-content/flat-art'
import { useKidsAudio } from './useKidsAudio'
import { KidsFigure } from './KidsFigure'

type Answer = { index: number; choice: string }
export type TodayBookRecorder = (bookId: string, mode: TodayBookMode, responses: Answer[]) => Promise<unknown>
/** 고른 뒤 정답 그림을 서버에 묻는다 — 아이 화면 값에는 정답이 없다(withoutAnswers). 없으면(미리보기) 책 값의 정답을 쓴다. */
export type TodayBookChecker = (bookId: string, index: number, choice: string) => Promise<{ answer: string }>

export function PlayTodayBook({ pick, onRecord, onCheck }: { pick: TodayBookPick; onRecord?: TodayBookRecorder; onCheck?: TodayBookChecker }) {
  const { book } = pick
  const { play, stop } = useKidsAudio()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<TodayBookMode>(pick.mode)
  const [page, setPage] = useState(0)
  const [step, setStep] = useState<'read' | 'ask' | 'done'>('read')
  const [answers, setAnswers] = useState<Answer[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const questions = todayBookQuestions(book)
  const question = questions[answers.length]
  const switchable = easierModes(pick.mode).filter(item => item !== mode && easierModes(mode).includes(item))

  function show(next: number) {
    stop(); setPage(next)
    if (mode === 'aloud') void play(book.pages[next].audio)
  }
  function begin() {
    setOpen(true); setStep('read'); setPage(0); setAnswers([]); setPicked(null)
    track({ name: 'kids_action', props: { action: 'read_aloud_open', activity: 'read-alone' } })
    if (mode === 'aloud') void play(book.pages[0].audio)
  }
  function switchTo(next: TodayBookMode) {
    // 더 쉬운 쪽으로만 — 한 번 바꾸면 이 책은 「도움 받아 함」, 혼자 읽은 책으로 세지 않는다.
    setMode(next)
    track({ name: 'kids_action', props: { action: 'read_aloud_open', activity: 'read-alone' } })
    if (next === 'aloud') void play(book.pages[page].audio)
  }
  function choose(choice: string) {
    if (!question || picked) return
    setPicked(choice)
    const next = [...answers, { index: answers.length, choice }]
    track({ name: 'kids_action', props: { action: 'answer', activity: 'read-alone' } })
    const reveal = onCheck ? onCheck(book.id, answers.length, choice).then(result => result.answer, () => null) : Promise.resolve(question.answer || null)
    void reveal.then(answer => setShown(answer))
    window.setTimeout(() => {
      setPicked(null); setShown(null); setAnswers(next)
      if (next.length >= questions.length) {
        setStep('done')
        track({ name: 'kids_action', props: { action: 'complete', activity: 'read-alone' } })
        void onRecord?.(book.id, mode, next).catch(() => {})
      } else void play(questions[next.length].promptAudio)
    }, 900)
  }

  if (!open) return <button type="button" className="kids-button kids-complete-choice" data-destination="today-book" aria-label={`오늘의 책 ${book.title} 읽기`} onClick={begin}>
    <span className="kids-complete-book-cover" aria-hidden="true"><Image src={flatArt(book.cover)} alt="" width={160} height={100} /><BookOpen size={40} /></span>
    <span className="break-keep">오늘의 책</span>
  </button>

  const current = book.pages[page]
  return <section className="kids-today-book" role="dialog" aria-modal="true" aria-label={`오늘의 책 ${book.title}`} data-mode={mode} style={{ position: 'fixed', inset: 0, zIndex: 40, display: 'grid', placeItems: 'center', background: 'var(--kids-bg, #fff8ec)', color: 'var(--kids-ink, #1f2d3d)', padding: 16, overflow: 'auto' }}>
    <button type="button" className="kids-button" aria-label="오늘의 책 닫기" style={{ position: 'absolute', top: 16, right: 16 }} onClick={() => { stop(); setOpen(false) }}><X size={32} /></button>
    {step === 'read' && <div style={{ display: 'grid', gap: 16, justifyItems: 'center', maxWidth: 720, width: '100%' }}>
      <div style={{ position: 'relative', width: '100%' }}>
        <Image src={flatArt(current.image)} alt={current.imageAlt} width={640} height={420} style={{ width: '100%', height: 'auto', borderRadius: 24, display: 'block' }} />
        {!!current.words?.length && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'space-around', alignItems: 'center', pointerEvents: 'none' }}>{current.words.map(word => <KidsFigure key={word.word} word={word} size={150} />)}</div>}
      </div>
      {mode === 'together'
        ? <button type="button" lang="en" className="kids-button" aria-label={`${current.text} 듣기`} onClick={() => void play(current.audio)} style={{ fontSize: 40, fontWeight: 700, color: 'var(--kids-ink, #1f2d3d)', background: 'transparent', minHeight: 44 }}>{current.text}</button>
        : <p lang="en" style={{ fontSize: 40, fontWeight: 700, color: 'var(--kids-ink, #1f2d3d)' }}>{current.text}</p>}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button type="button" className="kids-button" aria-label="앞 쪽" disabled={page === 0} onClick={() => show(page - 1)}><ChevronLeft size={32} /></button>
        {mode === 'aloud' && <button type="button" className="kids-button" aria-label="이 쪽 다시 듣기" onClick={() => void play(current.audio)}><Volume2 size={32} /><span className="break-keep">다시 듣기</span></button>}
        {switchable.includes('together') && <button type="button" className="kids-button" data-switch="together" aria-label="같이 읽기로 바꾸기" onClick={() => switchTo('together')}><Hand size={32} /><span className="break-keep">같이 읽어</span></button>}
        {switchable.includes('aloud') && <button type="button" className="kids-button" data-switch="aloud" aria-label="읽어 주기로 바꾸기" onClick={() => switchTo('aloud')}><Volume2 size={32} /><span className="break-keep">읽어 줘</span></button>}
        <button type="button" className="kids-button" aria-label={page + 1 < book.pages.length ? '다음 쪽' : '질문으로'} onClick={() => { if (page + 1 < book.pages.length) show(page + 1); else { stop(); setStep('ask'); void play(questions[0].promptAudio) } }}><ChevronRight size={32} /></button>
      </div>
      <p aria-live="polite" className="break-keep" style={{ color: 'var(--kids-ink, #1f2d3d)', fontSize: 22, fontWeight: 700 }}>{page + 1} / {book.pages.length}</p>
    </div>}
    {step === 'ask' && question && <div style={{ display: 'grid', gap: 16, justifyItems: 'center', maxWidth: 820, width: '100%' }}>
      <p className="break-keep" style={{ color: 'var(--kids-ink, #1f2d3d)', fontSize: 22, fontWeight: 700 }}>질문 {answers.length + 1} / {questions.length}</p>
      {question.prompt && <p lang="en" style={{ fontSize: 34, fontWeight: 700, color: 'var(--kids-ink, #1f2d3d)', textAlign: 'center' }}>{question.prompt}</p>}
      <button type="button" className="kids-button" aria-label="질문 듣기" onClick={() => void play(question.promptAudio)}><Ear size={36} /></button>
      <div role="group" aria-label="그림 고르기" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        {question.choices.map(choice => <button key={choice.image} type="button" className="kids-button" aria-label={choice.imageAlt} disabled={!!picked} data-picked={picked === choice.image} data-correct={picked && shown ? choice.image === shown : undefined} style={{ padding: 8, outline: picked && shown && choice.image === shown ? '4px solid #2E7D5A' : undefined }} onClick={() => choose(choice.image)}>
          <Image src={flatArt(choice.image)} alt="" width={200} height={140} />
        </button>)}
      </div>
      <p aria-live="polite" className="break-keep" style={{ color: 'var(--kids-ink, #1f2d3d)', fontSize: 24 }}>{picked && shown ? (picked === shown ? '맞았어요!' : '이 그림이었어요.') : ''}</p>
    </div>}
    {step === 'done' && <div style={{ display: 'grid', gap: 16, justifyItems: 'center' }}>
      <BookOpen size={64} aria-hidden="true" />
      <p className="break-keep" style={{ fontSize: 28, color: 'var(--kids-ink, #1f2d3d)' }}>오늘의 책을 다 읽었어요!</p>
      <button type="button" className="kids-button" onClick={() => { stop(); setOpen(false) }}>닫기</button>
    </div>}
  </section>
}
