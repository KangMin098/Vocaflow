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
  return rangesFromTimesImpl(times, n, duration)
}

/** 문장 말하기 길이 무게 — 글자 수 + 말줄임·쉼표 쉼. */
export function textWeight(text) {
  const t = String(text ?? '')
  const letters = (t.match(/[A-Za-z0-9]/g) ?? []).length
  const pauses = (t.match(/…|\.\.\.|[,;:—]/g) ?? []).length
  return Math.max(4, letters + 6 * pauses)
}

/**
 * 문장 길이에 맞춘 경계 고르기(밀림 없음). 무음 후보(minSilence 이상) 중 n-1 개를, 문장 글 길이로 기대한
 * 누적 시각에 가깝고 긴 무음을 고르는 동적 계획법으로 뽑는다. 말줄임 안 쉼처럼 문장 안 긴 무음 하나가
 * 뒤 조각을 모두 한 칸씩 밀던 「가장 긴 무음 n-1 개」 방식을 대신한다. 반환 cutOnSilence 꼴 + cost.
 */
export function cutAligned(samples, rate, texts, minSilence = 0.3) {
  const n = texts.length
  const duration = samples.length / rate
  if (n <= 1) return { ok: true, ranges: [{ start: 0, end: duration }], gaps: [], extra: 0, cost: 0, silence: minSilence }
  const gaps = findSilences(samples, rate, minSilence)
  const m = gaps.length
  if (m < n - 1) return { ok: false, ranges: [], gaps, extra: 0, why: `무음 ${m} < 경계 ${n - 1}` }
  const w = texts.map(textWeight), W = w.reduce((a, b) => a + b, 0)
  const silent = gaps.reduce((a, g) => a + (g.end - g.start), 0)
  const speech = Math.max(0.001, duration - silent)
  const avgGap = silent / m
  const want = []
  let acc = 0
  for (let k = 0; k < n - 1; k++) { acc += w[k]; want.push((acc / W) * speech + (k + 0.5) * avgGap) }
  const mid = gaps.map((g) => (g.start + g.end) / 2), len = gaps.map((g) => g.end - g.start)
  const maxLen = Math.max(...len)
  const unit = Math.max(0.5, speech / n)
  const step = (k, j) => { const d = (mid[j] - want[k]) / unit; return d * d - 0.8 * (len[j] / maxLen) }
  let prev = Array.from({ length: m }, (_, j) => step(0, j))
  const back = [new Array(m).fill(-1)]
  for (let k = 1; k < n - 1; k++) {
    const cur = new Array(m).fill(Infinity), bk = new Array(m).fill(-1)
    let best = Infinity, bi = -1
    for (let j = 0; j < m; j++) {
      if (j > 0 && prev[j - 1] < best) { best = prev[j - 1]; bi = j - 1 }
      if (bi >= 0) { cur[j] = best + step(k, j); bk[j] = bi }
    }
    prev = cur; back.push(bk)
  }
  let j = -1, cost = Infinity
  prev.forEach((c, i) => { if (c < cost) { cost = c; j = i } })
  if (j < 0 || !Number.isFinite(cost)) return { ok: false, ranges: [], gaps, extra: 0, why: '경계 맞춤 실패' }
  const pick = []
  for (let k = n - 2; k >= 0; k--) { pick.unshift(j); j = back[k][j] }
  const edges = [0, ...pick.map((i) => mid[i]), duration]
  return { ok: true, ranges: edges.slice(1).map((end, i) => ({ start: edges[i], end })), gaps, extra: m - (n - 1), cost, silence: minSilence }
}

/**
 * 문장 글로 자르기: 무음 수가 꼭 n-1 인 값이 있으면 그것, 아니면 문장 길이 맞춤(cutAligned, 무음 0.3·설정값 중 비용 최소).
 * 「가장 긴 무음」으로 자르지 않는다 — 그게 한 칸 밀림을 요청 끝까지 번지게 했다(2026-12-16 453 실패).
 */
export function cutForTexts(samples, rate, texts, silences) {
  const n = texts.length
  const list = [...new Set(silences.filter((x) => Number.isFinite(x) && x > 0))]
  for (const sec of list) { const t = cutOnSilence(samples, rate, n, sec); if (t.ok && t.extra === 0) return { ...t, silence: sec, how: 'exact' } }
  const tries = [0.3, ...list].map((sec) => cutAligned(samples, rate, texts, sec)).filter((t) => t.ok)
  if (tries.length) return { ...tries.sort((a, b) => a.cost - b.cost)[0], how: 'aligned' }
  return { ok: false, ranges: [], gaps: [], extra: 0, why: `무음 모자람(문장 ${n})` }
}

