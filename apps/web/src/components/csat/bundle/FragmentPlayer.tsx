'use client'

// apps/web/src/components/csat/bundle/FragmentPlayer.tsx
//
// 강의 조각(규격 v2) 재생 — 조각은 누른 뒤에야 서버(`/api/csat/bundle/[id]/lecture`)에서 받는다(화면 HTML 에 큐 글 없음).
// 토막(part)을 기존 엔진(`LecturePlayer`)으로 읽고, 토막 끝에 멈춤이 있으면 사전 구축 선택 · 짚기를 묻는다.
//   멈춤의 답은 맞든 틀리든 그 자리에서 정답을 켜고 이어 간다(벌주는 말 없음) · 숙달로 세지 않는다(기록하지 않음).
// 음성이 없는 기기는 소리 없이 시간만 흐르는 어댑터로 자막만 진행한다. 「이 토막 넘기기」 로 언제든 건너뛸 수 있다.
// `auto`(지시문 7 §2): 장면이 열리면 소리 없이 바로 시작 — 자막이 조각의 추정 길이대로 넘어가고 장면 움직임도 같은 큐로 간다.
//   「소리로 듣기」 를 누르면 그 토막부터 음성으로 다시 읽는다. `onCaption` 이 있으면 자막을 장면 띠로 보낸다(띠는 하나).

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { LecturePlayer, type PlayerState } from '@/lib/csat/lecture/player'
import { loadVoices, pickVoice, SilentAdapter, WebSpeechAdapter, type TtsAdapter } from '@/lib/csat/lecture/tts'
import type { Lecture } from '@/lib/csat/lecture/types'
import { pauseAccepts, pauseHit, type FragmentKind, type FragmentPart, type FragmentPayload, type FragmentPause } from '@/lib/csat/bundles/model'

import { fetchFragment } from './bundle-api'
import { captionNodes } from './Scenes'
import { captionSentences } from './caption-sentences'
import { SentenceMap } from './SentenceMap'
import styles from './bundle.module.css'

export type AdapterFactory = () => Promise<TtsAdapter>

export const defaultAdapter: AdapterFactory = async () => {
  const voices = await loadVoices()
  const ko = pickVoice(voices, 'ko-KR')
  return ko ? new WebSpeechAdapter({ ko, en: pickVoice(voices, 'en-US') }) : new SilentAdapter()
}

export const silentAdapter: AdapterFactory = async () => new SilentAdapter()

const lectureOf = (part: FragmentPart): Lecture => ({ item_id: 'bundle', version: 1, total_sec_est: 0, generated_by: 'bundle-v2', rubric_score: 0, cues: part.cues })

/** 큐의 가리킬 곳 → 문장 번호(0부터) */
export const sentenceOfTarget = (id: string | undefined | null): number | null => {
  const m = /^sentence:(\d+)$/.exec(id ?? '')
  return m ? Number(m[1]) : null
}

