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

const labels = ['궁금해요', '이야기', '알아봐요', '정말일까?', '말하고 써요']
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
  return <dialog className="play-guide-flow stem-review" ref={dialog} aria-label="이야기 다시 읽기" data-dev-only={book.devOnly || undefined}
    onCancel={event => { event.preventDefault(); onClose() }}>
    <button type="button" className="play-guide-close" aria-label="탐험으로 돌아가기" onClick={onClose}><ArrowLeft size={32} aria-hidden /></button>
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
      setMessage(mine ? '내 목소리' : '책 소리')
      play(src, { rate: mine ? 1 : speed, onEnd: ok => {
        if (session.id !== id) return
        if (ok && next === 'compare' && !mine) { start(true); return }
        setMode(null)
        setMessage(ok ? '' : '재생하지 못했어. 다시 들어 봐.')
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
            <span lang="en">{String.fromCharCode(65 + index)}{current && <small lang="ko"><BookOpen size={16} aria-hidden /> 이 쪽</small>}</span>
          </> : <b lang="en">{v}</b>}
          {order >= 0 && <strong>{question.count > 1 ? order + 1 : <Check size={26} aria-hidden />}</strong>}
        </button>
      })}
    </div>
  }
  function reviewActivity(index: number) {
    return <section className="stem-review-task break-keep" aria-label="탐험 질문">
      <p lang="en">{question?.en ?? unit.write}</p>
      {choices(index + 1)}
      {step === 4 && book.pages[index]?.text.trim() && <div className="stem-source-list" role="group" aria-label="쓰기에 참고할 문장">
        <span>그림과 함께 가져갈 문장을 골라 봐.</span>
        {pageSegments(book.pages[index]).sentences.map((text, sentence) =>
          <button type="button" key={sentence} aria-pressed={source?.page === index && source.sentence === sentence}
            onClick={() => {
              leaveReview()
              setSource({ page: index, sentence })
            }}>
            <Pin aria-hidden size={22} /><span lang="en">{text}</span>
          </button>)}
      </div>}
      {question && <output aria-live="polite">내 선택 {selected.length} / {question.count}</output>}
      <button type="button" className="stem-back" onClick={leaveReview}><ArrowLeft aria-hidden /> {question ? '선택으로 돌아가기' : '쓰기로 돌아가기'}</button>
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
  if (step === 1) return <div className="play-guide-flow stem-story" role="dialog" aria-modal="true" aria-label={book.title} data-dev-only="true" data-step={step}>
    <button type="button" className="play-guide-close" aria-label="닫기" onClick={close}><X size={32} aria-hidden /></button>
    <h2 ref={heading} tabIndex={-1} className="stem-story-title">
      <span aria-current="step"><span className="kids-sr">{labels[step]} </span>{step + 1} / {labels.length}</span>
      <span lang="en">{unit.story}</span>
    </h2>
    <GuideBookReader key={controls.childId} controls={controls} book={book} island={unit.island} play={play} stop={stop} playingAudio={playingAudio} onPage={showStoryPage} onFinish={() => setStep(2)} />
  </div>
  return <div className="play-guide-flow stem-flow" role="dialog" aria-modal="true" aria-label={book.title} data-dev-only="true" data-step={step}>
    <button type="button" className="play-guide-close" aria-label="닫기" onClick={close}><X size={32} aria-hidden /></button>
    <div className="stem-board break-keep" data-pictures={pictureGroup || undefined} data-large-scenes={largeScenes || undefined}>
      <div className="stem-top"><Compass size={30} aria-hidden /><b lang="en">{book.title}</b>
        <ol aria-label="탐험 순서">{labels.map((label, i) => <li key={label} aria-label={label} aria-current={i === step ? 'step' : undefined}>{i < step ? <Check size={20} aria-hidden /> : i + 1}</li>)}</ol>
      </div>
      <h2 ref={heading} tabIndex={-1}>{labels[step] ?? '책에서 찾은 단서'}</h2>
      {step >= 2 && step <= 4 && <div className="stem-revisit">
        {step > 2 && <button type="button" disabled={busy || capturing} onClick={() => { deskAudio.reset(); setStep(step - 1) }}>
          <ArrowLeft aria-hidden /> 이전 선택
        </button>}
        <button type="button" disabled={busy || capturing} aria-haspopup="dialog" onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          revisit(step === 4 ? lastPicture : question?.pictures ? selected.at(-1) : undefined)
        }}>
          <BookOpen aria-hidden /> 책 다시 보기
        </button>
      </div>}
      {question && <>
        <p className="stem-prompt" lang="en">{question.en}</p>
        <p>{step === 0 ? '먼저 떠오르는 걸 골라 봐. 나중에 바꿔도 돼.' : question.count > 1 ? '순서대로 골라 봐. 다시 누르면 뺄 수 있어.' : '생각을 뒷받침하는 장면을 골라 봐.'}</p>
        {choices()}
        {pictureGroup && <button type="button" ref={sizeToggle} className="stem-scene-size" aria-pressed={largeScenes}
          aria-label="장면 크게 보기" onClick={() => setLargeScenes(!largeScenes)}>
          {largeScenes ? <Images aria-hidden /> : <ZoomIn aria-hidden />}
        </button>}
        <button type="button" className="stem-next" disabled={selected.length !== question.count} onClick={() => setStep(step + 1)}>{labels[step + 1]} <ArrowRight aria-hidden /></button>
      </>}
      {step === 4 && <>
        <p className="stem-prompt" lang="en">{unit.write}</p>
        <div className="stem-desk">
          <div><img src={picture.image} alt={picture.imageAlt} />
            <button ref={mic} type="button" disabled={busy} onClick={() => { deskAudio.reset(); if (waiting) recorder.cancel(); else if (recording) recorder.stopRecording(); else void recorder.start() }}>
              {waiting ? <><X aria-hidden /> 녹음 취소</> : recording ? <><Square aria-hidden /> 녹음 끝내기</> : <><Mic aria-hidden /> 말해 보기</>}
            </button>
            {recorder.recording && !capturing && <button type="button" disabled={busy} aria-pressed={deskAudio.mode === 'mine'} onClick={() => listen('mine')}>
              {deskAudio.mode === 'mine' ? <><Square aria-hidden /> 멈추기</> : <><Play aria-hidden /> 내 목소리</>}
            </button>}
            {recorder.status === 'unavailable' && <p role="status">마이크를 쓸 수 없어. 소리 내어 말한 뒤 써 봐.</p>}
          </div>
          <div>
            {reference && <div className="stem-source" ref={note} tabIndex={-1} role="group" aria-label="내가 고른 책 문장">
              <b><Pin aria-hidden size={18} /> {reference.page + 1}쪽 · {reference.sentence + 1}번째 문장</b>
              <blockquote lang="en">{reference.text}</blockquote>
              <div>
                {reference.audio && <button type="button" disabled={busy || capturing}
                  aria-pressed={deskAudio.mode === 'book'} onClick={() => listen('book')}>
                  {deskAudio.mode === 'book' ? <><Square aria-hidden /> 멈추기</> : <><Volume2 aria-hidden /> 책 소리</>}
                </button>}
                <button type="button" disabled={busy || capturing} aria-label="참고 문장 빼기" onClick={() => {
                  deskAudio.reset()
                  setSource(null)
                  heading.current?.focus()
                }}><X aria-hidden /></button>
              </div>
            </div>}
            {recorder.recording && !capturing && <div className="stem-take-actions">
              {reference?.audio && <button type="button" disabled={busy} aria-pressed={deskAudio.mode === 'compare'}
                aria-label={deskAudio.mode === 'compare' ? '비교 멈추기' : '책 소리 다음에 내 목소리 듣기'} onClick={() => listen('compare')}>
                {deskAudio.mode === 'compare' ? <><Square aria-hidden /> {deskAudio.message}</> : <><Volume2 aria-hidden /> 책 → 나</>}
              </button>}
              <button type="button" disabled={busy} aria-label="내 녹음 지우기" onClick={() => {
                deskAudio.reset()
                recorder.cancel()
                mic.current?.focus()
              }}><Trash2 aria-hidden /></button>
            </div>}
            <span role="status" className={deskAudio.mode ? 'kids-sr' : undefined}>{deskAudio.message}</span>
            {writing.map((line, i) => <label key={i}>문장 {i + 1}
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
            <p>책 이야기만 써 줘. 녹음은 이 기기에서만 들을 수 있어.</p></div>
        </div>
        {failed && <p role="alert">확인하지 못했어. 연결을 확인하고 다시 눌러 봐.</p>}
        <button type="button" className="stem-next" onClick={finish} disabled={busy || capturing || writing.some(line => !line.trim())}>{busy ? '확인 중' : '내 생각 확인하기'} <ArrowRight aria-hidden /></button>
      </>}
      {result && <>
        <div className="stem-clues" role="group" aria-label="질문별 단서">
          {(['find', 'really'] as const).map(key => <button type="button" key={key} aria-pressed={clue === key}
            onClick={() => setClue(key)}>
            {key === 'find' ? labels[2] : labels[3]}
          </button>)}
        </div>
        <p className="stem-prompt" lang="en" aria-live="polite">{unit[clue].en}</p>
        <StemPicks book={book} question={unit[clue]} picks={picks} revisit={revisit}
          prediction={clue === 'find' ? { question: unit.wonder, pick: answers[0][0] } : undefined} />
        <p role="status">{correct ? '책에서 찾은 단서와 일치해.' : '내 선택과 아래 단서를 비교해 봐.'}</p>
        <StemEvidence marks={marks} reviewing={review !== null} book={book} pages={result.evidence[clue]} onOpen={revisit} play={play} stop={stop} childId={controls.childId} />
        <p>{result.writingMatched ? '책에서 연습한 표현을 썼어.' : '준비된 표현과 다르게 썼어. 그림과 네 문장을 함께 읽어 봐.'}</p>
        {writing.map((line, i) => <p lang="en" key={i}>{line}</p>)}
        <button type="button" className="stem-next" onClick={close}><BookOpen aria-hidden /> 책장으로</button>
      </>}
    </div>
    {review !== null && <StoryReview page={review} book={book} unit={unit} play={play} stop={stop} controls={controls}
      playingAudio={playingAudio} pageActivity={result ? undefined : reviewActivity} onClose={leaveReview} />}
  </div>
}
