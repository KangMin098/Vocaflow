// apps/web/src/components/kids/papercut/motion/blend-b/SoundMeaning.tsx
'use client'
import { useEffect, useRef, useState, useCallback, type PointerEvent } from 'react'
import { Volume2, ArrowRight, X, Lightbulb, RotateCcw } from 'lucide-react'
import { Kitchen } from './Kitchen'
import { spelling, descriptions } from './session'
import { Workshop } from './Workshop'
import { Instrument } from './Instrument'
import { accepted } from './release'
import { listen, type Playback } from './listen'
import {
  MeaningSession,
  priorContrast,
  type PriorActivity,
  receive,
  releasedLesson,
  type Source,
  type Completion,
  type Entry,
  type Response,
} from './session'
import './stage.css'

type Exit = 'skip' | 'retry-mill' | 'done' | 'unavailable'
export type Exposure = Playback & { word: string; src: string; sha256: string; replay: boolean }
type Props = {
  onPresentation?: (interval: { start: number; end: number }) => void
  onPlayback?: (sample: Exposure) => void
  course: string
  event: Completion
  onExit: (reason: Exit) => void
  onResponse?: (response: Response) => void
}
// For CourseGameOffer. Caller still owns consent, day limits and prior-learning checks.
export function meaningConnection(
  source: Source & { pendingAssessment: boolean; completedBefore?: readonly PriorActivity[] }
) {
  if (
    source?.pendingAssessment !== false ||
    !priorContrast(source.course, source.completedBefore) ||
    !releasedLesson(source, accepted)
  )
    return undefined
  const { course, revision, activity } = source
  return { course, revision, activity, pendingAssessment: false, Meaning: SoundMeaning }
}

export function canShowMeaning(course: string, event: Completion) {
  return !!receive(course, event, accepted)
}

// Mount once per completed selected clip. The parent holds the mill until onExit.
export function SoundMeaning(props: Props) {
  const entry = receive(props.course, props.event, accepted)
  const skip = useRef(false)
  useEffect(() => {
    if (!entry && !skip.current) {
      skip.current = true
      props.onExit('unavailable')
    }
  }, [entry, props])
  if (!entry) return null
  return <Stage key={props.course + entry.made + props.event.replays + entry.retry} entry={entry} {...props} />
}