export function FragmentPlayer({
  urls,
  title,
  sentences,
  startLabel = '강의 듣기',
  onTarget,
  onPause,
  onDone,
  makeAdapter = defaultAdapter,
  testId = 'bundle-lecture',
  onAsk,
  externalPick,
  onCue,
  quiet = false,
  auto = false,
  onCaption,
  onFail,
}: {
  /** 장면과 함께 소리 없이 바로 시작(「소리로 듣기」 로 음성 전환) */
  auto?: boolean
  /** 자막을 장면 띠로 — 있으면 이 플레이어는 자막 줄을 따로 그리지 않는다 */
  onCaption?: (caption: ReactNode | null) => void
  /** 조각을 받지 못했다 — 장면은 스스로 박자를 탄다 */
  onFail?: () => void
  /** 큐가 바뀔 때 — 조각 종류 · 그 조각 안 큐 순번(토막을 이어 센다) · 그 조각의 큐 수. 장면을 음성과 맞춰 움직인다 */
  onCue?: (kind: FragmentKind, index: number, total: number) => void
  /** 시작 단추를 조용한 단추로(화면의 주 행동이 따로 있을 때) */
  quiet?: boolean
  /** 문장 짚기 멈춤이 열리고 닫힐 때 — 곁판(원문)에서도 짚을 수 있게 */
  onAsk?: (asking: boolean) => void
  /** 곁판에서 짚은 문장(seq 가 바뀔 때마다 한 번) */
  externalPick?: { n: number; seq: number } | null
  /** 차례로 이어 읽을 조각 주소(예: 고른 오답 긴 판 → 근거 변환) */
  urls: string[]
  title: string
  sentences: number[]
  startLabel?: string
  onTarget?: (sentence: number | null, analysis: string | null) => void
  /** 멈춤 지점에 닿았다(분석 이벤트용) */
  onPause?: (hit: boolean | null) => void
  onDone?: () => void
  makeAdapter?: AdapterFactory
  testId?: string
}) {
  const [parts, setParts] = useState<FragmentPart[] | null>(null)
  // 토막마다 어느 조각의 몇 번째 큐부터인지(장면 동기화)
  const meta = useRef<{ kind: FragmentKind; offset: number; total: number }[]>([])
  const [at, setAt] = useState(0)
  const [state, setState] = useState<PlayerState | null>(null)
  const [mode, setMode] = useState<'idle' | 'loading' | 'playing' | 'asking' | 'answered' | 'done' | 'error'>('idle')
  const [answer, setAnswer] = useState<number | null>(null)
  const player = useRef<LecturePlayer | null>(null)
  const alive = useRef(true)
  // auto 는 소리 없이 시작한다(주입한 어댑터가 있으면 그것 — 시험)
  const [voice, setVoice] = useState(!auto || makeAdapter !== defaultAdapter)
  const voiceRef = useRef(voice)
  voiceRef.current = voice
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      player.current?.destroy()
    }
  }, [])

  const playPart = async (list: FragmentPart[], i: number) => {
    player.current?.destroy()
    if (i >= list.length) {
      setMode('done')
      onTarget?.(null, null)
      onDone?.()
      return
    }
    setAt(i)
    setState(null)
    setAnswer(null)
    setMode('playing')
    const adapter = await (voiceRef.current ? makeAdapter : silentAdapter)()
    if (!alive.current) return
    const p = new LecturePlayer(lectureOf(list[i]), adapter, (s) => {
      if (!alive.current) return
      setState({ ...s })
      const m = meta.current[i]
      if (m && s.status !== 'ended') onCue?.(m.kind, m.offset + s.index, m.total)
      const t = s.target
      onTarget?.(t?.kind === 'anchor' ? sentenceOfTarget(t.id) : null, t?.kind === 'analysis' ? t.id : null)
      if (s.status === 'ended') afterPart(list, i)
    })
    player.current = p
    void p.play(0)
  }
  const afterPart = (list: FragmentPart[], i: number) => {
    if (list[i].pause) setMode('asking')
    else void playPart(list, i + 1)
  }
  const start = async () => {
    setMode('loading')
    try {
      const fetched: FragmentPayload[] = []
      for (const u of urls) fetched.push(await fetchFragment(u))
      const list = fetched.flatMap((f) => f.parts)
      meta.current = fetched.flatMap((f) => {
        const total = f.parts.reduce((n, p) => n + p.cues.length, 0)
        let offset = 0
        return f.parts.map((p) => {
          const m = { kind: f.kind, offset, total }
          offset += p.cues.length
          return m
        })
      })
      if (!alive.current) return
      setParts(list)
      void playPart(list, 0)
    } catch {
      if (alive.current) {
        setMode('error')
        onFail?.()
      }
    }
  }
  useEffect(() => {
    if (auto) void start()
    // 장면이 열릴 때 한 번
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const withVoice = () => {
    setVoice(true)
    voiceRef.current = true
    if (parts && mode === 'playing') void playPart(parts, at)
  }
  const skipPart = () => {
    if (!parts) return
    player.current?.destroy()
    afterPart(parts, at)
  }
  const respond = (n: number, pause: FragmentPause) => {
    if (mode !== 'asking') return
    setAnswer(n)
    setMode('answered')
    onPause?.(pauseHit(pause, n))
  }

  const askingSentence = mode === 'asking' && parts?.[at]?.pause?.ask === 'pick-sentence'
  useEffect(() => {
    onAsk?.(askingSentence)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askingSentence])
  useEffect(() => {
    const p = parts?.[at]?.pause
    if (externalPick && askingSentence && p) respond(externalPick.n, p)
    // 곁판에서 새로 짚었을 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPick?.seq])

  // 말이 시작되기 전에는 첫 문장, 토막이 끝나 되묻는 동안에는 마지막 문장 — 빈 띠를 두지 않는다
  const cuesNow = parts?.[at]?.cues ?? []
  const cue = cuesNow[Math.min(Math.max(state?.index ?? 0, 0), cuesNow.length - 1)] ?? null
  const pause = parts?.[at]?.pause ?? null
  const accepts = pause ? pauseAccepts(pause) : []
  // 자막은 한 번에 한 문장(지시문 9 §2) — 큐 길이를 문장 글자 수로 나눠 차례로 넘긴다
  const sentencesOfCue = cue ? captionSentences(cue.segments, (cue.est_sec * 1000)) : []
  const [line, setLine] = useState(0)
  useEffect(() => setLine(0), [at, state?.index])
  useEffect(() => {
    if (mode !== 'playing' || line >= sentencesOfCue.length - 1) return
    const t = setTimeout(() => setLine((k) => k + 1), Math.max(300, sentencesOfCue[line]?.ms ?? 0))
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, line, at, state?.index])
  const shownSegs = sentencesOfCue[Math.min(line, sentencesOfCue.length - 1)]?.segs ?? null
  const captionNode = shownSegs ? shownSegs.map((g, k) => (g.lang === 'en-US' ? <em key={k} lang="en">{` ${g.text} `}</em> : <span key={k}>{captionNodes(g.text)} </span>)) : null
  // 장면 띠로 — 문장이 바뀔 때마다. 끝나도 마지막 문장(후렴)은 띠에 남긴다
  useEffect(() => {
    if (onCaption && captionNode) onCaption(captionNode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parts, at, state?.index, line, onCaption != null])

  return (
    <section className={styles.lecture} aria-label={title} data-testid={testId} data-mode={mode}>
      {(mode === 'idle' && !auto) || mode === 'error' ? (
        <div className={styles.actions}>
          <button type="button" className={quiet ? styles.quiet : styles.primary} onClick={() => void start()} data-testid={`${testId}-start`}>
            {startLabel}
          </button>
          {mode === 'error' ? <p className={`${styles.hint} break-keep`} role="status">강의 조각을 불러오지 못했어요. 다시 눌러 주세요.</p> : null}
        </div>
      ) : null}
      {mode === 'loading' ? <p className={styles.hint} role="status">강의를 여는 중이에요…</p> : null}
      {!onCaption && (mode === 'playing' || mode === 'asking' || mode === 'answered') ? (
        <p className={`${styles.caption} break-keep`} aria-live="polite" data-testid={`${testId}-caption`}>
          {captionNode}
        </p>
      ) : null}
      {mode === 'playing' ? (
        <div className={styles.actions}>
          {!voice ? (
            <button type="button" className={styles.quiet} onClick={withVoice} data-testid={`${testId}-voice`}>
              소리로 듣기
            </button>
          ) : null}
          <button type="button" className={styles.quiet} onClick={() => player.current?.toggle()} data-testid={`${testId}-toggle`}>
            {state?.status === 'paused' ? '이어 듣기' : '잠깐 멈춤'}
          </button>
          <button type="button" className={styles.link} onClick={skipPart} data-testid={`${testId}-skip`}>
            이 토막 넘기기
          </button>
        </div>
      ) : null}
      {(mode === 'asking' || mode === 'answered') && pause ? (
        <div className={styles.ask} data-testid={`${testId}-pause`} data-ask={pause.ask}>
          <p className={`${styles.panelTitle} break-keep`}>{pause.prompt}</p>
          {pause.ask === 'pick-sentence' ? (
            <SentenceMap
              sentences={sentences}
              label="짚을 문장"
              picked={answer}
              evidence={mode === 'answered' ? accepts : []}
              onTap={mode === 'asking' ? (n) => respond(n, pause) : undefined}
              testId={`${testId}-pause-map`}
            />
          ) : (
            <div className={styles.options} role="group" aria-label={pause.prompt}>
              {(pause.options ?? []).map((o, k) => (
                <button key={k} type="button" className={`${styles.option} break-keep`} aria-pressed={answer === k} data-accept={mode === 'answered' && accepts.includes(k)} disabled={mode === 'answered'} onClick={() => respond(k, pause)} data-testid={`${testId}-pause-opt-${k}`}>
                  {o}
                </button>
              ))}
            </div>
          )}
          {mode === 'answered' ? (
            <>
              <p className={`${styles.hint} break-keep`} role="status" data-testid={`${testId}-pause-feedback`}>
                {answer != null && accepts.includes(answer) ? '그 자리예요. 이어서 들어요.' : accepts.length ? '표시한 자리가 이 질문의 답이에요. 이어서 들으면서 확인해요.' : '이어서 들어요.'}
              </p>
              <div className={styles.actions}>
                <button type="button" className={styles.primary} onClick={() => parts && void playPart(parts, at + 1)} data-testid={`${testId}-continue`}>
                  이어 듣기
                </button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
      {mode === 'done' ? <p className={`${styles.hint} break-keep`} data-testid={`${testId}-done`}>{title} — 끝까지 들었어요.</p> : null}
    </section>
  )
}
