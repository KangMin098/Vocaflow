// scripts/kids/voice/queue/split.mjs
// Q2 자르기(설계 §2.1): 받은 소리 하나를 무음에서 조각으로 자르고, 조각 수를 문장 수와 대조하고,
// 앞뒤 무음을 정리하고, 쪽 소리로 다시 이어 문장 시각을 낸다. 어긋나면 받아 적기 시각으로 경계를 다시 찾는다. 순수 함수.
import { findSilences } from '../tts-checks.mjs'

/** PCM s16le Buffer → Float32Array(-1..1) */
export function pcmToFloat(pcm) {
  const n = Math.floor(pcm.byteLength / 2), out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = pcm.readInt16LE(i * 2) / 32768
  return out
}

/** Float32 → PCM s16le Buffer */
export function floatToPcm(samples) {
  const buf = Buffer.alloc(samples.length * 2)
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32768))), i * 2)
  return buf
}

/**
 * 무음 자르기. n = 기대 조각 수. 반환 { ok, ranges:[{start,end}](초), gaps, extra }.
 * 무음이 n-1 보다 많으면 가장 긴 n-1 개에서 자른다(쉼표 쉼은 짧다) — extra 로 남긴다. 모자라면 ok:false.
 */
export function cutOnSilence(samples, rate, n, minSilence) {
  const duration = samples.length / rate
  if (n <= 1) return { ok: true, ranges: [{ start: 0, end: duration }], gaps: [], extra: 0 }
  const gaps = findSilences(samples, rate, minSilence)
  if (gaps.length < n - 1) return { ok: false, ranges: [], gaps, extra: 0, why: `무음 ${gaps.length} < 경계 ${n - 1}` }
  const chosen = [...gaps].sort((a, b) => (b.end - b.start) - (a.end - a.start)).slice(0, n - 1).sort((a, b) => a.start - b.start)
  const cuts = chosen.map((g) => (g.start + g.end) / 2)
  const edges = [0, ...cuts, duration]
  return { ok: true, ranges: edges.slice(1).map((end, i) => ({ start: edges[i], end })), gaps, extra: gaps.length - (n - 1) }
}

/**
 * 무음 길이를 차례로 바꿔 자르기(첫 값 = cfg.silence_seconds, 다음 = cfg.silence_fallback_seconds).
 * 무음 수가 꼭 n-1 인 첫 값을 고르고, 없으면 ok 인 첫 값(가장 긴 무음에서 자름), 그것도 없으면 마지막 실패. 반환에 쓴 값 silence.
 */
export function cutWithFallback(samples, rate, n, silences) {
  const list = [...new Set(silences.filter((x) => Number.isFinite(x) && x > 0))]
  const tries = list.map((sec) => ({ ...cutOnSilence(samples, rate, n, sec), silence: sec }))
  return tries.find((t) => t.ok && t.extra === 0) ?? tries.find((t) => t.ok) ?? tries[tries.length - 1] ?? { ok: false, ranges: [], gaps: [], extra: 0, why: '무음 값 없음' }
}

/**
 * 받아 적기 시각으로 경계 다시 찾기. times = [{n, start, end}](조각 번호별, 초). 번호가 1..n 모두 있고 차례대로일 때만 ok.
 * 경계는 앞 조각 끝과 다음 조각 시작의 가운데.
 */
export function rangesFromTimes(times, n, duration) {
  const byN = new Map((times ?? []).map((t) => [Number(t.n), t]))
  const list = []
  for (let i = 1; i <= n; i++) {
    const t = byN.get(i)
    if (!t || !(Number.isFinite(t.start) && Number.isFinite(t.end)) || t.end <= t.start) return { ok: false, ranges: [], why: `조각 ${i} 시각 없음` }
    if (list.length && t.start < list[list.length - 1].start) return { ok: false, ranges: [], why: `조각 ${i} 차례 바뀜` }
    list.push(t)
  }
  const ranges = list.map((t, i) => ({
    start: i === 0 ? 0 : (list[i - 1].end + t.start) / 2,
    end: i === n - 1 ? duration : (t.end + list[i + 1].start) / 2,
  }))
  return { ok: true, ranges }
}

/** 받아 적기 시각 요청 글(일반 대화 모델). 응답은 JSON 배열 [{n,start,end,text}]. */
export function timesPrompt(texts) {
  return `This audio reads ${texts.length} numbered English segments in order, separated by pauses:\n${texts.map((t, i) => `${i + 1}. ${t}`).join('\n')}\nReturn ONLY a JSON array, one object per segment: {"n": number, "start": seconds, "end": seconds, "text": "what was actually said"}. Use the real audio timing.`
}

export function parseTimes(text) {
  const m = String(text).match(/\[[\s\S]*\]/)
  if (!m) return null
  try { const arr = JSON.parse(m[0]); return Array.isArray(arr) ? arr.map((t) => ({ n: Number(t.n), start: Number(t.start), end: Number(t.end), text: String(t.text ?? '') })) : null } catch { return null }
}

/** 조각 앞뒤 무음 정리 — 문턱 아래 틀을 깎고 0.06초 남긴다. */
export function trim(samples, rate, floor = 300 / 32768, pad = 0.06) {
  let s = 0, e = samples.length - 1
  while (s < e && Math.abs(samples[s]) < floor) s++
  while (e > s && Math.abs(samples[e]) < floor) e--
  const p = Math.round(rate * pad)
  return samples.subarray(Math.max(0, s - p), Math.min(samples.length, e + p + 1))
}

/** 구간대로 잘라 정리한 조각 Float32 들. */
export function slice(samples, rate, ranges) {
  return ranges.map((r) => trim(samples.subarray(Math.round(r.start * rate), Math.round(r.end * rate)), rate))
}

/** 쪽 소리로 다시 잇기 — 조각 사이 gap 초. 반환 { samples, starts:[초], seconds }. */
export function joinPage(pieces, rate, gap = 0.35) {
  const g = Math.round(gap * rate)
  const total = pieces.reduce((a, p) => a + p.length, 0) + g * Math.max(0, pieces.length - 1)
  const out = new Float32Array(total), starts = []
  let at = 0
  pieces.forEach((p, i) => { if (i) at += g; starts.push(Math.round((at / rate) * 1000) / 1000); out.set(p, at); at += p.length })
  return { samples: out, starts, seconds: total / rate }
}
