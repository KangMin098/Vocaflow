// apps/web/src/components/explainer-video/ExplainerPlayer.tsx
'use client'
// 설명 영상 공통 틀(구간 설계 5막) — 파일이 아니라 코드로 그리는 장면을 시간축 위에서 재생한다.
// 「길」 첫 순간 장면(GuideSceneV2)과 같은 방식: 장면은 진행도 p 하나로 그려지고, 재생기는 시간만 옮긴다.
//
//  · 자동재생 없음 · 반복 없음 — 누른 사람만 보고, 끝나면 멈춘다(ComponentVideo 와 같은 Calm 규칙).
//  · 재생 전에는 포스터 장면(끝 상태 정지 화면)과 44px 이상 재생 단추.
//  · 자막만(음성 없음) — 화면 아래 한 줄, 전문은 화면 읽기 프로그램용 목록으로.
//  · 키보드: Space·K 재생/일시정지 · ←/→ 이전/다음 장면 · Home/End. 장면 표시줄 단추로도 이동.
//  · 동작 줄이기: 장면 안 이동을 없애고(p=1) 장면 전환만 남긴다 — 끄기가 아니라 낮추기.
//  · 등록되지 않았거나 입력이 모자란 편은 아무것도 그리지 않는다.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'

import { fillCaption, isReady, keyAction, mmss, sceneAt, sceneStart, totalSeconds } from '@/lib/explainer-video/timeline'
import type { ExplainerInput, ExplainerKey } from '@/lib/explainer-video/types'

import { explainerEntry } from './registry'
import type { ExplainerEntry } from './scene-types'

export interface ExplainerPlayerProps {
  videoKey: ExplainerKey
  input: ExplainerInput
  className?: string
}

