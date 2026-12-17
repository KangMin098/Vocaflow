// scripts/play-sfx/studio.mjs
// Mono signed 16-bit little endian, 44100 Hz. Trimmed, peak-normalized VSCO CE attacks.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const load = file => readFileSync(new URL('./studio/' + file, import.meta.url))
export const sources = JSON.parse(load('sources.json'))
const clips = new Map(sources.map(({ file, processed_sha256 }) => {
  const data = load(file)
  if (createHash('sha256').update(data).digest('hex') !== processed_sha256) throw new Error(file)
  const clip = Float32Array.from({ length: data.length / 2 }, (_, i) => data.readInt16LE(i * 2) / 32768)
  // Dampen the metal strike before pitching it up, keeping the ringing fundamental.
  if (file === 'glass.pcm') {
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < clip.length; i++) clip[i] = 0.78 * clip[i - 1] + 0.22 * clip[i]
    }
  }
  return [file.split('.')[0], clip]
}))

// Keep the attack intact. The release varies with articulation, independently of playback speed.
export function hit(buf, sr, instrument, rate, at, gain, decay) {
  const clip = clips.get(instrument)
  const step = rate * 44100 / sr
  const start = Math.round(at * sr)
  const count = Math.min(buf.length - start, Math.floor((clip.length - 1) / step))
  for (let i = 0; i < count; i++) {
    const x = step * i, j = Math.floor(x)
    const sample = clip[j] + (clip[j + 1] - clip[j]) * (x - j)
    buf[start + i] += sample * gain * Math.exp(-i / (sr * decay)) * Math.min(1, (count - i) / (sr * 0.024))
  }
}
