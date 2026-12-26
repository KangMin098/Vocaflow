// apps/web/src/components/kids/guide/StemEvidence.tsx
'use client'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, Highlighter, Mic, Play, Speech, Square, Trash2, Volume2, X } from 'lucide-react'
import type { StemPick, StemQuestion } from '@/lib/play-content/stem-view'
import type { GuideBook, PlayClip } from './guide-types'
import { useVoiceRecorder } from '../useVoiceRecorder'
import { echoPauseMs, sentenceWords, splitSentences } from '@/lib/play-content/sentences'
import { readingSpace, speakingRatio, useReaderSettings } from './ReaderSettings'
import type { useSentenceMarks } from './ReaderHighlights'
import { ReaderArt } from './ReaderArt'

type Page = GuideBook['pages'][number]

function lines(page: Page) {
  const clean = (value: string) => value.trim().replace(/\s+/g, ' ')
  if (page.voice?.length && clean(page.voice.map(v => v.text).join(' ')) === clean(page.text)) {
    return page.voice.map(v => ({ text: v.text, audio: v.clear?.url ?? null }))
  }
  return [{ text: page.text, audio: page.voice?.length ? null : page.audio }]
}

const rounds = 3
interface PracticeLine { seconds: number; text: string; audio: string; page: Page }

function StemLinePractice({ line, play, stop, childId, close }: {
  line: PracticeLine; play: PlayClip; stop: () => void; childId: string; close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { prefs } = useReaderSettings(childId)
  const recorder = useVoiceRecorder()
  const recording = recorder.status === 'recording'
  const waiting = recorder.status === 'requesting' || recorder.status === 'finalizing'
  const [speaking, setSpeaking] = useState<'book' | 'mine' | null>(null)
  const [failed, setFailed] = useState(false)
  const [repeat, setRepeat] = useState<{ round: number; advance?: () => void } | null>(null)
  const generation = useRef(0)
  useEffect(() => {
    if (!repeat?.advance || prefs.manualTurns) return
    const delay = echoPauseMs(line.seconds, sentenceWords(line.text).length, speakingRatio(prefs.extraTime))
    const timer = setTimeout(repeat.advance, delay)
    return () => clearTimeout(timer)
  }, [repeat, line, prefs.manualTurns, prefs.extraTime])
  const focusTarget = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (!focusTarget.current) return
    const el = dialog.current?.querySelector<HTMLButtonElement>(repeat?.advance ? '.stem-ready' : speaking ? '.stem-stop' : focusTarget.current)
    el?.focus()
    if (!speaking && !repeat) focusTarget.current = null
  }, [speaking, repeat])
  function interrupt() {
    generation.current++
    setRepeat(null)
    stop()
    setSpeaking(null)
    setFailed(false)
  }
  useLayoutEffect(() => {
    const el = dialog.current!
    const session = generation
    el.showModal()
    const hide = () => { if (document.visibilityState === 'hidden') interrupt() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      session.current++
      document.removeEventListener('visibilitychange', hide)
      stop()
      el.close()
    }
  }, [stop]) // eslint-disable-line react-hooks/exhaustive-deps
  function rehearse(round: number) {
    interrupt()
    focusTarget.current = '.stem-repeat'
    const id = generation.current
    setRepeat({ round })
    setSpeaking('book')
    play(line.audio, { rate: prefs.speed, onEnd: ok => {
      if (id !== generation.current) return
      setSpeaking(null)
      if (!ok) { setRepeat(null); setFailed(true); return }
      setRepeat({ round, advance: () => {
        if (id !== generation.current) return
        if (round < rounds) rehearse(round + 1)
        else interrupt()
      } })
    } })
  }
  function listen(source: 'book' | 'mine', compare = false) {
    interrupt()
    focusTarget.current = compare ? '.stem-compare' : source === 'book' ? '.stem-model' : '.stem-take'
    const id = generation.current
    function start(turn: 'book' | 'mine') {
      const src = turn === 'book' ? line.audio : recorder.recording
      if (!src) return
      setSpeaking(turn)
      play(src, { rate: turn === 'book' ? prefs.speed : 1, onEnd: ok => {
        if (id !== generation.current) return
        if (ok && compare && turn === 'book') { start('mine'); return }
        setSpeaking(null)
        setFailed(!ok)
      } })
    }
    start(source)
  }
  return <dialog className="stem-practice" style={readingSpace(prefs)} ref={dialog} aria-label="Say one sentence" lang="en"
    onCancel={event => { event.preventDefault(); event.stopPropagation(); close() }}>
    <header><Speech aria-hidden size={32} />Say it with me<button type="button" aria-label="Close practice" onClick={close}><X aria-hidden /></button></header>
    <img src={line.page.image} alt="" />
    <p lang="en" data-active={speaking === 'book' || undefined} style={{ fontSize: 24 * prefs.size }}>{line.text}</p>
    <div className="stem-practice-tools">
      {repeat ? <>
        <button type="button" className="stem-stop" onClick={interrupt}><Square aria-hidden />Stop</button>
        {repeat.advance && <button type="button" className="stem-ready" onClick={repeat.advance}><Speech aria-hidden />I said it</button>}
      </> : speaking ? <button type="button" className="stem-stop" onClick={interrupt}><Square aria-hidden />Stop {speaking === 'book' ? 'book voice' : 'my voice'}</button> : <>
        {!waiting && !recording && <button type="button" className="stem-model" onClick={() => listen('book')}><Volume2 aria-hidden />Book voice</button>}
        {!waiting && !recording && <button type="button" className="stem-repeat" onClick={() => rehearse(1)}><Speech aria-hidden />Say it {rounds} times</button>}
        {recorder.recording && !recording && !waiting ? <>
          <button type="button" className="stem-take" onClick={() => listen('mine')}><Play aria-hidden />My voice</button>
          <button type="button" className="stem-compare" aria-label="Hear the book, then my voice" onClick={() => listen('book', true)}>
            <Volume2 aria-hidden /><ArrowRight aria-hidden /><Mic aria-hidden />Book, then me
          </button>
          <button type="button" aria-label="Delete my recording" onClick={recorder.cancel}><Trash2 aria-hidden /></button>
        </> : <button type="button" className="stem-compare" onClick={() => {
          setFailed(false)
          if (waiting) recorder.cancel()
          else if (recording) recorder.stopRecording()
          else void recorder.start()
        }}>{waiting ? <><X aria-hidden />Cancel</> : recording ? <><Square aria-hidden />Stop recording</> : <><Mic aria-hidden />Record</>}</button>}
      </>}
    </div>
    <p role="status">{repeat ? `${repeat.round} / ${rounds} · ${repeat.advance ? 'Now say it out loud.' : 'Listen to the book.'}` : failed ? 'It did not play. Try again.' : recorder.status === 'unavailable' ? 'No mic? Just say it out loud.' : 'Your recording stays on this device and goes away when you close.'}</p>
  </dialog>
}

