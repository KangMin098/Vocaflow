// apps/web/src/lib/workspace/speech-recognition.ts
//
// Web Speech API (SpeechRecognition) 얇은 래퍼 — 따라읽기 발화의 "대략 인식".
//
// 정책:
//   - 외부 의존 0. Chrome/Edge/Safari = webkitSpeechRecognition.
//   - 미지원 브라우저(Firefox 등)는 supported=false → 호출측이 듣기 중심 fallback.
//   - 한 문장 단위로 짧게 start → 침묵/결과 시 onend. interimResults 로 라이브 하이라이트.
//   - 기본 인식은 브라우저가 소리를 서버로 보낼 수 있다(Chrome). 기기 안 처리만 허용해야 하는 화면은
//     onDeviceRecognitionAvailability() 로 'available' 을 확인한 뒤 createRecognizer(lang, { processLocally: true }) 를 쓴다
//     (Web Speech API 의 SpeechRecognition.available({ langs, processLocally }) · recognition.processLocally, Chrome 139+).
//     옵션 없이 부르는 기존 화면(따라읽기)의 동작은 그대로다.
//   - 언어 팩이 없을 때('downloadable')는 보호자 동작 안에서 installOnDeviceRecognition() 으로 받을 수 있다
//     (SpeechRecognition.install({ langs, processLocally })). 이 모듈의 다른 함수는 아무것도 받지 않는다.
//
// lib.dom 에 SpeechRecognition 타입이 없어 최소 인터페이스만 로컬 선언한다.

'use client'

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string
  readonly confidence: number
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean
  readonly length: number
  readonly [index: number]: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionResultListLike {
  readonly length: number
  readonly [index: number]: SpeechRecognitionResultLike
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number
  readonly results: SpeechRecognitionResultListLike
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string
}

interface SpeechRecognitionLike {
  lang: string
  /** 기기 안 인식만 쓰라는 요청(지원 브라우저에만 있다). */
  processLocally?: boolean
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}

/** 기기 안 인식 언어 팩 상태 — 명세의 AvailabilityStatus. */
export type OnDeviceRecognitionStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable'

interface SpeechRecognitionOptionsLike {
  langs: string[]
  processLocally?: boolean
}

type SpeechRecognitionCtor = (new () => SpeechRecognitionLike) & {
  available?: (options: SpeechRecognitionOptionsLike) => Promise<unknown>
  install?: (options: SpeechRecognitionOptionsLike) => Promise<unknown>
}

function getCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** 현재 브라우저가 음성 인식을 지원하는지. */
export function isSpeechRecognitionSupported(): boolean {
  return getCtor() !== null
}

const ON_DEVICE_STATUSES: readonly OnDeviceRecognitionStatus[] = ['available', 'downloadable', 'downloading', 'unavailable']

/**
 * 이 브라우저가 lang 을 기기 안에서(소리를 서버로 보내지 않고) 인식할 수 있는지.
 * 인식 API·available()·processLocally 가 없거나, 확인이 실패하거나, 알 수 없는 값이면 'unavailable'.
 * 'available' 만 지금 바로 기기 안에서 쓸 수 있다는 뜻이다(언어 팩 설치 완료). 권한을 묻지 않는다.
 */
export async function onDeviceRecognitionAvailability(lang = 'en-US'): Promise<OnDeviceRecognitionStatus> {
  const Ctor = getCtor()
  if (!Ctor || typeof Ctor.available !== 'function') return 'unavailable'
  if (!('processLocally' in Ctor.prototype)) return 'unavailable'
  try {
    const status = await Ctor.available({ langs: [lang], processLocally: true })
    return ON_DEVICE_STATUSES.includes(status as OnDeviceRecognitionStatus) ? (status as OnDeviceRecognitionStatus) : 'unavailable'
  } catch {
    return 'unavailable'
  }
}

/**
 * 이 브라우저가 기기 안 인식 언어 팩을 받아 줄 수 있는지(SpeechRecognition.install 과 processLocally 가 있는지).
 * 확인만 한다 — 아무것도 받지 않고 권한도 묻지 않는다.
 */
export function canInstallOnDeviceRecognition(): boolean {
  const Ctor = getCtor()
  return !!Ctor && typeof Ctor.install === 'function' && 'processLocally' in Ctor.prototype
}

