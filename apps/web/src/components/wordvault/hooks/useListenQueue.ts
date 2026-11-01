// apps/web/src/components/wordvault/hooks/useListenQueue.ts
// 단어 리스트 자동 재생 큐 관리
//
// 반복(settings.repeat)은 **목록 반복**이다 — 낱말 하나를 되풀이하지 않는다.
//   1x = A,B 후 정지 · 2x = A,B,A,B 후 정지 · Loop = 학습자가 멈출 때까지.
//   섞기는 시작할 때 한 번만 하고, 그 순서를 모든 회차에 그대로 쓴다.
//   반복 값은 회차 경계에서 최신 값을 읽는다(2x→1x 는 지금 회차 끝에서 멈춘다).
//
// 늦게 도착하는 콜백 막기 — 음성 `onEnd` 와 타이머는 정지·재시작·건너뛰기 뒤에도 온다.
//   `cancel()` 은 읽던 낱말의 `onEnd` 를 부르므로, 막지 않으면 예전 재생이 새 재생을 한 칸 밀거나
//   다음 회차를 두 번 시작한다. 그래서 재생 한 걸음마다 토큰을 새로 매기고, 토큰이 바뀐 콜백은 버린다.

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ListenSettings, WordItem } from '../types'
import { useSpeech } from './useSpeech'

export interface UseListenQueueReturn {
  isPlaying: boolean
  isPaused: boolean
  currentIndex: number
  currentWord: WordItem | null
  queueLength: number
  startQueue: (queue: WordItem[]) => void
  stopQueue: () => void
  togglePause: () => void
  next: () => void
  prev: () => void
  /** 영어 음성이 설치돼 있는가 — 없으면 재생돼도 영어 발음이 아닐 수 있다 */
  englishVoice: boolean
}

/** 예문 앞 숨 고르기(ms) */
const EXAMPLE_DELAY_MS = 400

