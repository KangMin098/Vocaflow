// apps/web/src/components/csat/goal/flow/GoalFlow.tsx
'use client'
// 「길」 첫 순간 — 점 하나 = 내가 푼 문항 하나. 응답 → 능력 → 안정 → 먼저 → 교재 → 길, 같은 점이 끝까지 이어진다.
// 승인 정답(motion-ref/flow.html)과 같은 방식: canvas 2D 한 장 · 장면 목표 상태 + 보간(scenes.ts). 값은 모두 자료로 받는다.
// 처음 보일 때 한 번 자동 재생 · 재생/멈춤 · 장면 막대 · 화면 누름(왼쪽 30% 이전) · 좌우 화살표. 동작 줄이기: 자동 재생 없이 바로 바뀜.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { build, clamp, HOLD, lerp, makeMeasure, MOVE, N, render, SCENE_NAMES, sayOf, type Built } from './scenes'
import type { FlowData } from './types'
import s from './goal-flow.module.css'

export interface GoalFlowHandle { renderAt: (u: number) => void }

export function GoalFlow({ data, onEvidence, evidenceOpen, onOpenLesson, style }: {
  data: FlowData
  /** 검수용 크기 지정(기본은 화면 높이의 75% · 최소 520px) */
  style?: CSSProperties
  /** 장면 3 · 4 「근거 보기」 — 기존 근거 펼침에 잇는다 */
  onEvidence?: () => void
  evidenceOpen?: boolean
  /** 장면 4 「이 꼭지 열기」 — 기존 교재 열기에 잇는다(교재가 있을 때만) */
  onOpenLesson?: () => void
}) {
  const say = useMemo(() => sayOf(data), [data])
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const bars = useRef<(HTMLElement | null)[]>([])
  const [scene, setScene] = useState(0)
  const [playing, setPlayingState] = useState(false)
  const st = useRef({ u: 0, target: 0, from: 0, moveT: 1, playing: false, holdLeft: HOLD, last: 0, raf: 0, built: null as Built | null, dpr: 1, family: 'sans-serif', reduce: false, started: false })
  const api = useRef<{ go: (i: number, user: boolean) => void; kick: () => void; setPlaying: (v: boolean) => void } | null>(null)

  useEffect(() => {
    const S = st.current
    const cv = canvas.current!, el = stage.current!
    const cx = cv.getContext('2d')
    if (!cx) return
    S.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const draw = () => { if (S.built) render(cx, S.built, S.dpr, S.family, S.u); bars.current.forEach((b, i) => { if (b) b.style.transform = `scaleX(${clamp(S.u - i + 1, 0, 1)})` }) }
    const size = () => {
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) return
      S.dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      cv.width = Math.round(r.width * S.dpr); cv.height = Math.round(r.height * S.dpr)
      S.family = getComputedStyle(el).fontFamily || 'sans-serif'
      S.built = build(data, r.width, r.height, makeMeasure(cx, S.family))
      draw()
    }
    const setPlaying = (v: boolean) => { S.playing = v; setPlayingState(v) }
    const frame = (ts: number) => {
      const dt = Math.min(ts - S.last, 60); S.last = ts
      if (S.moveT < 1) { const span = Math.max(Math.abs(S.target - S.from), 1); S.moveT = Math.min(1, S.moveT + dt / (MOVE * Math.sqrt(span))); S.u = lerp(S.from, S.target, S.moveT) }
      else if (S.playing) { S.holdLeft -= dt; if (S.holdLeft <= 0) { if (S.target < N - 1) go(S.target + 1, false); else setPlaying(false) } }
      draw()
      // 움직임도 재생도 없으면 그리기를 멈춘다(쉬는 동안 CPU 0)
      if (S.moveT < 1 || S.playing) S.raf = requestAnimationFrame(frame); else S.raf = 0
    }
    const kick = () => { if (!S.raf) S.raf = requestAnimationFrame((t) => { S.last = t; frame(t) }) }
    const go = (i: number, user: boolean) => {
      i = clamp(i, 0, N - 1)
      if (user) setPlaying(false)
      S.from = S.u; S.target = i; S.moveT = S.reduce ? 1 : 0; S.holdLeft = HOLD
      if (S.reduce) S.u = i
      setScene(i); draw(); kick()
    }
    api.current = { go, kick, setPlaying }
    ;(root.current as unknown as { renderAt?: (u: number) => void }).renderAt = (v: number) => { setPlaying(false); S.u = v; S.from = v; S.target = Math.round(v); S.moveT = 1; draw() }
    const ro = new ResizeObserver(size)
    ro.observe(el)
    let io: IntersectionObserver | null = null
    const fonts = document.fonts?.ready ?? Promise.resolve()
    void fonts.then(() => {
      size()
      if (S.reduce || S.started) return
      // 처음 보일 때 한 번 자동 재생
      io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && !S.started) { S.started = true; setPlaying(true); S.holdLeft = HOLD; kick(); io?.disconnect() } }, { threshold: 0.5 })
      io.observe(el)
    })
    return () => { ro.disconnect(); io?.disconnect(); if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0 }
  }, [data])

  const togglePlay = () => {
    const S = st.current, a = api.current
    if (!a) return
    if (!S.playing && S.target >= N - 1 && S.moveT >= 1) { a.go(0, false) }
    a.setPlaying(!S.playing); S.holdLeft = 600; a.kick()
  }
  const onStage = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    api.current?.go(st.current.target + (e.clientX - r.left < r.width * 0.3 ? -1 : 1), true)
  }
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); api.current?.go(st.current.target + 1, true) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); api.current?.go(st.current.target - 1, true) }
  }
  const showWhy = (scene === 3 || scene === 4) && !!onEvidence
  const showOpen = scene === 4 && !!data.book && !!onOpenLesson

  return (
    <section ref={root} className={s.flow} onKeyDown={onKey} aria-label="내 응답이 길이 되는 과정" data-testid="goal-flow" data-scene={scene} style={style}>
      <div ref={stage} className={s.stage} onClick={onStage} aria-hidden="true">
        <canvas ref={canvas} className={s.canvas} />
      </div>
      <div className={s.bar}>
        <button type="button" className={s.play} onClick={togglePlay} aria-label={playing ? '멈춤' : '재생'} data-testid="goal-flow-play">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            {playing ? <><rect x="4" y="3" width="3.4" height="12" rx="1" fill="currentColor" /><rect x="10.6" y="3" width="3.4" height="12" rx="1" fill="currentColor" /></> : <path d="M5 3l10 6-10 6z" fill="currentColor" />}
          </svg>
        </button>
        <div className={s.steps}>
          {SCENE_NAMES.map((n, i) => (
            <button key={n} type="button" aria-label={`${i + 1}번째 장면: ${n}`} aria-current={scene === i ? 'step' : undefined} onClick={(e) => { e.stopPropagation(); api.current?.go(i, true) }}>
              <i><b ref={(b) => { bars.current[i] = b }} /></i>
            </button>
          ))}
        </div>
        {(showWhy || showOpen) && (
          <div className={s.acts}>
            {showWhy && <button type="button" onClick={onEvidence} aria-expanded={evidenceOpen} data-testid="goal-flow-why">근거 보기</button>}
            {showOpen && <button type="button" onClick={onOpenLesson} data-testid="goal-flow-open">이 꼭지 열기</button>}
          </div>
        )}
        <div className={s.cap} aria-hidden="true">{scene + 1} / {N} · {SCENE_NAMES[scene]}</div>
      </div>
      <p className={s.sr} aria-live="polite">{say[scene]}</p>
    </section>
  )
}