/**
 * 기기 안 인식 언어 팩을 받는다 — SpeechRecognition.install({ langs: [lang], processLocally: true }).
 * 내려받기를 시작하려면 사용자 동작(클릭) 안에서 불러야 한다: 이 함수는 첫 await 전에 install 을 부르므로
 * 클릭 처리기에서 곧바로 부르면 된다. 브라우저가 정확히 true 로 답할 때만 true —
 * API 없음·false·거절(NotAllowedError 등)은 모두 false. 마이크 권한을 묻지 않는다.
 */
export async function installOnDeviceRecognition(lang = 'en-US'): Promise<boolean> {
  if (!canInstallOnDeviceRecognition()) return false
  const Ctor = getCtor() as SpeechRecognitionCtor & { install: NonNullable<SpeechRecognitionCtor['install']> }
  try {
    return (await Ctor.install({ langs: [lang], processLocally: true })) === true
  } catch {
    return false
  }
}

export interface RecognizerOptions {
  /**
   * true 면 기기 안 인식만 요청한다(recognition.processLocally = true).
   * 이 속성을 모르는 브라우저에서는 서버 인식으로 새지 않게 start 가 false 를 돌려주고 인식기를 만들지 않는다.
   */
  processLocally?: boolean
}

export interface RecognizerHandlers {
  /** 중간/최종 누적 transcript (라이브 하이라이트용). */
  onInterim?: (transcript: string) => void
  /** 세션 종료 시 확정된 최종 transcript (없으면 호출 안 됨). */
  onFinal?: (transcript: string) => void
  /** 오류 (예: 'not-allowed' = 마이크 거부). */
  onError?: (error: string) => void
  /** 인식 종료 (결과·침묵·stop 어느 경우든). */
  onEnd?: () => void
}

export interface Recognizer {
  /** 인식 시작. 지원 안 되거나 start 실패 시 false. */
  start(handlers: RecognizerHandlers): boolean
  /** 정상 종료 요청 (onend 발생). */
  stop(): void
  /** 즉시 중단 (onend 미보장). */
  abort(): void
}

/**
 * 재사용 가능한 recognizer 인스턴스 생성.
 * 한 인스턴스로 여러 문장을 순차 start/stop 한다 (매 start 마다 내부 SpeechRecognition 재생성 —
 * 일부 브라우저가 재사용 인스턴스에서 onend 누락되는 문제 회피).
 */
export function createRecognizer(lang = 'en-US', options: RecognizerOptions = {}): Recognizer {
  const Ctor = getCtor()
  const local = options.processLocally === true
  let rec: SpeechRecognitionLike | null = null
  let active = false

  function cleanup(): void {
    if (rec) {
      rec.onresult = null
      rec.onerror = null
      rec.onend = null
      rec.onstart = null
    }
  }

  return {
    start(handlers) {
      if (!Ctor) return false
      if (local && !('processLocally' in Ctor.prototype)) return false
      // 이전 인스턴스 정리
      if (rec) {
        try {
          rec.abort()
        } catch {
          /* noop */
        }
        cleanup()
        rec = null
      }

      const r = new Ctor()
      r.lang = lang
      if (local) r.processLocally = true
      r.continuous = false
      r.interimResults = true
      r.maxAlternatives = 1

      let finalText = ''

      r.onresult = (event) => {
        let interim = ''
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i]
          if (!result) continue
          const alt = result[0]
          if (!alt) continue
          if (result.isFinal) finalText += `${alt.transcript} `
          else interim += alt.transcript
        }
        const combined = `${finalText}${interim}`.trim()
        if (combined) handlers.onInterim?.(combined)
      }

      r.onerror = (event) => {
        handlers.onError?.(event.error)
      }

      r.onend = () => {
        active = false
        const trimmed = finalText.trim()
        if (trimmed) handlers.onFinal?.(trimmed)
        handlers.onEnd?.()
      }

      rec = r
      active = true
      try {
        r.start()
      } catch {
        active = false
        return false
      }
      return true
    },

    stop() {
      if (rec && active) {
        try {
          rec.stop()
        } catch {
          /* noop */
        }
      }
    },

    abort() {
      if (rec) {
        try {
          rec.abort()
        } catch {
          /* noop */
        }
        active = false
      }
    },
  }
}