export function useListenQueue(settings: ListenSettings): UseListenQueueReturn {
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const queueRef = useRef<WordItem[]>([])
  const playingRef = useRef(false)
  const pausedRef = useRef(false)
  const indexRef = useRef(0)
  /** 끝낸 회차 수 — 이전으로 돌아가도 돌려주지 않는다 */
  const passesDoneRef = useRef(0)
  /** 재생 한 걸음의 토큰 — 바뀌면 그 걸음의 onEnd·타이머는 무효다 */
  const stepRef = useRef(0)
  /** 지금 걸음의 낱말(+예문)이 끝났는가 — 간격 중 일시정지 후 재개하면 다음으로 넘어간다 */
  const stepDoneRef = useRef(false)
  const timersRef = useRef(new Set<ReturnType<typeof setTimeout>>())
  const settingsRef = useRef(settings)

  // settings를 ref로 동기화 (재생 중 변경 가능)
  settingsRef.current = settings

  const { speak, cancel, englishVoice } = useSpeech()
  // 음성이 늦게 로드되면 speak 가 바뀐다 — 큐 함수는 고정해 두고 최신 speak 를 읽는다.
  const speakRef = useRef(speak)
  speakRef.current = speak

  const later = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id)
      fn()
    }, ms)
    timersRef.current.add(id)
  }, [])

  /** 지금까지의 콜백·타이머를 모두 무효로 만든다 */
  const invalidate = useCallback(() => {
    stepRef.current += 1
    timersRef.current.forEach((id) => clearTimeout(id))
    timersRef.current.clear()
  }, [])

  const stopQueue = useCallback(() => {
    invalidate()
    playingRef.current = false
    pausedRef.current = false
    cancel()
    setIsPlaying(false)
    setIsPaused(false)
    queueRef.current = []
  }, [cancel, invalidate])

  // 순환 참조(playStep ↔ advance)는 ref 로 잇는다.
  const advanceRef = useRef<() => void>(() => {})

  /** indexRef 의 낱말을 새 토큰으로 읽는다 */
  const playStep = useCallback(() => {
    if (!playingRef.current || pausedRef.current) return
    const w = queueRef.current[indexRef.current]
    if (!w) return

    invalidate()
    const token = stepRef.current
    const alive = () => stepRef.current === token && playingRef.current
    stepDoneRef.current = false
    setCurrentIndex(indexRef.current)

    let settled = false
    const complete = () => {
      // 같은 걸음의 onEnd 가 두 번 와도 한 번만 넘어간다.
      if (settled || !alive()) return
      settled = true
      stepDoneRef.current = true
      later(() => {
        if (!alive() || pausedRef.current) return
        advanceRef.current()
      }, settingsRef.current.gap * 1000)
    }

    const r = settingsRef.current.speed
    if (settingsRef.current.content === 'word-example') {
      speakRef.current(w.word, {
        rate: r,
        onEnd: () => {
          // 멈춤 뒤·건너뛴 뒤에는 예문을 읽지 않는다 — cancel 이 낱말의 onEnd 를 부른다.
          if (!alive()) return
          later(() => {
            if (!alive() || pausedRef.current) return
            speakRef.current(w.exampleEn, { rate: r * 0.95, onEnd: complete })
          }, EXAMPLE_DELAY_MS)
        },
      })
    } else {
      speakRef.current(w.word, { rate: r, onEnd: complete })
    }
  }, [invalidate, later])

  /** 다음 낱말로 — 목록 끝이면 회차 경계에서 반복 여부를 최신 설정으로 정한다 */
  const advance = useCallback(() => {
    if (!playingRef.current) return
    indexRef.current += 1
    if (indexRef.current >= queueRef.current.length) {
      passesDoneRef.current += 1
      const repeat = settingsRef.current.repeat
      if (repeat !== 999 && passesDoneRef.current >= repeat) {
        stopQueue()
        return
      }
      indexRef.current = 0
    }
    playStep()
  }, [playStep, stopQueue])
  advanceRef.current = advance

  const startQueue = useCallback(
    (queue: WordItem[]) => {
      // 이전 재생의 늦은 콜백이 새 목록을 밀지 못하게 먼저 끊는다.
      invalidate()
      cancel()
      if (queue.length === 0) {
        stopQueue()
        return
      }
      const finalQueue = settingsRef.current.shuffle
        ? [...queue].sort(() => Math.random() - 0.5)
        : queue

      queueRef.current = finalQueue
      indexRef.current = 0
      passesDoneRef.current = 0
      playingRef.current = true
      pausedRef.current = false
      setIsPlaying(true)
      setIsPaused(false)
      setCurrentIndex(0)
      playStep()
    },
    [cancel, invalidate, playStep, stopQueue]
  )

  const togglePause = useCallback(() => {
    if (!playingRef.current) return
    if (pausedRef.current) {
      pausedRef.current = false
      setIsPaused(false)
      if ('speechSynthesis' in window) window.speechSynthesis.resume()
      // 간격 중에 멈췄다면 이 낱말은 이미 끝났다 — 다시 읽지 않고 넘어간다.
      if (stepDoneRef.current) advance()
      else playStep()
    } else {
      pausedRef.current = true
      setIsPaused(true)
      if ('speechSynthesis' in window) window.speechSynthesis.pause()
    }
  }, [advance, playStep])

  const next = useCallback(() => {
    if (!playingRef.current) return
    invalidate()
    cancel()
    // 일시정지 중 건너뛰면 재개할 때 새 낱말을 처음부터 읽는다.
    stepDoneRef.current = false
    advance()
  }, [advance, cancel, invalidate])

  const prev = useCallback(() => {
    if (!playingRef.current) return
    invalidate()
    cancel()
    stepDoneRef.current = false
    indexRef.current = Math.max(0, indexRef.current - 1)
    playStep()
  }, [cancel, invalidate, playStep])

  // 화면을 떠나면 남은 타이머·콜백이 아무것도 하지 못하게 한다.
  useEffect(
    () => () => {
      playingRef.current = false
      invalidate()
      cancel()
    },
    [cancel, invalidate]
  )

  const currentWord =
    isPlaying && queueRef.current[currentIndex] ? queueRef.current[currentIndex] : null

  return {
    isPlaying,
    isPaused,
    currentIndex,
    currentWord,
    queueLength: queueRef.current.length,
    startQueue,
    stopQueue,
    togglePause,
    next,
    prev,
    englishVoice,
  }
}