/** 같은 장면에서 한 번씩 고른 경우에만 읽기 전과 후를 연결한다. 예상은 채점하지 않는다. */
export function StemPicks({ book, question, picks, prediction, revisit }: {
  book: GuideBook
  question: StemQuestion
  picks: StemPick[]
  prediction?: { question: StemQuestion; pick: StemPick }
  revisit: (page: number) => void
}) {
  const before = prediction?.pick
  const after = picks[0]
  if (prediction?.question.pictures && question.pictures && question.count === 1 && prediction.question.count === 1 &&
    typeof before === 'number' && typeof after === 'number' &&
    prediction.question.choices.length === question.choices.length &&
    prediction.question.choices.every(choice => question.choices.includes(choice))) {
    const scene = (label: string, page: number) => <button type="button" aria-haspopup="dialog" onClick={event => { event.currentTarget.focus({ preventScroll: true }); revisit(page) }}
      aria-label={`${label}, open page ${page}`}>
      <b>{label}</b><img src={book.pages[page - 1].image} alt="" /><span><BookOpen size={19} aria-hidden />Page {page}</span>
    </button>
    return <div className="stem-thoughts" role="group" aria-label="My picks before and after reading" lang="en">
      {before === after ? scene('Before and after', after) : <>
        {scene('Before', before)}<ArrowRight aria-hidden />{scene('After', after)}
      </>}
    </div>
  }
  return <div className="stem-picks" role="group" aria-label="My picks" lang="en">
    <b>My picks</b>
    {picks.map((value, i) => question.pictures && typeof value === 'number' ?
      <button key={value} type="button" aria-haspopup="dialog" onClick={event => { event.currentTarget.focus({ preventScroll: true }); revisit(value) }} aria-label={`My pick ${i + 1}, open page ${value}`}>
        <img alt="" src={book.pages[value - 1].image} />Page {value}
      </button> : <span key={value} lang="en">{value}</span>)}
  </div>
}

