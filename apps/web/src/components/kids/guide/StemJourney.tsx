// apps/web/src/components/kids/guide/StemJourney.tsx
'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, Compass, Images, ZoomIn, Mic, Pin, Play, Square, Trash2, Volume2, X } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import type { StemPick, StemResult, StemSubmit, StemView } from '@/lib/play-content/stem-view'
import type { GuideBook, PlayClip } from './guide-types'
import { GuideBookReader, type ReaderControls } from './GuideBookReader'
import { useVoiceRecorder } from '../useVoiceRecorder'
import { pageSegments } from './reader-seek'
import { useReaderSettings } from './ReaderSettings'
import { useSentenceMarks } from './ReaderHighlights'
import { StemEvidence, StemPicks } from './StemEvidence'
import './stem-journey.css'

// 아이 화면(탐험) — 보이는 글·화면 읽기 이름은 영어만 쓴다(R9). 말하기는 녹음해 이 기기에서 다시 듣기만 하고 점수를 내지 않는다.
const labels = ['Wonder', 'Story', 'Find out', 'Really?', 'Say and write']
interface Props {
  controls: ReaderControls
  book: GuideBook
  unit: StemView
  submit: StemSubmit
  play: PlayClip
  stop: () => void
  playingAudio: string | null
  onClose: () => void
}