function rangesFromTimesImpl(times, n, duration) {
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

/**
 * 받아 적기로 맞춰 자르기(20차 · 배치 실패 진단): 무음 수가 문장 수와 안 맞아 어림(aligned)으로 자르면 경계가 한 칸씩 밀려
 * 이웃 문장이 붙었다(배치 aligned 92요청 · 붙음 436). 짧은 무음(minSilence)마다 잘게 자른 토막 경계만 준다 — 토막을 받아 적은 뒤
 * alignChunks 로 문장마다 이어진 토막을 고른다. 반환 { edges:[초](0 · 토막 경계 · 끝), chunks:[{start,end}] }.
 */
export function chunkEdges(samples, rate, minSilence = 0.3) {
  const duration = samples.length / rate
  const gaps = findSilences(samples, rate, minSilence)
  const edges = [0, ...gaps.map((g) => (g.start + g.end) / 2), duration]
  return { edges, chunks: edges.slice(1).map((end, i) => ({ start: edges[i], end })) }
}

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
/** 0~999 숫자 → 영어 낱말(받아 적기가 「12」로 적어도 「twelve」와 같게). 그 밖은 그대로. */
function numberWords(n) {
  if (n < 20) return [ONES[n]]
  if (n < 100) return [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])]
  if (n < 1000) return [ONES[Math.floor(n / 100)], 'hundred', ...(n % 100 ? numberWords(n % 100) : [])]
  return [String(n)]
}
const words = (t) => String(t ?? '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
  .flatMap((w) => (/^\d+$/.test(w) ? numberWords(Number(w)) : [w]))
/** 낱말 수준 닮음 0~1 = 1 − 낱말 편집 거리 ÷ 긴 쪽 낱말 수. */
export function wordSim(a, b) {
  const x = words(a), y = words(b)
  if (!x.length && !y.length) return 1
  if (!x.length || !y.length) return 0
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j)
  for (let i = 1; i <= x.length; i++) {
    const cur = [i]
    for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1))
    prev = cur
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length)
}

/**
 * 토막 받아 적기(heard[k]) 를 문장(texts) 차례로 나눠 묶는다(순수 · DP). 문장마다 이어진 토막 1개 이상 · 합 닮음 최대.
 * 문장 닮음 평균이 minSim 이상이면 ok — 문장마다 통과는 원래 검증(받아 적기·하나씩 다시 듣기)이 정한다. 경계만 이 방법으로 찾는다.
 * (소리에 대본 밖 말이 끼면(실측 Cube Cat) 그 문장은 검증에서 떨어진다 — 자르기로는 못 고친다.)
 * 반환 { ok, groups:[[from,to)], sims:[], heard:[문장마다 이은 받아 적기] }.
 */
export function alignChunks(heard, texts, { minSim = 0.5, maxSpan = 10 } = {}) {
  const m = heard.length, n = texts.length
  if (n < 1 || m < n) return { ok: false, groups: [], sims: [], heard: [], why: `토막 ${m} < 문장 ${n}` }
  const NEG = -Infinity
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(NEG))
  const back = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(-1))
  const simOf = new Map()
  const sim = (i, k, j) => { const key = `${i}:${k}:${j}`; if (!simOf.has(key)) simOf.set(key, wordSim(texts[i], heard.slice(k, j).filter(Boolean).join(' '))); return simOf.get(key) }
  dp[0][0] = 0
  for (let i = 1; i <= n; i++) {
    for (let j = i; j <= m - (n - i); j++) {
      for (let k = Math.max(i - 1, j - maxSpan); k < j; k++) {
        if (dp[i - 1][k] === NEG) continue
        const v = dp[i - 1][k] + sim(i - 1, k, j)
        if (v > dp[i][j]) { dp[i][j] = v; back[i][j] = k }
      }
    }
  }
  if (dp[n][m] === NEG) return { ok: false, groups: [], sims: [], heard: [], why: '나눔 없음' }
  const groups = []
  for (let i = n, j = m; i > 0; i--) { const k = back[i][j]; groups.unshift([k, j]); j = k }
  const sims = groups.map(([k, j], i) => sim(i, k, j))
  const joined = groups.map(([k, j]) => heard.slice(k, j).filter(Boolean).join(' '))
  const mean = sims.reduce((a, b) => a + b, 0) / sims.length
  return { ok: mean >= minSim, groups, sims, heard: joined, ...(mean < minSim ? { why: `평균 닮음 ${mean.toFixed(2)} < ${minSim}` } : {}) }
}

/** 묶음 → 구간(초). edges = chunkEdges().edges. */
export function rangesFromGroups(edges, groups) {
  return groups.map(([k, j]) => ({ start: edges[k], end: edges[j] }))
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
