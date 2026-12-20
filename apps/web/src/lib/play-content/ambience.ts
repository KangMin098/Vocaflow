// apps/web/src/lib/play-content/ambience.ts

import { sfxContext, sfxLevel, speechPlaying, type SfxLevel } from './sfx'

/**
 * everyEn Play 장면 환경음(PLAY_SOUND_DESIGN §2 「장면 환경」 · §3 믹스 규칙 · 6-1 E10).
 * 정원·마당은 산들바람과 작은 새, 밤의 집은 장작 타닥과 창밖 귀뚜라미를 아주 작게 깐다.
 * - 효과음과 같은 소리 장치를 쓰되 깨우지 않는다 — 아이의 첫 입력으로 장치가 깨어난 뒤에야 들린다(자동 재생 없음).
 * - 영어 음성이 나오는 동안은 더 낮춘다(약 −15dB). 보호자 「작게」는 환경음을 끄고(소리 줄이기 = 환경 끄기), 「끄기」는 모두 끈다.
 * - 16초 고리를 1초씩 겹쳐 이어 붙여 반복 이음새가 들리지 않게 한다.
 */
export type AmbienceKind = 'meadow' | 'hearth'

export const ambienceUrl = (kind: AmbienceKind) => `/audio/play-ambience/${kind}.m4a`

/** 환경 층 기본 크기 — 효과음 버스 대비 약 −15dB */
export const AMBIENCE_LEVEL = 0.18
/** 말소리가 나오는 동안 곱하는 값(약 −15dB) */
export const AMBIENCE_SPEECH_DUCK = 0.18
/** 고리끼리 겹치는 길이(초) */
export const AMBIENCE_OVERLAP = 1

export function ambienceGain(level: SfxLevel, speaking: boolean): number {
  if (level !== 'on') return 0
  return AMBIENCE_LEVEL * (speaking ? AMBIENCE_SPEECH_DUCK : 1)
}

/**
 * 다음 고리를 지금 예약할지 정한다(시각은 소리 장치 시계, 초). 1.5초 앞을 내다보고 예약하며,
 * 장치가 멈췄다 깨어나 이미 지난 시각이면 바로 다음 순간부터 시작한다. 예약하지 않으면 null.
 */
export function nextLoop(now: number, due: number, duration: number): { at: number; due: number } | null {
  if (!(duration > AMBIENCE_OVERLAP * 2)) return null
  if (now + 1.5 < due) return null
  const at = Math.max(due, now + 0.05)
  return { at, due: at + duration - AMBIENCE_OVERLAP }
}

const loaded = new Map<AmbienceKind, Promise<AudioBuffer | null>>()
function load(ctx: AudioContext, kind: AmbienceKind): Promise<AudioBuffer | null> {
  let pending = loaded.get(kind)
  if (!pending) {
    pending = typeof fetch !== 'function' ? Promise.resolve(null) : fetch(ambienceUrl(kind))
      .then(res => res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status))))
      .then(data => ctx.decodeAudioData(data))
      .catch(() => { loaded.delete(kind); return null })
    loaded.set(kind, pending)
  }
  return pending
}

/** 장면 환경음을 켠다. 돌려준 함수를 부르면 0.3초에 걸쳐 잦아들며 멈춘다. 소리를 낼 수 없는 기기는 아무것도 하지 않는다. */
export function startAmbience(kind: AmbienceKind): () => void {
  if (typeof window === 'undefined') return () => {}
  const ctx = sfxContext()
  if (!ctx) return () => {}
  let stopped = false
  let buffer: AudioBuffer | null = null
  let due = 0
  const sources = new Set<AudioBufferSourceNode>()
  let master: GainNode | null = null
  try { master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination) } catch { return () => {} }
  void load(ctx, kind).then(b => { buffer = b })

  const tick = () => {
    if (stopped || !master || ctx.state !== 'running') return
    const gain = ambienceGain(sfxLevel(), speechPlaying())
    try { master.gain.setTargetAtTime(gain, ctx.currentTime, 0.25) } catch { /* 음량 조절 실패는 무시 */ }
    if (!buffer || gain === 0) return
    const plan = nextLoop(ctx.currentTime, due, buffer.duration)
    if (!plan) return
    try {
      const src = ctx.createBufferSource(), fade = ctx.createGain()
      src.buffer = buffer
      fade.gain.setValueAtTime(0, plan.at)
      fade.gain.linearRampToValueAtTime(1, plan.at + AMBIENCE_OVERLAP)
      fade.gain.setValueAtTime(1, plan.at + buffer.duration - AMBIENCE_OVERLAP)
      fade.gain.linearRampToValueAtTime(0, plan.at + buffer.duration)
      src.connect(fade).connect(master)
      src.onended = () => { sources.delete(src) }
      src.start(plan.at)
      sources.add(src)
      due = plan.due
    } catch { /* 예약 실패는 다음 차례에 다시 */ }
  }
  const timer = window.setInterval(tick, 400)
  tick()
  return () => {
    if (stopped) return
    stopped = true
    window.clearInterval(timer)
    try {
      master?.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
      const end = ctx.currentTime + 0.4
      for (const src of sources) src.stop(end)
    } catch { /* 이미 멈춘 소리 */ }
  }
}
