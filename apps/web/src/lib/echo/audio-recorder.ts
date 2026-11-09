// apps/web/src/lib/echo/audio-recorder.ts
//
// EchoMatch Layer 3 — getUserMedia + MediaRecorder 사용자 음성 녹음.
// noise suppression + echo cancellation + AudioBuffer 변환.

export interface RecordingResult {
  audioBuffer: AudioBuffer
  blob: Blob
  durationMs: number
}

let mediaStream: MediaStream | null = null
let micRequest: Promise<MediaStream> | null = null
let micGeneration = 0
let audioCtx: AudioContext | null = null

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    audioCtx = new AC()
  }
  return audioCtx
}

export async function requestMicAccess(): Promise<MediaStream> {
  if (mediaStream && mediaStream.active) return mediaStream
  if (micRequest) return micRequest
  const generation = micGeneration
  // 동시에 눌러도 권한 요청 하나를 공유해, 덮어쓰여 해제하지 못하는 스트림을 만들지 않는다.
  const request = navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  }).then((stream) => {
    // 권한 창이 열린 동안 화면을 떠났다면 늦게 허용된 마이크도 즉시 해제한다.
    // 이전 방문의 요청이 새 방문의 스트림을 덮어쓰거나 녹음을 시작하지 못하게 한다.
    if (generation !== micGeneration) {
      stream.getTracks().forEach((track) => track.stop())
      throw new DOMException('Microphone request cancelled', 'AbortError')
    }
    mediaStream = stream
    return stream
  })
  micRequest = request
  try {
    return await request
  } finally {
    // 이전 요청의 완료가 새 방문에서 대기 중인 요청을 지우면 안 된다.
    if (micRequest === request) micRequest = null
  }
}

export function hasMicPermission(): boolean {
  return !!mediaStream && mediaStream.active
}

export function releaseMic(): void {
  micGeneration += 1
  micRequest = null
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop())
    mediaStream = null
  }
}

/** 녹음 시작 — stop() 으로 종료. */
export async function recordUntilStop(): Promise<{
  stop: () => Promise<RecordingResult>
  analyser: AnalyserNode
}> {
  const stream = await requestMicAccess()
  const ctx = getAudioContext()
  if (ctx.state === 'suspended') await ctx.resume()

  // 실시간 파형 분석용 AnalyserNode
  const source = ctx.createMediaStreamSource(stream)
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 2048
  source.connect(analyser)

  // 녹음용 MediaRecorder
  const mime =
    MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : ''
  const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }
  const startedAt = performance.now()
  recorder.start()

  function stop(): Promise<RecordingResult> {
    return new Promise((resolve, reject) => {
      recorder.onstop = async () => {
        try {
          const blob = new Blob(chunks, { type: mime || 'audio/webm' })
          const arrayBuf = await blob.arrayBuffer()
          const audioBuffer = await ctx.decodeAudioData(arrayBuf)
          const durationMs = performance.now() - startedAt
          source.disconnect()
          resolve({ audioBuffer, blob, durationMs })
        } catch (e) {
          reject(e)
        }
      }
      recorder.stop()
    })
  }

  return { stop, analyser }
}

/**
 * AudioBuffer 재생 (Promise).
 * signal 을 주면 abort 때 **이 소스만** 멈추고 끝난 것으로 resolve 한다 — 공용 AudioContext 는 닫지 않는다
 * (다른 재생까지 끊지 않게). 이미 abort 된 signal 이면 시작하지 않는다.
 * 공용 컨텍스트가 멈춰(suspended) 있으면 resume 을 기다린 뒤 시작한다 — 멈춘 시계에서 start 하면 소리도 끝도 없이
 * 다시 듣기가 영영 「재생 중」으로 남는다. resume 실패는 reject(재생기의 오류 처리로). resume 대기 중 abort 는 바로
 * 끝내고, 늦은 resume 성공에도 소스를 만들지 않으며 늦은 실패도 삼켜 둔다(이미 끝난 재생의 일이다).
 */
export function playAudioBuffer(buffer: AudioBuffer, opts?: { signal?: AbortSignal }): Promise<void> {
  return new Promise((resolve, reject) => {
    const signal = opts?.signal
    if (signal?.aborted) {
      resolve()
      return
    }
    const ctx = getAudioContext()
    if (ctx.state !== 'suspended') {
      startOwnedSource(ctx, buffer, signal, resolve)
      return
    }
    let settled = false
    const onAbortWhileResuming = () => {
      signal?.removeEventListener('abort', onAbortWhileResuming)
      settled = true
      resolve()
    }
    signal?.addEventListener('abort', onAbortWhileResuming, { once: true })
    ctx.resume().then(
      () => {
        signal?.removeEventListener('abort', onAbortWhileResuming)
        if (settled) return
        settled = true
        // resume 뒤 소스 생성 · 연결 · 시작이 throw 하면 then 안에서 삼켜지지 않게 이 Promise 를 reject 한다
        // (running 분기는 executor 안이라 이미 reject 된다).
        try {
          startOwnedSource(ctx, buffer, signal, resolve)
        } catch (e) {
          reject(e)
        }
      },
      (e: unknown) => {
        signal?.removeEventListener('abort', onAbortWhileResuming)
        if (settled) return
        settled = true
        reject(e)
      },
    )
  })
}

/**
 * 소스 하나를 만들어 끝까지(또는 abort 까지) 재생한다. 공용 컨텍스트는 건드리지 않는다.
 * 시작 전에 throw 하면 이 호출이 붙인 리스너 · 연결만 걷고 다시 throw 한다.
 */
function startOwnedSource(
  ctx: AudioContext,
  buffer: AudioBuffer,
  signal: AbortSignal | undefined,
  resolve: () => void,
): void {
  const src = ctx.createBufferSource()
  const onAbort = () => {
    try {
      src.stop()
    } catch {
      /* 이미 끝남 */
    }
  }
  src.onended = () => {
    signal?.removeEventListener('abort', onAbort)
    src.disconnect()
    resolve()
  }
  try {
    src.buffer = buffer
    src.connect(ctx.destination)
    signal?.addEventListener('abort', onAbort, { once: true })
    src.start()
  } catch (e) {
    signal?.removeEventListener('abort', onAbort)
    src.onended = null
    try {
      src.disconnect()
    } catch {
      /* 연결 전 실패 */
    }
    throw e
  }
}

/** 두 AudioBuffer 동시 재생 (overlay 비교용) */
export function playBothOverlay(
  refBuffer: AudioBuffer,
  userBuffer: AudioBuffer,
): Promise<void> {
  const ctx = getAudioContext()
  const refSrc = ctx.createBufferSource()
  const userSrc = ctx.createBufferSource()
  refSrc.buffer = refBuffer
  userSrc.buffer = userBuffer

  const refGain = ctx.createGain()
  refGain.gain.value = 0.7
  const userGain = ctx.createGain()
  userGain.gain.value = 0.7

  refSrc.connect(refGain).connect(ctx.destination)
  userSrc.connect(userGain).connect(ctx.destination)

  return new Promise((resolve) => {
    let done = 0
    const maybeResolve = () => {
      done += 1
      if (done === 2) resolve()
    }
    refSrc.onended = maybeResolve
    userSrc.onended = maybeResolve
    const now = ctx.currentTime
    refSrc.start(now)
    userSrc.start(now)
  })
}