export function ExplainerPlayer({ videoKey, input, className }: ExplainerPlayerProps) {
  const entry = explainerEntry(videoKey)
  if (!entry || !isReady(entry.storyboard, input)) return null
  return <Player entry={entry} input={input} className={className} />
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const on = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

const BTN =
  'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]'

function Player({ entry, input, className }: { entry: ExplainerEntry; input: ExplainerInput; className?: string }) {
  const { storyboard: sb, Scene } = entry
  const total = totalSeconds(sb)
  const reduced = usePrefersReducedMotion()
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const ended = started && t >= total

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      setT((prev) => Math.min(total, prev + dt))
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [playing, total])

  useEffect(() => {
    if (playing && t >= total) setPlaying(false)
  }, [playing, t, total])

  const play = useCallback(() => {
    setStarted(true)
    setT((prev) => (prev >= total ? 0 : prev))
    setPlaying(true)
    frameRef.current?.focus({ preventScroll: true })
  }, [total])

  const toggle = useCallback(() => {
    if (playing) setPlaying(false)
    else play()
  }, [playing, play])

  const jump = useCallback(
    (index: number) => {
      const i = Math.max(0, Math.min(sb.scenes.length - 1, index))
      setStarted(true)
      setT(sceneStart(sb, i))
    },
    [sb],
  )

  const { index, p } = started ? sceneAt(sb, t) : { index: sb.posterScene, p: 1 }
  const scene = sb.scenes[index]!

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    // 단추 위 Space/Enter 는 단추가 처리한다
    if ((e.target as HTMLElement).tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return
    const a = keyAction(e.key)
    if (!a) return
    e.preventDefault()
    if (a === 'toggle') toggle()
    else if (a === 'prev') jump(index - (p < 0.15 ? 1 : 0))
    else if (a === 'next') jump(index + 1)
    else if (a === 'start') jump(0)
    else {
      setStarted(true)
      setPlaying(false)
      setT(total)
    }
  }

  const caption = fillCaption(scene, input.slots)
  const titleId = `explainer-${sb.key}-title`

  return (
    <figure className={`m-0 ${className ?? ''}`} aria-labelledby={titleId} onKeyDown={onKeyDown}>
      <div
        ref={frameRef}
        tabIndex={-1}
        data-explainer={sb.key}
        data-scene={scene.id}
        // 좁은 화면은 세로가 긴 비율로 높이를 확보한다 — 최소 높이를 고정하면 16:10 비율이 폭을 밀어
        //   375px 에서 가로 넘침이 났다(5막 재생 검증 2026-12-05).
        className="relative aspect-[4/5] w-full overflow-hidden rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--p)] sm:aspect-[16/10]"
      >
        <div
          key={`${index}-${reduced ? 'r' : 'm'}`}
          className="absolute inset-x-0 top-0 bottom-[56px]"
          style={{ animation: started ? 'vf-fade var(--dur-normal) var(--ease) both' : undefined }}
        >
          <Scene sceneId={scene.id} p={reduced || !started ? 1 : p} input={input} reduced={reduced} />
        </div>

        {/* 자막 — 한 줄, 장면이 바뀔 때만 읽어 준다 */}
        <p
          aria-live={started ? 'polite' : 'off'}
          className="absolute inset-x-0 bottom-0 flex min-h-[56px] items-center justify-center break-keep bg-[color-mix(in_srgb,var(--t1)_82%,transparent)] px-4 text-center font-display text-[15px] font-[600] leading-snug text-[var(--ti)]"
        >
          {started ? caption : sb.title}
        </p>

        {!started && (
          <button
            type="button"
            onClick={play}
            aria-label={`${sb.title} 설명 영상 재생 · ${mmss(total)} · 자막만`}
            className={`${BTN} absolute left-1/2 top-[calc(50%-28px)] h-[64px] w-[64px] -translate-x-1/2 -translate-y-1/2 bg-[var(--p)] text-[var(--on-p)] shadow-[var(--sh-md)]`}
          >
            <Play size={26} aria-hidden />
          </button>
        )}
        {!started && (
          <span className="pointer-events-none absolute right-2 top-2 rounded-[var(--r-sm)] bg-[color-mix(in_srgb,var(--t1)_72%,transparent)] px-2 py-0.5 font-mono text-[12px] tabular-nums text-[var(--ti)]">
            {mmss(total)}
          </span>
        )}
      </div>

      {/* 조작 줄 — 재생/일시정지 · 장면 표시줄 · 시간 */}
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={ended ? () => { jump(0); play() } : toggle}
          aria-label={ended ? '처음부터 다시 보기' : playing ? '일시정지' : '재생'}
          aria-keyshortcuts="Space K"
          className={`${BTN} shrink-0 border border-[var(--bd)] bg-[var(--bg)] text-[var(--t1)] hover:bg-[var(--bg2)]`}
        >
          {ended ? <RotateCcw size={18} aria-hidden /> : playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
        </button>
        <ol aria-label="장면" className="flex min-w-0 flex-1 gap-[3px]">
          {sb.scenes.map((s, i) => {
            const fill = !started ? 0 : i < index ? 1 : i === index ? p : 0
            return (
              <li key={s.id} className="min-w-[44px]" style={{ flexGrow: s.seconds, flexBasis: 0 }}>
                <button
                  type="button"
                  onClick={() => jump(i)}
                  aria-label={`장면 ${i + 1}: ${fillCaption(s, input.slots) ?? s.id}`}
                  aria-current={started && i === index ? 'step' : undefined}
                  className="group flex min-h-[44px] w-full items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--p)]"
                >
                  <span className="relative block h-[6px] w-full overflow-hidden rounded-full bg-[var(--bd)] group-hover:h-[8px]">
                    <span className="absolute inset-y-0 left-0 bg-[var(--p)]" style={{ width: `${fill * 100}%` }} />
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        {/* 좁은 화면은 장면 단추 44px 자리를 위해 시간 표시를 뺀다(포스터에 길이가 있다) */}
        <span className="hidden shrink-0 font-mono text-[12px] tabular-nums text-[var(--t2)] sm:inline">
          {mmss(started ? t : 0)} / {mmss(total)}
        </span>
      </div>

      <figcaption className="mt-1 break-keep text-[13px] leading-relaxed text-[var(--t2)]">
        <span id={titleId} className="font-[600] text-[var(--t1)]">
          {sb.title}
        </span>{' '}
        · {sb.summary}
      </figcaption>
      <ol className="sr-only" aria-label={`${sb.title} 자막 전문`}>
        {sb.scenes.map((s) => {
          const c = fillCaption(s, input.slots)
          return c ? <li key={s.id}>{c}</li> : null
        })}
      </ol>
    </figure>
  )
}