type Drag = { id: number; x: number; y: number; moved: boolean }
const art = '/kids/papercut/'
function Stage({ entry, onExit, onResponse, onPlayback, onPresentation }: Props & { entry: Entry }) {
  const [game] = useState(() => new MeaningSession(entry))
  const [, render] = useState(0)
  const update = () => render((n) => n + 1)
  const [reduced, setReduced] = useState(
    () => typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  const [images, setImages] = useState(false)
  const paperScene = entry.pair[0] !== 'ring'
  const [rig, setRig] = useState(paperScene)
  const keyboard = useRef(false)
  const ended = useRef(false),
    playing = useRef<AbortController>()
  const drag = useRef<Drag>(),
    drop = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLDivElement>(null)
  const exit = useRef(onExit)
  exit.current = onExit
  const leave = useCallback(
    (why: Exit) => {
      if (ended.current) return
      ended.current = true
      game.close()
      playing.current?.abort()
      update()
      exit.current(why)
    },
    [game]
  )
  const phase = game.phase
  const presentation = useRef(onPresentation)
  presentation.current = onPresentation
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const motion = () => setReduced(mq.matches)
    motion()
    const cancel = () => leave('skip')
    const visibility = () => {
      if (document.hidden) cancel()
    }
    const key = (e: KeyboardEvent) => {
      keyboard.current = true
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        cancel()
      }
    }
    const controller = new AbortController()
    const opts = { signal: controller.signal }
    mq.addEventListener('change', motion, opts)
    window.addEventListener('keydown', key, { ...opts, capture: true })
    window.addEventListener(
      'pointerdown',
      () => {
        keyboard.current = false
      },
      opts
    )
    window.addEventListener('pagehide', cancel, opts)
    document.addEventListener('visibilitychange', visibility, opts)
    visibility()
    void Promise.all(
      ['stage-stump-island1', 'home1-front'].map((name) => {
        const img = new Image()
        img.src = art + name + '.webp'
        return img.decode()
      })
    ).then(
      () => {
        if (!controller.signal.aborted) setImages(true)
      },
      () => {
        if (!controller.signal.aborted) leave('unavailable')
      }
    )
    return () => {
      controller.abort()
      playing.current?.abort()
    }
  }, [leave])
  useEffect(() => {
    if (phase === 'loading' && images && rig) {
      game.ready()
      update()
      return
    }
    if (phase === 'result' || phase === 'react') {
      const start = performance.now()
      const id = setTimeout(
        () => {
          if (game.settle() === 'retry-mill') leave('retry-mill')
          else update()
        },
        reduced ? 600 : paperScene ? 1900 : 1450
      )
      return () => {
        clearTimeout(id)
        const end = performance.now()
        if (end > start) {
          try {
            presentation.current?.({ start, end })
          } catch {
            // Measurements are local and never gate exit or retry.
          }
        }
      }
    }
    if (phase === 'loading' || phase === 'listening') {
      const id = setTimeout(() => leave('unavailable'), 8500)
      return () => clearTimeout(id)
    }
    if (!keyboard.current) return
    panel.current
      ?.querySelector<HTMLButtonElement>(phase === 'choose' ? '.bChoice' : '.bControl')
      ?.focus({ preventScroll: true })
  }, [game, phase, images, rig, leave, reduced, paperScene])
  async function hear() {
    if (drag.current) return
    const replay = game.phase === 'choose'
    const request = game.begin()
    if (!request) return
    update()
    const c = new AbortController()
    playing.current = c
    const ok = await listen(request.file, c.signal, (sample) => {
      if (!onPlayback) return
      const word = entry.pair.find((w) => entry.lesson.audio[w] === request.file)
      if (word) onPlayback({ ...sample, ...request.file, word, replay })
    }).catch(() => false)
    if (c.signal.aborted || !game.end(request.ticket, ok)) return
    if (!ok) leave('unavailable')
    else update()
  }
  function choose(index: number) {
    if (drag.current) return
    const value = game.pick(index)
    if (value) {
      update()
      onResponse?.(value)
    }
  }
  function clear(e: PointerEvent<HTMLButtonElement>) {
    if (e.pointerId !== drag.current?.id) return
    drag.current = undefined
    e.currentTarget.style.transform = ''
    e.currentTarget.style.zIndex = ''
  }
  if (phase === 'closed') return null
  const single = phase === 'result'
  const ready = phase === 'choose'
  return (
    <div
      className="blendB bWorld"
      ref={panel}
      role="group"
      aria-label="Listen and choose"
      style={{ backgroundImage: 'url(' + art + 'stage-stump-island1.webp)' }}
    >
      <div className="bLight" aria-hidden />
      <div className="bLeaves" style={{ backgroundImage: 'url(' + art + 'home1-front.webp)' }} />
      <button className="bClose" type="button" aria-label="Close" onClick={() => leave('skip')}>
        <X size={34} />
      </button>
      <div className="bDock" ref={drop}>
        {phase === 'loading' || phase === 'listening' ? (
          <Volume2 size={42} aria-label={phase === 'loading' ? 'Loading' : 'Listening'} />
        ) : game.active ? (
          <strong aria-live="polite">
            {spelling[game.active].map((part) => (
              <span key={part}>{part}</span>
            ))}
          </strong>
        ) : (
          <button
            type="button"
            className="bControl"
            onClick={() => void hear()}
            aria-label={ready ? 'Listen again' : 'Listen'}
          >
            <Volume2 size={38} />
          </button>
        )}
      </div>
      <div className="bFloor" style={{ visibility: phase === 'loading' ? 'hidden' : 'visible' }}>
        {game.choices.map((word, i) => (
          <button
            type="button"
            key={word}
            aria-label={descriptions[word]}
            disabled={!ready}
            className={
              'bChoice' + (game.hint === word ? ' bHelp' : '') + (single && game.active !== word ? ' bOff' : '')
            }
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0 || drag.current || !ready) return
              drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const d = drag.current
              if (!d || e.pointerId !== d.id) return
              const x = e.clientX - d.x,
                y = e.clientY - d.y
              if (Math.hypot(x, y) > 10) d.moved = true
              if (d.moved && !reduced) {
                e.currentTarget.style.transform = 'translate(' + x + 'px,' + y + 'px)'
                e.currentTarget.style.zIndex = '4'
              }
            }}
            onLostPointerCapture={clear}
            onPointerCancel={clear}
            onPointerUp={(e) => {
              const d = drag.current
              if (!d || e.pointerId !== d.id) return
              clear(e)
              const box = drop.current!.getBoundingClientRect()
              if (
                !d.moved ||
                (e.clientX >= box.left &&
                  e.clientX <= box.right &&
                  e.clientY >= box.top &&
                  e.clientY <= box.bottom)
              )
                choose(i)
            }}
            onClick={(e) => {
              if (!e.detail) choose(i)
            }}
          >
            {word === 'book' || word === 'cook' ? (
              <Kitchen word={word} active={game.active === word} reduced={reduced} />
            ) : word !== 'sing' && word !== 'ring' ? (
              <Workshop word={word} active={game.active === word} reduced={reduced} />
            ) : (
              <Instrument
                word={word}
                active={game.active === word}
                quiet={!game.active}
                reduced={reduced}
                atlas={art + 'friends/squirrel-atlas.webp'}
                onReady={() => setRig(true)}
                onError={() => leave('unavailable')}
              />
            )}
          </button>
        ))}
      </div>
      <div className="bActions">
        {phase === 'retry' && (
          <button className="bControl" type="button" onClick={() => void hear()}>
            <RotateCcw />
            Try again
          </button>
        )}
        {game.canHelp && (
          <button
            type="button"
            onClick={() => {
              if (!drag.current) {
                game.help()
                update()
              }
            }}
          >
            <Lightbulb />
            Hint
          </button>
        )}
        {phase === 'done' && (
          <button type="button" className="bControl" onClick={() => leave('done')}>
            Done
            <ArrowRight />
          </button>
        )}
      </div>
    </div>
  )
}