function StoryReview({ book, unit, play, stop, controls, playingAudio, page, onClose, pageActivity }: Pick<Props, 'book' | 'unit' | 'play' | 'stop' | 'controls' | 'playingAudio' | 'onClose'> & { page: number; pageActivity?: (page: number) => React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog className="play-guide-flow stem-review" ref={dialog} aria-label="Read the story again" lang="en" data-dev-only={book.devOnly || undefined}
    onCancel={event => { event.preventDefault(); onClose() }}>
    <button type="button" className="play-guide-close" aria-label="Back to explore" onClick={onClose}><ArrowLeft size={32} aria-hidden /></button>
    <GuideBookReader reread pageActivity={pageActivity} book={book} startPage={page} island={unit.island} controls={controls} play={play} stop={stop}
      playingAudio={playingAudio} onFinish={onClose} />
  </dialog>
}

type Source = { page: number; sentence: number }

// 쓰기에 참고할 원문은 아이가 펼친 쪽에서 직접 고른다. 제출 답안과 별도로 둔다.
export function writingSource(book: GuideBook, source: Source) {
  const page = book.pages[source.page]
  const { sentences, aligned } = pageSegments(page)
  const text = sentences[source.sentence]
  if (!text) return null
  const audio = aligned ? page.voice?.[source.sentence].clear?.url
    : !page.voice?.length && sentences.length === 1 ? page.audio : null
  return { ...source, text, audio }
}

type DeskMode = 'book' | 'mine' | 'compare'

export function useDeskPlayback(play: PlayClip, stop: () => void) {
  const session = useRef({ id: 0 }).current
  const [mode, setMode] = useState<DeskMode | null>(null)
  const [message, setMessage] = useState('')
  const reset = useCallback(() => {
    session.id++
    setMode(null)
    setMessage('')
    stop()
  }, [session, stop])
  useEffect(() => {
    const hide = () => { if (document.hidden) reset() }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', reset)
    return () => {
      session.id++
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', reset)
    }
  }, [reset, session])
  function listen(next: DeskMode, model: string | null, take: string | null, speed: number) {
    reset()
    if (mode === next) return
    const id = session.id
    setMode(next)
    function start(mine: boolean) {
      const src = mine ? take : model
      if (!src) { reset(); return }
      setMessage(mine ? 'My voice' : 'Book voice')
      play(src, { rate: mine ? 1 : speed, onEnd: ok => {
        if (session.id !== id) return
        if (ok && next === 'compare' && !mine) { start(true); return }
        setMode(null)
        setMessage(ok ? '' : 'It did not play. Try again.')
      } })
    }
    start(next === 'mine')
  }
  return { mode, message, reset, listen }
}

export function StemJourney({ book, unit, submit, play, stop, playingAudio, onClose, controls: audioControls }: Props) {
  const marks = useSentenceMarks(book, audioControls.childId)
  const controls = { ...audioControls, marks }
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<StemPick[][]>([[], [], [], []])
  const [writing, setWriting] = useState<string[]>(() => Array(unit.lines).fill(''))
  const [source, setSource] = useState<Source | null>(null)
  const deskAudio = useDeskPlayback(play, stop)
  const mic = useRef<HTMLButtonElement>(null)
  const reference = source ? writingSource(book, source) : null
  const [review, setReview] = useState<number | null>(null)
  const { prefs } = useReaderSettings(controls.childId, review !== null)
  const recorder = useVoiceRecorder()
  const note = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (source) note.current?.focus({ preventScroll: true })
  }, [source])
  useLayoutEffect(() => {
    const panel = note.current
    if (!source || !panel) return
    const flow = panel.closest<HTMLElement>('.stem-flow')
    const desk = panel.closest('.stem-desk')
    const input = desk?.querySelector('textarea')
    if (!flow || !desk || !input) return
    const bottom = input.getBoundingClientRect().bottom - flow.getBoundingClientRect().bottom + 16
    if (bottom > 0) {
      const top = desk.getBoundingClientRect().top - flow.getBoundingClientRect().top - 84
      flow.scrollTop += Math.max(0, Math.min(top, bottom))
    }
  }, [source, recorder.recording])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [clue, setClue] = useState<'find' | 'really'>('find')
  const [result, setResult] = useState<StemResult | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // 긴 쪽은 그림에서 읽기를 시작하고, 들어가는 쪽에서는 안내와 조작을 함께 보여 준다.
  const showStoryPage = useCallback(() => {
    const flow = heading.current?.closest<HTMLElement>('.stem-story')
    const picture = flow?.querySelector('.guide-reader-page')
    const primary = flow?.querySelector('.reader-primary')
    if (!flow || !picture || !primary) return
    const origin = flow.getBoundingClientRect().top - flow.scrollTop
    const fits = primary.getBoundingClientRect().bottom - origin <= flow.clientHeight - 4
    flow.scrollTop = fits ? 0 : Math.max(0, picture.getBoundingClientRect().top - origin - 84)
  }, [])
  const recording = recorder.status === 'recording'
  const waiting = recorder.status === 'requesting' || recorder.status === 'finalizing'
  const capturing = recording || waiting
  const question = [unit.wonder, null, unit.find, unit.really][step]
  const selected = answers[step] ?? []
  const sizeToggle = useRef<HTMLButtonElement>(null)
  const [largeScenes, setLargeScenes] = useState(false)
  const pictureGroup = question?.pictures && question.choices.length >= 2
  useLayoutEffect(() => { setLargeScenes(false) }, [step])
  useLayoutEffect(() => {
    if (!largeScenes) return
    const group = sizeToggle.current?.previousElementSibling
    const target = group?.querySelector<HTMLButtonElement>('button[aria-pressed=true]') ?? group?.querySelector<HTMLButtonElement>('button')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'center' })
  }, [largeScenes])
  const choose = (v: StemPick) => {
    const next = selected.includes(v) ? selected.filter(x => x !== v) : question?.count === 1 ? [v] : [...selected, v]
    setAnswers(answers.map((a, i) => i === step ? next : a))
  }
  useEffect(() => {
    heading.current?.focus()
    heading.current?.closest('.play-guide-flow')?.scrollTo?.(0, 0)
    track({ name: 'play_stem_step', props: { step: step + 1, island: unit.island } })
  }, [step, unit.island])
  function listen(mode: DeskMode) {
    deskAudio.listen(mode, reference?.audio ?? null, recorder.recording, prefs.speed)
  }
  function revisit(number: StemPick | undefined) {
    if (busy || capturing) return
    deskAudio.reset()
    setReview(typeof number === 'number' && book.pages[number - 1] ? number - 1 : 0)
  }
  function choices(shownPage?: number) {
    if (!question) return null
    return <div className="stem-choices" role="group" aria-label={labels[step]}>
      {question.choices.map((v, index) => {
        const page = question.pictures && typeof v === 'number' ? book.pages[v - 1] : null
        const order = selected.indexOf(v)
        const current = !!page && v === shownPage
        return <button type="button" key={typeof v + v} aria-current={current ? 'page' : undefined} aria-pressed={order >= 0} disabled={order < 0 && question.count > 1 && selected.length >= question.count} onClick={() => choose(v)}>
          {page ? <><img src={page.image} alt={page.imageAlt} />
            <span lang="en">{String.fromCharCode(65 + index)}{current && <small><BookOpen size={16} aria-hidden /> This page</small>}</span>
          </> : <b lang="en">{v}</b>}
          {order >= 0 && <strong>{question.count > 1 ? order + 1 : <Check size={26} aria-hidden />}</strong>}
        </button>
      })}
    </div>
  }
  function reviewActivity(index: number) {
    return <section className="stem-review-task break-keep" aria-label="Explore question" lang="en">
      <p lang="en">{question?.en ?? unit.write}</p>
      {choices(index + 1)}
      {step === 4 && book.pages[index]?.text.trim() && <div className="stem-source-list" role="group" aria-label="Sentences to help you write">
        <span>Pick a sentence to take with the picture.</span>
        {pageSegments(book.pages[index]).sentences.map((text, sentence) =>
          <button type="button" key={sentence} aria-pressed={source?.page === index && source.sentence === sentence}
            onClick={() => {
              leaveReview()
              setSource({ page: index, sentence })
            }}>
            <Pin aria-hidden size={22} /><span lang="en">{text}</span>
          </button>)}
      </div>}
      {question && <output aria-live="polite">My picks {selected.length} / {question.count}</output>}
      <button type="button" className="stem-back" onClick={leaveReview}><ArrowLeft aria-hidden /> {question ? 'Back to my picks' : 'Back to writing'}</button>
    </section>
  }
  function leaveReview() { stop(); setReview(null) }
  function close() { deskAudio.reset(); recorder.cancel(); onClose() }
  async function finish() {
    if (busy || capturing) return
    deskAudio.reset()
    setBusy(true)
    setFailed(false)
    try {
      const outcome = await submit(book.id, { revision: unit.revision, wonder: answers[0][0], find: answers[2], really: answers[3], writing })
      recorder.cancel()
      setClue(outcome.findCorrect && !outcome.reallyCorrect ? 'really' : 'find')
      setResult(outcome)
      setStep(5)
    } catch { setFailed(true) } finally { setBusy(false) }
  }
  const picks = answers[clue === 'find' ? 2 : 3]
  const correct = clue === 'find' ? result?.findCorrect : result?.reallyCorrect
  const lastPicture = reference ? reference.page + 1 : answers[3][0]
  const picture = typeof lastPicture === 'number' ? book.pages[lastPicture - 1] : book.pages[0]
  if (step === 1) return <div className="play-guide-flow stem-story" role="dialog" aria-modal="true" aria-label={book.title} data-dev-only="true" data-step={step} lang="en">
    <button type="button" className="play-guide-close" aria-label="Close" onClick={close}><X size={32} aria-hidden /></button>
    <h2 ref={heading} tabIndex={-1} className="stem-story-title">
      <span aria-current="step"><span className="kids-sr">{labels[step]} </span>{step + 1} / {labels.length}</span>
      <span lang="en">{unit.story}</span>
    </h2>
    <GuideBookReader key={controls.childId} controls={controls} book={book} island={unit.island} play={play} stop={stop} playingAudio={playingAudio} onPage={showStoryPage} onFinish={() => setStep(2)} />
  </div>
  return <div className="play-guide-flow stem-flow" role="dialog" aria-modal="true" aria-label={book.title} data-dev-only="true" data-step={step} lang="en">
    <button type="button" className="play-guide-close" aria-label="Close" onClick={close}><X size={32} aria-hidden /></button>
    <div className="stem-board break-keep" data-pictures={pictureGroup || undefined} data-large-scenes={largeScenes || undefined}>
      <div className="stem-top"><Compass size={30} aria-hidden /><b lang="en">{book.title}</b>
        <ol aria-label="Explore steps">{labels.map((label, i) => <li key={label} aria-label={label} aria-current={i === step ? 'step' : undefined}>{i < step ? <Check size={20} aria-hidden /> : i + 1}</li>)}</ol>
      </div>
      <h2 ref={heading} tabIndex={-1}>{labels[step] ?? 'Clues from the book'}</h2>
      {step >= 2 && step <= 4 && <div className="stem-revisit">
        {step > 2 && <button type="button" disabled={busy || capturing} onClick={() => { deskAudio.reset(); setStep(step - 1) }}>
          <ArrowLeft aria-hidden /> Back
        </button>}
        <button type="button" disabled={busy || capturing} aria-haspopup="dialog" onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          revisit(step === 4 ? lastPicture : question?.pictures ? selected.at(-1) : undefined)
        }}>
          <BookOpen aria-hidden /> Look at the book
        </button>
      </div>}
      {question && <>
        <p className="stem-prompt" lang="en">{question.en}</p>
        <p>{step === 0 ? 'Pick what you think first. You can change it later.' : question.count > 1 ? 'Pick them in order. Tap again to take one out.' : 'Pick the scene that shows your idea.'}</p>
        {choices()}
        {pictureGroup && <button type="button" ref={sizeToggle} className="stem-scene-size" aria-pressed={largeScenes}
          aria-label="Bigger scenes" onClick={() => setLargeScenes(!largeScenes)}>
          {largeScenes ? <Images aria-hidden /> : <ZoomIn aria-hidden />}
        </button>}
        <button type="button" className="stem-next" disabled={selected.length !== question.count} onClick={() => setStep(step + 1)}>{labels[step + 1]} <ArrowRight aria-hidden /></button>
      </>}
      {step === 4 && <>
        <p className="stem-prompt" lang="en">{unit.write}</p>
        <div className="stem-desk">
          <div><img src={picture.image} alt={picture.imageAlt} />
            <button ref={mic} type="button" disabled={busy} onClick={() => { deskAudio.reset(); if (waiting) recorder.cancel(); else if (recording) recorder.stopRecording(); else void recorder.start() }}>
              {waiting ? <><X aria-hidden /> Cancel</> : recording ? <><Square aria-hidden /> Stop recording</> : <><Mic aria-hidden /> Say it</>}
            </button>
            {recorder.recording && !capturing && <button type="button" disabled={busy} aria-pressed={deskAudio.mode === 'mine'} onClick={() => listen('mine')}>
              {deskAudio.mode === 'mine' ? <><Square aria-hidden /> Stop</> : <><Play aria-hidden /> My voice</>}
            </button>}
            {recorder.status === 'unavailable' && <p role="status">No mic here. Say it out loud, then write.</p>}
          </div>
          <div>
            {reference && <div className="stem-source" ref={note} tabIndex={-1} role="group" aria-label="My book sentence">
              <b><Pin aria-hidden size={18} /> Page {reference.page + 1} · sentence {reference.sentence + 1}</b>
              <blockquote lang="en">{reference.text}</blockquote>
              <div>
                {reference.audio && <button type="button" disabled={busy || capturing}
                  aria-pressed={deskAudio.mode === 'book'} onClick={() => listen('book')}>
                  {deskAudio.mode === 'book' ? <><Square aria-hidden /> Stop</> : <><Volume2 aria-hidden /> Book voice</>}
                </button>}
                <button type="button" disabled={busy || capturing} aria-label="Take out this sentence" onClick={() => {
                  deskAudio.reset()
                  setSource(null)
                  heading.current?.focus()
                }}><X aria-hidden /></button>
              </div>
            </div>}
            {recorder.recording && !capturing && <div className="stem-take-actions">
              {reference?.audio && <button type="button" disabled={busy} aria-pressed={deskAudio.mode === 'compare'}
                aria-label={deskAudio.mode === 'compare' ? 'Stop' : 'Hear the book, then my voice'} onClick={() => listen('compare')}>
                {deskAudio.mode === 'compare' ? <><Square aria-hidden /> {deskAudio.message}</> : <><Volume2 aria-hidden /> Book → me</>}
              </button>}
              <button type="button" disabled={busy} aria-label="Delete my recording" onClick={() => {
                deskAudio.reset()
                recorder.cancel()
                mic.current?.focus()
              }}><Trash2 aria-hidden /></button>
            </div>}
            <span role="status" className={deskAudio.mode ? 'kids-sr' : undefined}>{deskAudio.message}</span>
            {writing.map((line, i) => <label key={i}>Sentence {i + 1}
              <span className="stem-writing" lang="en">
                <span aria-hidden="true">{line} </span>
                <textarea rows={1} disabled={busy} maxLength={180} value={line} autoComplete="off"
                  enterKeyHint={i + 1 < writing.length ? 'next' : 'done'}
                  onKeyDown={event => {
                    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return
                    event.preventDefault()
                    const next = event.currentTarget.closest('label')?.nextElementSibling?.querySelector('textarea')
                    if (next) next.focus()
                    else event.currentTarget.blur()
                  }}
                  onChange={event => {
                    const value = event.target.value.replace(/\n/g, ' ')
                    setWriting(previous => previous.map((x, j) => i === j ? value : x))
                  }} />
              </span>
            </label>)}
            <p>Write about the book. Your recording stays on this device.</p></div>
        </div>
        {failed && <p role="alert">It did not send. Check the connection and try again.</p>}
        <button type="button" className="stem-next" onClick={finish} disabled={busy || capturing || writing.some(line => !line.trim())}>{busy ? 'Checking' : 'Check my ideas'} <ArrowRight aria-hidden /></button>
      </>}
      {result && <>
        <div className="stem-clues" role="group" aria-label="Clues for each question">
          {(['find', 'really'] as const).map(key => <button type="button" key={key} aria-pressed={clue === key}
            onClick={() => setClue(key)}>
            {key === 'find' ? labels[2] : labels[3]}
          </button>)}
        </div>
        <p className="stem-prompt" lang="en" aria-live="polite">{unit[clue].en}</p>
        <StemPicks book={book} question={unit[clue]} picks={picks} revisit={revisit}
          prediction={clue === 'find' ? { question: unit.wonder, pick: answers[0][0] } : undefined} />
        <p role="status">{correct ? 'It matches the clues in the book.' : 'Compare your pick with the clues below.'}</p>
        <StemEvidence marks={marks} reviewing={review !== null} book={book} pages={result.evidence[clue]} onOpen={revisit} play={play} stop={stop} childId={controls.childId} />
        <p>{result.writingMatched ? 'You used words from the book.' : 'You wrote it your own way. Read the picture and your sentences together.'}</p>
        {writing.map((line, i) => <p lang="en" key={i}>{line}</p>)}
        <button type="button" className="stem-next" onClick={close}><BookOpen aria-hidden /> To my shelf</button>
      </>}
    </div>
    {review !== null && <StoryReview page={review} book={book} unit={unit} play={play} stop={stop} controls={controls}
      playingAudio={playingAudio} pageActivity={result ? undefined : reviewActivity} onClose={leaveReview} />}
  </div>
}
