// apps/web/src/components/kids/papercut/motion/voice-window.ts
// 낱말 소리에서 목소리가 정말 나는 때를 재어, 뜻 장면의 몸짓이 말 위에 얹히지도 말 뒤에 멍하니 서지도 않게 한다.
// 목소리는 배역마다 다르고(이야기꾼이 무리마다 다르다) 길이 · 크기 · 앞뒤 빈 소리가 제각각이라, 파일 길이가 아니라 소리의 크기를 본다. 목소리를 바꿔도 여기 손댈 것이 없다.
import { voiceSrc } from '@/lib/play-content/voice'
import type { Sequence } from './castle/sequence'

/** 초. missing = 소리가 없다(글자와 몸짓만으로 간다) */
export type VoiceWindow = { start: number; end: number; missing?: true; /** 말하는 토막들. 사이의 쉼에서는 입을 다문다 */ talk?: [number, number][]; /** 앞뒤의 빈 소리를 잘라 둔 같은 녹음(이 창 안에서만 쓰는 주소). 곧바로 울린다 */ clip?: string }
const FRAME_S = 0.01
/** 가장 큰 소리에 견준 문턱과 그 위 한도. 작게 녹음한 목소리도 같은 자로 잰다 */
const OF_PEAK = 0.04, NOISE_CAP = 0.12, OVER_NOISE = 2.2, SILENCE = 0.0008
/** 이만큼 쉬면 말이 끊긴 것(그동안 입을 다문다) */
const PAUSE_FRAMES = 16
/** 이보다 짧고 말에서 이만큼 떨어진 소리는 딸깍이다. 「cat」 끝의 t 처럼 가까운 것은 말이다 */
const CLICK_FRAMES = 4, NEAR_FRAMES = 20

/** 0.01초씩 크기를 재어 말이 들리는 때를 찾는다. 다 조용하면 null */
export function windowOf(data: Float32Array, rate: number): VoiceWindow | null {
  const n = Math.max(1, Math.round(rate * FRAME_S)), loud: number[] = []
  for (let i = 0; i < data.length; i += n) { let sum = 0; const to = Math.min(data.length, i + n); for (let j = i; j < to; j++) sum += data[j] * data[j]; loud.push(Math.sqrt(sum / (to - i))) }
  // 한 칸만 튀는 딸깍이 가장 큰 소리 노릇을 하지 않게 세 칸의 가운데 값으로 본다. 바탕 소음은 가장 조용한 열째 칸
  const calm = loud.map((v, i) => [loud[i - 1] ?? v, v, loud[i + 1] ?? v].sort((a, b) => a - b)[1]), peak = calm.reduce((a, b) => Math.max(a, b), 0)
  if (peak < SILENCE) return null
  const noise = [...calm].sort((a, b) => a - b)[Math.floor(calm.length * 0.1)] ?? 0, limit = Math.max(SILENCE, OF_PEAK * peak, Math.min(NOISE_CAP * peak, OVER_NOISE * noise))
  let runs: [number, number][] = []
  loud.forEach((v, i) => { if (v <= limit) return; const r = runs.at(-1); if (r && i - r[1] <= 2) r[1] = i + 1; else runs.push([i, i + 1]) })
  const big = runs.filter(([a, b]) => b - a > CLICK_FRAMES)
  if (big.length) runs = runs.filter(r => r[1] - r[0] > CLICK_FRAMES || big.some(b => r[0] - b[1] <= NEAR_FRAMES && b[0] - r[1] <= NEAR_FRAMES))
  if (!runs.length) return null
  const talk: [number, number][] = []
  for (const [a, b] of runs) { const t = talk.at(-1); if (t && a - t[1] < PAUSE_FRAMES) t[1] = b; else talk.push([a, b]) }
  return { start: talk[0][0] * FRAME_S, end: talk[talk.length - 1][1] * FRAME_S, talk: talk.map(([a, b]) => [a * FRAME_S, b * FRAME_S]) }
}

/** 앞뒤에 남기는 숨 */
const LEAD_S = 0.06, TAIL_S = 0.14
/** 녹음에서 말이 있는 토막만 wav 로. 소리는 바꾸지 않는다 */
export function trimmed(data: Float32Array, rate: number, w: VoiceWindow): { bytes: Uint8Array<ArrayBuffer>; voice: VoiceWindow } {
  const a = Math.max(0, Math.round((w.start - LEAD_S) * rate)), b = Math.min(data.length, Math.round((w.end + TAIL_S) * rate)), n = b - a, bytes = new Uint8Array(44 + n * 2), v = new DataView(bytes.buffer), text = (at: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(at + i, t.charCodeAt(i)) }
  text(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, data[a + i])) * 32767), true)
  return { bytes, voice: { start: w.start - a / rate, end: w.end - a / rate, ...(w.talk ? { talk: w.talk.map(([x, y]): [number, number] => [x - a / rate, y - a / rate]) } : {}) } }
}

const seen = new Map<string, Promise<VoiceWindow | null>>(), known = new Map<string, VoiceWindow>()
type Ctor = new (channels: number, length: number, rate: number) => OfflineAudioContext
/** 장면을 데울 때 미리 부른다. 재지 못하면 null 이고 장면은 정해 둔 시간표대로 간다 */
export function measureVoice(src: string): Promise<VoiceWindow | null> {
  const url = voiceSrc(src), at = `${src} ${url}`, old = seen.get(at); if (old) return old
  const job = (async (): Promise<VoiceWindow | null> => {
    try {
      const r = url ? await fetch(url) : null // '' = 일부러 비워 둔 자리(받아 적기에서 떨어진 낱말)
      if (!r || r.status === 404 || r.status === 410) { const w = { start: 0, end: 0, missing: true } as const; known.set(at, w); return w }
      const C = (globalThis as { OfflineAudioContext?: Ctor; webkitOfflineAudioContext?: Ctor }).OfflineAudioContext ?? (globalThis as { webkitOfflineAudioContext?: Ctor }).webkitOfflineAudioContext
      if (!r.ok || !C) return null
      const b = await new C(1, 1, 44_100).decodeAudioData(await r.arrayBuffer()), raw = windowOf(b.getChannelData(0), b.sampleRate)
      if (!raw) return null
      const t = trimmed(b.getChannelData(0), b.sampleRate, raw), w: VoiceWindow = { ...t.voice, clip: URL.createObjectURL(new Blob([t.bytes], { type: 'audio/wav' })) }
      known.set(at, w)
      return w
    } catch { return null }
  })()
  seen.set(at, job); void job.then(w => { if (!w) seen.delete(at) })
  return job
}
/** 이미 잰 것만 곧바로 준다. 같은 자리라도 배역이 바뀌어 다른 녹음이 놓이면 앞의 값을 쓰지 않는다 */
export const voiceWindowNow = (src: string): VoiceWindow | null => known.get(`${src} ${voiceSrc(src)}`) ?? null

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
