// apps/web/src/components/kids/papercut/motion/story-theatre/SelectedStory.tsx
'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { forSelectedBook } from './server/select'
import { finishStory } from './playback'
import '../day/day-motion.css'

type Props = {
  entry: ReturnType<typeof forSelectedBook>
  bookId: string
  base: string | null
  onExpose: () => void
  onEnd: (result: ReturnType<typeof finishStory>) => void
  renderExit: (skip: () => void) => ReactNode
}
// Mount once per opted-in turn. The owner supplies KidsHoldExit and the
// verified bucket prefix including /v1. Never fall back to a catalogue.
export function SelectedStory(props: Props) {
  const { entry, bookId, base } = props
  const [turn] = useState(() => ({ entry, base }))
  const initial = turn.entry
  const story =
    initial?.mode === 'movie' &&
    turn.base === base &&
    initial.story.sha256 === entry?.story.sha256 &&
    initial.story.bookId === bookId &&
    entry?.mode === 'movie' &&
    entry.story.bookId === bookId
      ? initial.story
      : null
  const src =
    story &&
    base &&
    /^(?:https:\/\/[^/]+\/|\/(?!\/))/.test(base) &&
    /^[a-z0-9-]+[.]mp4$/.test(story.file)
      ? base.replace(/\/$/, '') + '/' + story.file
      : null
  const video = useRef<HTMLVideoElement>(null)
  const latest = useRef(props)
  latest.current = props
  const stop = useRef(() => {})
  const done = useRef(false)
  const [closed, setClosed] = useState(false)
  const account = useRef<{ exposed: boolean; elapsed: number; ranges: [number, number][] }>({
    exposed: false,
    elapsed: 0,
    ranges: [],
  })
  const [ms, setMs] = useState(0)
  useEffect(() => {
    const v = video.current
    if (done.current) return
    let active = true
    const state = account.current
    let start: number | null = null
    let timer: ReturnType<typeof setTimeout>

    const pause = () => {
      if (start !== null) state.elapsed += performance.now() - start
      start = null
    }
    const audible = () => v && !v.muted && v.volume > 0
    function sample() {
      if (!v || !state.exposed || !audible()) return
      const played = v.played
      state.ranges = Array.from({ length: played.length }, (_, i) => [
        played.start(i) * 1000,
        played.end(i) * 1000,
      ])
    }
    function finish(ended = false) {
      if (!active || done.current) return
      done.current = true
      setClosed(true)
      clearTimeout(timer)
      pause()
      sample()
      v?.pause()
      latest.current.onEnd(
        finishStory(initial?.story ?? null, {
          exposed: state.exposed,
          displayedMs: state.elapsed,
          playedMs: state.ranges,
          reachedEnd: ended && !!audible(),
        })
      )
    }
    const skip = () => finish()
    stop.current = skip
    if (!src || !v || document.hidden || !audible()) {
      skip()
      return
    }
    function arm() {
      clearTimeout(timer)
      timer = setTimeout(skip, 8000)
    }
    const playing = () => {
      if (done.current) return
      if (document.hidden || !audible()) return skip()
      start ??= performance.now()
      if (!state.exposed) {
        state.exposed = true
        latest.current.onExpose()
      }
      arm()
    }
    let last = 0
    const update = () => {
      if (done.current) return
      const time = v.currentTime * 1000
      if (time > last) arm()
      last = time
      sample()
      setMs(time)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        skip()
      }
    }
    const visibility = () => {
      if (document.hidden) skip()
    }
    const events: Record<string, () => void> = {
      playing,
      timeupdate: update,
      ended: () => finish(true),
      error: skip,
      volumechange: () => {
        if (!audible()) skip()
      },
      pause,
      waiting: pause,
      seeking: skip,
    }
    for (const [event, fn] of Object.entries(events)) v.addEventListener(event, fn)
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('keydown', key)
    arm()
    try {
      v.play().catch(skip)
    } catch {
      skip()
    }
    return () => {
      pause()
      sample()
      active = false
      clearTimeout(timer)
      for (const [event, fn] of Object.entries(events)) v.removeEventListener(event, fn)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('keydown', key)
      v.pause()
    }
  }, [src, initial])
  if (closed || !story || !src) return null
  // Keep the whole answer out of the DOM until the narrator has finished it.
  // Listening credit still uses the original, unmodified speech intervals.
  const line = story.sentences.find(
    (s, i) =>
      ms < s.sceneEndMs &&
      ms >= (story.sentences[i - 1]?.text.trimEnd().endsWith('?') ? s.speechEndMs : s.speechStartMs)
  )
  return (
    <section className="pw-story" aria-label="보는 이야기" data-watch-story={story.storyId}>
      <video
        ref={video}
        className="pw-video"
        src={src}
        playsInline
        preload="auto"
        disablePictureInPicture
        tabIndex={-1}
        aria-hidden="true"
      />
      <p className="pw-caption" lang="en" aria-hidden="true" data-on={line ? '' : undefined}>
        {line?.text ?? ''}
      </p>
      <div className="pw-skip">{props.renderExit(() => stop.current())}</div>
    </section>
  )
}
