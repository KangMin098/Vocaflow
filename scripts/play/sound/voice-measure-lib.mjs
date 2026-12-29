// scripts/play/sound/voice-measure-lib.mjs
// 37차 20:00 조율 — 소리 하나를 잰다: 높이(중앙 F0 Hz · YIN) · 말한 시간(고요 뺀 초) · 쉼(안쪽 고요 0.12초 넘는 것의 길이) · 크기(통합 LUFS · ffmpeg ebur128).
//   빠르기 = 낱말 수 / 말한 시간(첫 소리~끝 소리, 안쪽 쉼 포함 — 아이가 듣는 빠르기).
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const req = createRequire(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../apps/web/package.json'))
const { YIN } = req('pitchfinder')
const SR = 16000

export function decode(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 })
  return new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4)
}

// ffmpeg 은 ebur128 요약을 stderr 로 쓴다 — spawnSync 로 받는다
import { spawnSync } from 'node:child_process'
export function integratedLufs(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' })
  const m = [...String(r.stderr).matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()
  return m ? Number(m[1]) : null
}

export function measure(file, nWords) {
  const x = decode(file)
  const win = Math.round(SR * 0.02)
  const rms = []
  for (let i = 0; i + win <= x.length; i += win) { let s = 0; for (let k = 0; k < win; k++) s += x[i + k] ** 2; rms.push(Math.sqrt(s / win)) }
  const peak = Math.max(...rms, 1e-9)
  const on = rms.map((v) => v > peak * 0.06)
  const first = on.indexOf(true), last = on.lastIndexOf(true)
  const pauses = []
  let run = 0
  for (let i = first; i <= last; i++) { if (!on[i]) run++; else { if (run * 0.02 >= 0.12) pauses.push(run * 0.02); run = 0 } }
  const speech = first < 0 ? 0 : (last - first + 1) * 0.02
  const yin = YIN({ sampleRate: SR, threshold: 0.12 })
  const f0 = []
  const fw = 1024
  for (let i = 0; i + fw <= x.length; i += 512) {
    const fr = rms[Math.floor(i / win)] ?? 0
    if (fr < peak * 0.15) continue
    const p = yin(x.subarray(i, i + fw))
    if (p && p > 70 && p < 450) f0.push(p)
  }
  f0.sort((a, b) => a - b)
  const med = f0.length ? f0[Math.floor(f0.length / 2)] : null
  const spread = f0.length > 4 ? f0[Math.floor(f0.length * 0.9)] / f0[Math.floor(f0.length * 0.1)] : null
  return {
    seconds: Math.round((x.length / SR) * 100) / 100,
    speech: Math.round(speech * 100) / 100,
    wps: nWords && speech ? Math.round((nWords / speech) * 100) / 100 : null,
    pitch: med ? Math.round(med) : null,
    // 억양 폭 = 90%/10% 높이 비를 반음으로 — 단조로움(작을수록) 재기
    range_st: spread ? Math.round(12 * Math.log2(spread) * 10) / 10 : null,
    pauses: pauses.map((p) => Math.round(p * 100) / 100),
    lufs: integratedLufs(file),
  }
}

export const median = (a) => { const s = a.filter((v) => v != null).sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : null }
export const countWords = (t) => (t.match(/[A-Za-z0-9'’]+/g) ?? []).length