/** 제출 뒤에만 보여 주는 근거. 듣기는 응답이나 읽기 기록을 만들지 않는다. */
export function StemEvidence({ book, marks, pages, play, stop, childId, onOpen, reviewing = false }: {
  marks?: ReturnType<typeof useSentenceMarks>
  book: GuideBook; pages: number[]; play: PlayClip; stop: () => void; childId: string; onOpen?: (page: number) => void; reviewing?: boolean
}) {
  const { prefs } = useReaderSettings(childId, reviewing)
  const [practice, setPractice] = useState<PracticeLine | null>(null)
  const [heard, setHeard] = useState<Set<string>>(() => new Set())
  const [active, setActive] = useState<{ id: string; whole: boolean } | null>(null)
  const [failed, setFailed] = useState(false)
  const ticket = useRef(0)
  const priorPages = useRef(pages)
  useLayoutEffect(() => {
    if (!reviewing && priorPages.current === pages) return
    priorPages.current = pages
    ticket.current++
    stop()
    setActive(null)
    setFailed(false)
  }, [pages, stop, reviewing])
  useEffect(() => {
    const session = ticket
    const hide = () => {
      if (document.visibilityState === 'hidden') {
        session.current++
        stop()
        setActive(null)
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      session.current++
      stop()
    }
  }, [stop])
  function listen(n: number, clips: ReturnType<typeof lines>, index?: number) {
    const current = ++ticket.current
    stop()
    setFailed(false)
    setActive(null)
    const whole = index === undefined
    if (whole ? active?.whole && active.id.startsWith(n + '-') : active?.id === n + '-' + index) return
    function next(i: number) {
      const src = clips[i]?.audio
      if (!src) return
      const id = n + '-' + i
      setActive({ id, whole })
      play(src, { rate: prefs.speed, onEnd: ok => {
        if (current !== ticket.current) return
        if (ok) {
          setHeard(prev => new Set(prev).add(id + src))
          if (whole && i + 1 < clips.length) { next(i + 1); return }
        }
        setActive(null)
        setFailed(!ok)
      } })
    }
    next(index ?? 0)
  }
  return <>
    <div className="stem-evidence" style={readingSpace(prefs)}>{pages.map(n => {
      const page = book.pages[n - 1]
      if (!page) return null
      const clips = lines(page)
      const sentences = splitSentences(page.text)
      const aligned = sentences.length === clips.length && clips.every((clip, i) =>
        clip.text.trim().replace(/\s+/g, ' ') === sentences[i])
      const speaking = active?.id.startsWith(n + '-')
      const whole = !!(speaking && active?.whole)
      return <figure key={n} data-speaking={speaking || undefined}>
        <ReaderArt src={page.image} alt={page.imageAlt} label={'Zoom page ' + n + ' picture'} onOpen={() => {
          ticket.current++
          stop()
          setActive(null)
          setFailed(false)
        }} />
        <figcaption style={{ fontSize: `${prefs.size}em` }}>
          {onOpen ? <button type="button" className="stem-open-page" aria-haspopup="dialog" onClick={event => {
            event.currentTarget.focus({ preventScroll: true })
            ticket.current++
            setActive(null)
            setFailed(false)
            onOpen(n)
          }}><BookOpen aria-hidden /> Open page {n}</button> : <b>Page {n}</b>}
          {clips.length > 1 && clips.every(clip => clip.audio) && <button type="button" className="stem-listen-page"
            aria-label={(whole ? 'Stop page ' : 'Hear page ') + n} aria-pressed={whole} onClick={() => listen(n, clips)}>
            {whole ? <Square aria-hidden /> : <Play aria-hidden />}{whole ? 'Stop' : 'Hear page'}
          </button>}
          {clips.map(({ text, audio }, i) => {
            const id = n + '-' + i
            const clear = page.voice?.[i]?.clear
            const selected = active?.id === id
            const markId = (n - 1) + '-' + i
            const marked = aligned && marks?.ids.has(markId)
            return <Fragment key={id}>
              <div className="stem-line-row" data-marked={marked || undefined}>
                {audio ? <button type="button" className="stem-line" aria-pressed={selected}
                  onClick={() => listen(n, clips, i)}>
                  {selected ? <Square size={24} aria-hidden /> : <Volume2 size={24} aria-hidden />}
                  <span className="kids-sr">Page {n}, sentence {i + 1}: {selected ? 'stop' : 'hear'} </span>
                  <span lang="en">{text}</span>
                </button> : <div className="stem-line">
                  <BookOpen size={24} aria-hidden /><span className="kids-sr">Read </span><span lang="en">{text}</span>
                </div>}
                {marks && aligned && <button type="button" className="stem-mark" aria-pressed={marked}
                  aria-label={`Mark page ${n}, sentence ${i + 1}: ${text}`} onClick={() => marks.toggle(markId)}>
                  <Highlighter aria-hidden />
                </button>}
              </div>
              {audio && clear && heard.has(id + audio) && <button type="button" className="stem-practice-open"
                aria-label={`Say page ${n}, sentence ${i + 1} with me`} aria-haspopup="dialog" onClick={event => {
                  event.currentTarget.focus({ preventScroll: true })
                  ticket.current++
                  stop()
                  setActive(null)
                  setFailed(false)
                  setPractice({ page, text, audio, seconds: clear.seconds })
                }}><Speech aria-hidden /> Say it with me</button>}
            </Fragment>
          })}
        </figcaption>
      </figure>
    })}</div>
    {practice && <StemLinePractice line={practice} childId={childId} play={play} stop={stop} close={() => setPractice(null)} />}
    {failed && <p role="status">The sound did not load. Look for clues in the pictures and words.</p>}
  </>
}
