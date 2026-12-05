'use client'

// apps/web/src/components/csat/lecture/GuideLecturePlayer.tsx
//
// **길 강의 재생기** — 학습지도 새 화면에서만 쓴다(문항 해설의 LecturePlayerBar 와 따로 · 그쪽은 바뀌지 않는다).
//   · 자막 중심: 자막은 기본 켜짐(끌 수 있음) · 재생 중인 큐의 문장 한 줄만. 소리는 기본 꺼짐, 띠의 「소리」로 켠다(기기 내장 음성).
//   · 자동 재생 없음 — 글자 단추를 눌러야 시작한다. 한 번 끝까지 들은 강의는 기기에 기억하고 다시 권하지 않는다(서버 저장 없음).
//   · 강조는 테두리만(data-lecture-on). 띠는 화면 아래에 붙어 있고, 재생 중에는 본문 아래에 띠 높이만큼 여백을 둔다.
//     강조 대상이 띠에 가려질 때만 대상이 띠 위로 오게 한 번 맞춘다(움직임 줄이기면 즉시 · 아니면 200ms). 큐마다 따라다니지 않는다.
//   · 강의가 가리키는 대상이 화면에 없으면(검사 거부) 단추 자체를 그리지 않는다.
//   · 끝: 마지막 큐가 가리키는 곳에 단추가 있다 — 그 단추로 초점을 옮긴다(굴리지 않음).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { track } from '@/lib/analytics/client'
import { koSentences, estimateSec } from '@/lib/csat/lecture/speakable'
import { loadVoices, pickVoice } from '@/lib/csat/lecture/tts'
import type { GuideCue, GuideLecture } from '@/lib/csat/lecture/types'
import { validateGuideLecture } from '@/lib/csat/lecture/validate'

import s from './guide-lecture.module.css'

const HEARD = (id: string) => `csat-guide-lecture:${id}`
export function guideHeard(id: string): boolean {
  try { return localStorage.getItem(HEARD(id)) === 'heard' } catch { return false }
}
type LectureKey = 'l0' | 'l1' | 'l2' | 'l3' | 'l4' | 'l5' | 'l6' | 'l7'
/** 강의 id(L5-… 포함)를 닫힌 열거형으로 — 맞지 않으면 null(보내지 않음) */
export function lectureKeyOf(id: string): LectureKey | null {
  const m = /^L([0-7])(?![0-9])/i.exec(id)
  return m ? (`l${m[1]}` as LectureKey) : null
}
function lectureEvent(id: string, action: 'play' | 'complete' | 'leave' | 'end_action', cue: number) {
  const lecture = lectureKeyOf(id)
  if (lecture) track({ name: 'csat_guide_lecture', props: { lecture, action, cue } })
}
function markHeard(id: string) {
  try { localStorage.setItem(HEARD(id), 'heard') } catch { /* 못 쓰면 다음에 다시 권할 뿐 */ }
}

/** 이보다 짧은 문장 조각은 다음 문장과 한 줄로 묶는다(「하나.」 같은 한두 낱말이 따로 뜨지 않게 · 글자는 그대로) */
export const MIN_LINE_CHARS = 12

/** 큐를 자막 한 줄 단위(문장)로 — 12자 미만 조각은 다음 문장에 붙인다(마지막 조각이면 앞 줄에) */
export function cueLines(cue: GuideCue): string[] {
  const parts = cue.segments.flatMap((g) => koSentences(g.text))
  const out: string[] = []
  let carry = ''
  for (const p of parts) {
    const cur = carry ? `${carry} ${p}` : p
    if (cur.length < MIN_LINE_CHARS) { carry = cur; continue }
    out.push(cur)
    carry = ''
  }
  if (carry) {
    if (out.length) out[out.length - 1] = `${out[out.length - 1]} ${carry}`
    else out.push(carry)
  }
  return out
}

