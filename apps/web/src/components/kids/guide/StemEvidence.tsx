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
  return <dialog className="stem-practice" style={readingSpace(prefs)} ref={dialog} aria-label="한 문장 따라 말하기"
    onCancel={event => { event.preventDefault(); event.stopPropagation(); close() }}>
    <header><Speech aria-hidden size={32} />따라 말하기<button type="button" aria-label="연습 닫기" onClick={close}><X aria-hidden /></button></header>
    <img src={line.page.image} alt="" />
    <p lang="en" data-active={speaking === 'book' || undefined} style={{ fontSize: 24 * prefs.size }}>{line.text}</p>
    <div className="stem-practice-tools">
      {repeat ? <>
        <button type="button" className="stem-stop" onClick={interrupt}><Square aria-hidden />멈추기</button>
        {repeat.advance && <button type="button" className="stem-ready" onClick={repeat.advance}><Speech aria-hidden />다 말했어요</button>}
      </> : speaking ? <button type="button" className="stem-stop" onClick={interrupt}><Square aria-hidden />{speaking === 'book' ? '책 소리' : '내 목소리'} 멈추기</button> : <>
        {!waiting && !recording && <button type="button" className="stem-model" onClick={() => listen('book')}><Volume2 aria-hidden />책 소리</button>}
        {!waiting && !recording && <button type="button" className="stem-repeat" onClick={() => rehearse(1)}><Speech aria-hidden />{rounds}번 따라 말하기</button>}
        {recorder.recording && !recording && !waiting ? <>
          <button type="button" className="stem-take" onClick={() => listen('mine')}><Play aria-hidden />내 목소리</button>
          <button type="button" className="stem-compare" aria-label="책 소리 다음에 내 목소리 듣기" onClick={() => listen('book', true)}>
            <Volume2 aria-hidden /><ArrowRight aria-hidden /><Mic aria-hidden />이어 듣기
          </button>
          <button type="button" aria-label="내 녹음 지우기" onClick={recorder.cancel}><Trash2 aria-hidden /></button>
        </> : <button type="button" className="stem-compare" onClick={() => {
          setFailed(false)
          if (waiting) recorder.cancel()
          else if (recording) recorder.stopRecording()
          else void recorder.start()
        }}>{waiting ? <><X aria-hidden />녹음 취소</> : recording ? <><Square aria-hidden />녹음 끝내기</> : <><Mic aria-hidden />녹음하기</>}</button>}
      </>}
    </div>
    <p role="status">{repeat ? `${repeat.round} / ${rounds} · ${repeat.advance ? '이제 소리 내어 말해 봐.' : '책 소리를 들어 봐.'}` : failed ? '재생하지 못했어. 다시 들어 봐.' : recorder.status === 'unavailable' ? '마이크 없이 소리 내어 말해 봐.' : '녹음은 이 기기에서만 들을 수 있고 연습을 닫으면 지워져.'}</p>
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
      aria-label={`${label}, ${page}쪽 다시 보기`}>
      <b>{label}</b><img src={book.pages[page - 1].image} alt="" /><span><BookOpen size={19} aria-hidden />{page}쪽</span>
    </button>
    return <div className="stem-thoughts" role="group" aria-label="읽기 전과 후의 내 선택">
      {before === after ? scene('읽기 전과 후', after) : <>
        {scene('읽기 전', before)}<ArrowRight aria-hidden />{scene('읽은 뒤', after)}
      </>}
    </div>
  }
  return <div className="stem-picks" role="group" aria-label="내가 고른 답">
    <b>내 선택</b>
    {picks.map((value, i) => question.pictures && typeof value === 'number' ?
      <button key={value} type="button" aria-haspopup="dialog" onClick={event => { event.currentTarget.focus({ preventScroll: true }); revisit(value) }} aria-label={`내 선택 ${i + 1}번째, ${value}쪽 다시 보기`}>
        <img alt="" src={book.pages[value - 1].image} />{value}쪽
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
        <ReaderArt src={page.image} alt={page.imageAlt} label={n + '쪽 그림 확대'} onOpen={() => {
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
          }}><BookOpen aria-hidden /> {n}쪽 펼치기</button> : <b>{n}쪽</b>}
          {clips.length > 1 && clips.every(clip => clip.audio) && <button type="button" className="stem-listen-page"
            aria-label={n + '쪽 전체 ' + (whole ? '멈추기' : '듣기')} aria-pressed={whole} onClick={() => listen(n, clips)}>
            {whole ? <Square aria-hidden /> : <Play aria-hidden />}{whole ? '멈추기' : '한 쪽 듣기'}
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
                  <span className="kids-sr">{n}쪽 {i + 1}번째 {selected ? '멈추기' : '듣기'} </span>
                  <span lang="en">{text}</span>
                </button> : <div className="stem-line">
                  <BookOpen size={24} aria-hidden /><span className="kids-sr">글로 읽기 </span><span lang="en">{text}</span>
                </div>}
                {marks && aligned && <button type="button" className="stem-mark" aria-pressed={marked}
                  aria-label={`${n}쪽 ${i + 1}번째 문장 표시 ${text}`} onClick={() => marks.toggle(markId)}>
                  <Highlighter aria-hidden />
                </button>}
              </div>
              {audio && clear && heard.has(id + audio) && <button type="button" className="stem-practice-open"
                aria-label={`${n}쪽 ${i + 1}번째 문장 따라 말하기`} aria-haspopup="dialog" onClick={event => {
                  event.currentTarget.focus({ preventScroll: true })
                  ticket.current++
                  stop()
                  setActive(null)
                  setFailed(false)
                  setPractice({ page, text, audio, seconds: clear.seconds })
                }}><Speech aria-hidden /> 따라 말하기</button>}
            </Fragment>
          })}
        </figcaption>
      </figure>
    })}</div>
    {practice && <StemLinePractice line={practice} childId={childId} play={play} stop={stop} close={() => setPractice(null)} />}
    {failed && <p role="status">소리를 불러오지 못했어. 그림과 글에서 단서를 찾아보자.</p>}
  </>
}
