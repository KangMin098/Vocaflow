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
//
// 재생 실패 — 못 들은 낱말을 들은 것으로 세지 않는다. useSpeech 의 onError 를 받아,
//   실패(미지원 · 합성 오류 · 동기 예외)면 같은 낱말 · 같은 순서 · 같은 회차에 멈추고 `failed` 를 세운다.
//   자동으로 넘어가거나 다시 읽지 않는다 — 학습자가 다시 듣기 · 다음 · 이전 · 정지 중에 고른다.
//   다시 듣기는 지금 낱말 한 걸음(낱말 → 예문)을 처음부터 한 번 읽는다.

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
  /** 지금 낱말 재생이 실패해 멈춰 있는가 — 재생 맥락(목록 · 위치 · 회차)은 그대로다 */
  failed: boolean
  /** 실패한 지금 낱말을 처음부터 다시 읽는다. 실패 상태가 아니면 아무것도 하지 않는다 */
  retry: () => void
  /** 영어 음성이 설치돼 있는가 — 없으면 재생돼도 영어 발음이 아닐 수 있다 */
  englishVoice: boolean
}

/** 예문 앞 숨 고르기(ms) */
const EXAMPLE_DELAY_MS = 400

export function useListenQueue(settings: ListenSettings): UseListenQueueReturn {
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [, setQueueRevision] = useState(0)
  const [failed, setFailed] = useState(false)
  const failedRef = useRef(false)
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

  const clearFailed = useCallback(() => {
    failedRef.current = false
    setFailed(false)
  }, [])

  const stopQueue = useCallback(() => {
    invalidate()
    clearFailed()
    playingRef.current = false
    pausedRef.current = false
    cancel()
    setIsPlaying(false)
    setIsPaused(false)
    queueRef.current = []
    setQueueRevision((revision) => revision + 1)
  }, [cancel, clearFailed, invalidate])

  // 순환 참조(playStep ↔ advance)는 ref 로 잇는다.
  const advanceRef = useRef<() => void>(() => {})

  /** indexRef 의 낱말을 새 토큰으로 읽는다 */
  const playStep = useCallback(() => {
    if (!playingRef.current) return
    const w = queueRef.current[indexRef.current]
    if (!w) return

    // 일시정지 중 수동 다음·이전도 현재 표시를 동기화하되 발화는 시작하지 않는다.
    setCurrentIndex(indexRef.current)
    if (pausedRef.current) return

    invalidate()
    const token = stepRef.current
    const alive = () => stepRef.current === token && playingRef.current
    stepDoneRef.current = false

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

    // 이 걸음의 실패 — 넘어가지 않고 멈춘다. 늦게 오는 이 걸음의 onEnd·타이머는 토큰을 바꿔 버린다.
    const fail = () => {
      if (settled || !alive()) return
      settled = true
      invalidate()
      failedRef.current = true
      setFailed(true)
      // 실패 중에는 일시정지가 없다 — 재개가 몰래 다시 읽지 않게 한다.
      pausedRef.current = false
      setIsPaused(false)
    }
    const say = (text: string, rate: number, onEnd: () => void) => {
      try {
        speakRef.current(text, { rate, onEnd, onError: fail })
      } catch {
        fail()
      }
    }

    const r = settingsRef.current.speed
    if (settingsRef.current.content === 'word-example') {
      say(w.word, r, () => {
        // 멈춤 뒤·건너뛴 뒤에는 예문을 읽지 않는다 — cancel 이 낱말의 onEnd 를 부른다.
        if (!alive()) return
        // 예문은 선택이다 — 없으면 읽은 척하지 않고 이 걸음을 끝낸다.
        if (!w.exampleEn?.trim()) {
          complete()
          return
        }
        later(() => {
          if (!alive() || pausedRef.current) return
          say(w.exampleEn, r * 0.95, complete)
        }, EXAMPLE_DELAY_MS)
      })
    } else {
      say(w.word, r, complete)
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
      clearFailed()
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
      // 첫 낱말에서 재시작하면 true/false/0은 모두 같아 React가 렌더를 생략한다. 새 큐 표시도 함께 갱신한다.
      setQueueRevision((revision) => revision + 1)
      playStep()
    },
    [cancel, clearFailed, invalidate, playStep, stopQueue]
  )

  const togglePause = useCallback(() => {
    // 실패 중 일시정지·재개는 아무것도 하지 않는다 — 다시 듣기는 학습자가 명시적으로 고른다.
    if (!playingRef.current || failedRef.current) return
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
    clearFailed()
    advance()
  }, [advance, cancel, clearFailed, invalidate])

  const prev = useCallback(() => {
    if (!playingRef.current) return
    invalidate()
    cancel()
    stepDoneRef.current = false
    clearFailed()
    indexRef.current = Math.max(0, indexRef.current - 1)
    playStep()
  }, [cancel, clearFailed, invalidate, playStep])

  const retry = useCallback(() => {
    // 실패가 아닐 때(이미 다시 듣는 중 · 두 번째 눌림) 는 아무것도 하지 않는다 — 같은 낱말을 겹쳐 읽지 않는다.
    if (!playingRef.current || !failedRef.current) return
    clearFailed()
    stepDoneRef.current = false
    playStep()
  }, [clearFailed, playStep])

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
    failed,
    retry,
    englishVoice,
  }
}