/** 강조한 대상의 아래 끝이 띠에 가려지면 대상이 띠 위로 오게 한 번만 굴린다(큐마다 따라다니지 않는다 — 가려질 때만) */
function revealAboveBar(els: HTMLElement[], bar: HTMLElement | null) {
  if (!bar || els.length === 0) return
  const top = bar.getBoundingClientRect().top
  const bottom = Math.max(...els.map((e) => e.getBoundingClientRect().bottom))
  const over = bottom + 12 - top
  if (over <= 0) return
  const firstTop = Math.min(...els.map((e) => e.getBoundingClientRect().top))
  // 대상 머리가 화면 위로 나가지 않을 만큼만
  const dy = Math.min(over, Math.max(0, firstTop - 8))
  if (dy <= 0) return
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce || typeof requestAnimationFrame !== 'function') { window.scrollBy(0, dy); return }
  const start = window.scrollY
  const t0 = performance.now()
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / 200)
    window.scrollTo(0, start + dy * (1 - (1 - k) * (1 - k)))
    if (k < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

const keyOf = (c: GuideCue) => `${c.target.kind}:${c.target.id}`
function clearMarks() {
  document.querySelectorAll<HTMLElement>('[data-lecture-on]').forEach((el) => {
    el.removeAttribute('data-lecture-on')
    el.style.removeProperty('outline')
    el.style.removeProperty('outline-offset')
  })
}
function mark(key: string): HTMLElement[] {
  clearMarks()
  const els = Array.from(document.querySelectorAll<HTMLElement>(`[data-lecture-target~="${CSS.escape(key)}"]`))
  // 강조 — 테두리만. CSS 모듈은 :global 만으로 된 선택자를 받지 않아(빌드 오류) 여기서 직접 붙인다.
  els.forEach((el) => {
    el.setAttribute('data-lecture-on', 'true')
    el.style.setProperty('outline', '3px solid var(--p, #4A2BC2)', 'important')
    el.style.setProperty('outline-offset', '4px')
  })
  return els
}

type Status = 'idle' | 'playing' | 'paused' | 'ended'

export function GuideLecturePlayer({ lecture: lectureIn, present: presentIn, onCue, onClose, testid = 'guide-lecture' }: {
  lecture: GuideLecture | null
  /** 지금 화면에 그려지는(그려질) 요소 키 — 강의 대상이 하나라도 없으면 단추를 그리지 않는다 */
  present: readonly string[]
  /** 큐가 바뀔 때 — 화면이 그 대상을 펼쳐야 할 때(자리 카드의 단계 등) */
  onCue?: (cue: GuideCue) => void
  onClose?: () => void
  testid?: string
}) {
  // 부르는 쪽은 그릴 때마다 새 객체를 만든다 — 내용이 같으면 같은 강의로(재생 중 다시 그려져도 줄이 처음으로 돌아가지 않게)
  const sig = JSON.stringify([lectureIn, presentIn])
  const lecture = useMemo(() => lectureIn, [sig]) // eslint-disable-line react-hooks/exhaustive-deps
  const present = useMemo(() => presentIn, [sig]) // eslint-disable-line react-hooks/exhaustive-deps
  const check = useMemo(() => (lecture ? validateGuideLecture(lecture, present) : null), [lecture, present])
  const [status, setStatus] = useState<Status>('idle')
  const [index, setIndex] = useState(0)
  const [line, setLine] = useState(0)
  const [sound, setSound] = useState(false)
  const [captions, setCaptions] = useState(true)
  const [heard, setHeard] = useState(false)
  const [noVoice, setNoVoice] = useState(false)
  const voice = useRef<SpeechSynthesisVoice | null>(null)
  const onCueRef = useRef(onCue)
  onCueRef.current = onCue
  const opener = useRef<HTMLButtonElement>(null)
  const barRef = useRef<HTMLElement>(null)

  useEffect(() => { if (lecture) setHeard(guideHeard(lecture.id)) }, [lecture])
  // 재생 중 강의가 바뀌면(학습자가 값을 고름 — L1 의 등급) 처음부터
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setIndex(0); setLine(0)
    setStatus((st) => (st === 'idle' ? st : 'playing'))
  }, [lecture])
  useEffect(() => () => { clearMarks(); try { window.speechSynthesis?.cancel() } catch { /* 없음 */ } }, [])

  const cue = lecture?.cues[index] ?? null
  const lines = cue ? cueLines(cue) : []

  // 큐가 바뀌면: 화면에 알려(펼침) 다음 그리기에 그 대상에 테두리
  useEffect(() => {
    if (status === 'idle' || !cue) return
    onCueRef.current?.(cue)
    // 화면이 펼친 요소가 그려진 뒤(다음 차례)에 표시한다
    const t = window.setTimeout(() => { revealAboveBar(mark(keyOf(cue)), barRef.current) }, 30)
    return () => window.clearTimeout(t)
  }, [status === 'idle', cue]) // eslint-disable-line react-hooks/exhaustive-deps

  // 재생 중에는 본문 아래에 띠 높이만큼 여백 — 맨 아래 대상도 띠 위로 올릴 수 있게
  const open = status !== 'idle'
  useEffect(() => {
    if (!open) return
    const body = document.body
    const prev = body.style.paddingBottom
    const h = (barRef.current?.offsetHeight ?? 120) + 24
    body.style.paddingBottom = `${h}px`
    return () => { body.style.paddingBottom = prev }
  }, [open])

  // 한 줄씩 진행 — 소리가 켜져 있으면 읽기가 끝날 때, 아니면 읽는 시간만큼 기다린 뒤
  useEffect(() => {
    if (status !== 'playing' || !lecture || !cue) return
    const text = lines[line] ?? ''
    let dead = false
    let timer = 0
    const advance = () => {
      if (dead) return
      if (line + 1 < lines.length) { setLine(line + 1); return }
      if (index + 1 < lecture.cues.length) {
        timer = window.setTimeout(() => { if (!dead) { setIndex(index + 1); setLine(0) } }, cue.pause_after_ms)
        return
      }
      setStatus('ended')
    }
    const wait = Math.max(800, estimateSec([{ lang: 'ko-KR', text }]) * 1000)
    if (sound && voice.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(text)
      u.lang = 'ko-KR'
      u.voice = voice.current
      let done = false
      const fin = () => { if (done) return; done = true; window.clearTimeout(guard); advance() }
      const guard = window.setTimeout(fin, wait * 3 + 4000)
      u.onend = fin
      u.onerror = () => { if (!dead) fin() }
      window.speechSynthesis.speak(u)
      return () => { dead = true; window.clearTimeout(guard); window.clearTimeout(timer); window.speechSynthesis.cancel() }
    }
    timer = window.setTimeout(advance, wait)
    return () => { dead = true; window.clearTimeout(timer) }
  }, [status, index, line, sound, lecture]) // eslint-disable-line react-hooks/exhaustive-deps

  // 끝: 기기에 기억 · 마지막 대상 안의 단추로 초점(굴리지 않음)
  useEffect(() => {
    if (status !== 'ended' || !lecture || !cue) return
    if (!lecture.partial) { markHeard(lecture.id); setHeard(true) }
    const el = document.querySelector<HTMLElement>(`[data-lecture-target~="${CSS.escape(keyOf(cue))}"]`)
    const pick = 'a:not([data-lecture]),button:not([data-lecture])'
    const btn = el?.matches(pick) ? el : el?.querySelector<HTMLElement>(pick)
    btn?.focus({ preventScroll: true })
    lectureEvent(lecture.id, 'complete', index)
    // 끝 단추를 실제로 눌렀는지 — 한 번만
    const onBtn = () => lectureEvent(lecture.id, 'end_action', index)
    btn?.addEventListener('click', onBtn, { once: true })
    return () => btn?.removeEventListener('click', onBtn)
  }, [status]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSound = useCallback(async () => {
    if (sound) { setSound(false); try { window.speechSynthesis.cancel() } catch { /* 없음 */ } return }
    if (!voice.current) {
      const v = pickVoice(await loadVoices(), 'ko-KR')
      voice.current = v
      setNoVoice(!v)
      if (!v) return
    }
    setSound(true)
  }, [sound])

  const close = () => {
    if (lecture && status === 'playing') lectureEvent(lecture.id, 'leave', index)
    setStatus('idle'); setIndex(0); setLine(0); clearMarks()
    try { window.speechSynthesis?.cancel() } catch { /* 없음 */ }
    onClose?.()
    opener.current?.focus({ preventScroll: true })
  }
  const goCue = (i: number) => { setIndex(i); setLine(0); if (status === 'ended') setStatus('playing') }

  if (!lecture || !check?.ok) return null
  const total = lecture.cues.length
  const sec = check.totalSec

  return (
    <>
      <button ref={opener} type="button" className={s.link} data-heard={heard ? 'true' : undefined} data-testid={testid} data-lecture={lecture.id}
        aria-expanded={status !== 'idle'} onClick={() => { if (status === 'idle') { lectureEvent(lecture.id, 'play', 0); setIndex(0); setLine(0); setStatus('playing') } }}>
        <span aria-hidden="true">▶</span>{lecture.title}<span className="sr-only"> · 강의 {sec}초</span>
      </button>
      {status !== 'idle' && (
        <section ref={barRef} className={s.bar} aria-label={`강의 · ${lecture.title}`} data-testid={`${testid}-bar`} data-status={status} data-cue={index + 1} data-sound={sound ? 'on' : 'off'} data-captions={captions ? 'on' : 'off'}>
          {/* 자막 — 재생 중인 큐의 문장 한 줄 */}
          <p className={s.caption} aria-live="polite" data-testid={`${testid}-caption`}>{captions ? (status === 'ended' ? lecture.refrain : lines[line] ?? '') : ''}</p>
          <div className={s.row}>
            {status === 'ended'
              ? <button type="button" className={s.btn} onClick={() => goCue(0)}>처음부터</button>
              : <button type="button" className={s.btn} onClick={() => setStatus(status === 'playing' ? 'paused' : 'playing')} aria-pressed={status === 'paused'}>{status === 'playing' ? '멈춤' : '이어 보기'}</button>}
            <button type="button" className={s.btn} onClick={() => goCue(Math.max(0, index - 1))} disabled={index === 0} aria-label="이전 문단">◀</button>
            <button type="button" className={s.btn} onClick={() => goCue(Math.min(total - 1, index + 1))} disabled={index >= total - 1} aria-label="다음 문단">▶</button>
            <button type="button" className={s.btn} onClick={() => { void toggleSound() }} aria-pressed={sound} data-testid={`${testid}-sound`}>소리</button>
            <button type="button" className={s.btn} onClick={() => setCaptions((v) => !v)} aria-pressed={captions} data-testid={`${testid}-captions`}>자막</button>
            <span className={s.count}>{status === 'ended' ? lecture.action : `${index + 1} / ${total}`}</span>
            <button type="button" className={s.btn} onClick={close} data-testid={`${testid}-close`}>닫기</button>
          </div>
          {noVoice && <p className="m-0 text-xs text-[var(--t3)]">이 기기에는 한국어 목소리가 없어요. 자막으로 이어 가요.</p>}
        </section>
      )}
    </>
  )
}
