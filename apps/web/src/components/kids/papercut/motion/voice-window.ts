// apps/web/src/components/kids/papercut/motion/voice-window.ts
// 낱말 소리에서 목소리가 정말 나는 때를 재어, 뜻 장면의 몸짓이 말 위에 얹히지도 말 뒤에 멍하니 서지도 않게 한다.
// 새 목소리(12-28 cedar)는 낱말마다 길이가 0.6~2.8초로 다르고 앞뒤에 빈 소리가 있어, 파일 길이가 아니라 소리의 크기를 본다.
import { voiceSrc } from '@/lib/play-content/voice'
import type { Sequence } from './castle/sequence'

/** 초. missing = 소리가 없다(글자와 몸짓만으로 간다) */
export type VoiceWindow = { start: number; end: number; missing?: true; /** 앞뒤의 빈 소리를 잘라 둔 같은 녹음(이 창 안에서만 쓰는 주소). 곧바로 울린다 */ clip?: string }
const FRAME_S = 0.01, FLOOR = 0.006, OF_PEAK = 0.05

/** 0.01초씩 크기를 재어 처음과 마지막으로 들리는 때를 찾는다. 다 조용하면 null */
export function windowOf(data: Float32Array, rate: number): VoiceWindow | null {
  const n = Math.max(1, Math.round(rate * FRAME_S)), loud: number[] = []
  for (let i = 0; i < data.length; i += n) { let sum = 0; const to = Math.min(data.length, i + n); for (let j = i; j < to; j++) sum += data[j] * data[j]; loud.push(Math.sqrt(sum / (to - i))) }
  const limit = Math.max(FLOOR, OF_PEAK * loud.reduce((a, b) => Math.max(a, b), 0)), first = loud.findIndex(v => v > limit)
  if (first < 0) return null
  let last = loud.length - 1; while (loud[last] <= limit) last--
  return { start: first * FRAME_S, end: (last + 1) * FRAME_S }
}

/** 앞뒤에 남기는 숨 */
const LEAD_S = 0.06, TAIL_S = 0.14
/** 녹음에서 말이 있는 토막만 wav 로. 소리는 바꾸지 않는다 */
export function trimmed(data: Float32Array, rate: number, w: VoiceWindow): { bytes: Uint8Array<ArrayBuffer>; voice: VoiceWindow } {
  const a = Math.max(0, Math.round((w.start - LEAD_S) * rate)), b = Math.min(data.length, Math.round((w.end + TAIL_S) * rate)), n = b - a, bytes = new Uint8Array(44 + n * 2), v = new DataView(bytes.buffer), text = (at: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(at + i, t.charCodeAt(i)) }
  text(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, data[a + i])) * 32767), true)
  return { bytes, voice: { start: w.start - a / rate, end: w.end - a / rate } }
}

const seen = new Map<string, Promise<VoiceWindow | null>>(), known = new Map<string, VoiceWindow>()
type Ctor = new (channels: number, length: number, rate: number) => OfflineAudioContext
/** 장면을 데울 때 미리 부른다. 재지 못하면 null 이고 장면은 정해 둔 시간표대로 간다 */
export function measureVoice(src: string): Promise<VoiceWindow | null> {
  const old = seen.get(src); if (old) return old
  const job = (async (): Promise<VoiceWindow | null> => {
    try {
      const url = voiceSrc(src), r = url ? await fetch(url) : null // '' = 일부러 비워 둔 자리(받아 적기에서 떨어진 낱말)
      if (!r || r.status === 404 || r.status === 410) { const w = { start: 0, end: 0, missing: true } as const; known.set(src, w); return w }
      const C = (globalThis as { OfflineAudioContext?: Ctor; webkitOfflineAudioContext?: Ctor }).OfflineAudioContext ?? (globalThis as { webkitOfflineAudioContext?: Ctor }).webkitOfflineAudioContext
      if (!r.ok || !C) return null
      const b = await new C(1, 1, 44_100).decodeAudioData(await r.arrayBuffer()), raw = windowOf(b.getChannelData(0), b.sampleRate)
      if (!raw) return null
      const t = trimmed(b.getChannelData(0), b.sampleRate, raw), w: VoiceWindow = { ...t.voice, clip: URL.createObjectURL(new Blob([t.bytes], { type: 'audio/wav' })) }
      known.set(src, w)
      return w
    } catch { return null }
  })()
  seen.set(src, job); void job.then(w => { if (!w) seen.delete(src) })
  return job
}
/** 이미 잰 것만 곧바로 준다 */
export const voiceWindowNow = (src: string): VoiceWindow | null => known.get(src) ?? null

/** 말이 끝나고 몸짓이 서기까지. 단추를 누른 뒤 소리가 나기까지 기기가 쓰는 0.1초 남짓을 더했다 */
const BEAT_MS = 160
/** 소리가 없을 때 글자를 읽을 틈 */
const SILENT_MS = 420
/** 남은 동작 사이를 이보다 더 좁히지 않는다(동작끼리 겹친다) */
const TIGHT = 0.86
/** 「먼저 말하고, 그다음 몸짓」 꼴의 시간표를 이 낱말의 말 길이에 맞춘다. 끝나는 때는 늦추지 않는다 — 보는 시간은 그대로거나 짧다 */
export function paced(q: Sequence, voice: VoiceWindow | null | undefined): Sequence {
  if (!voice) return q
  const said = q.steps.some(s => s.part === 'line' && s.at === 0), rest = q.steps.filter(s => s.at > 0), first = rest.reduce((a, s) => Math.min(a, s.at), Infinity)
  if (!said || first < 700 || !Number.isFinite(first)) return q
  if (voice.missing) { const d = first - SILENT_MS; return { ...q, ms: q.ms - d, steps: q.steps.map(s => (s.at > 0 ? { ...s, at: s.at - d } : s)) } }
  const want = voice.end * 1000 + BEAT_MS
  if (want <= first) return q
  const from = Math.min(want, q.ms - TIGHT * (q.ms - first)), k = (q.ms - from) / (q.ms - first)
  return { ...q, steps: q.steps.map(s => (s.at > 0 ? { ...s, at: Math.round(from + (s.at - first) * k) } : s)) }
}
