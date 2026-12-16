// scripts/kids/voice/align/align.mjs
// 낱말 시각 맞춤(PLAY_TTS_DESIGN §5.2) — 순수 함수만. 네트워크·파일 없음.
// 두 독립 방법을 견준다: ① 받아 적기 모델의 낱말 시각(gemini.mjs) ② 로컬 에너지 맞춤(energyAlign).
// 줄 판정(gateLine)은 낱말 수 일치·오름차순·길이 안·두 방법 시작 시각 일치를 모두 요구한다. 못 넘은 줄은 문장 불빛만.
import { frameDb } from '../tts-checks.mjs'

/** 글 → 낱말(문장부호 떼고 소문자 비교용 norm 포함). 하이픈·아포스트로피 낱말은 하나로 센다. */
export function tokenize(text) {
  return String(text ?? '')
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .map((raw) => ({ raw, norm: raw.toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z0-9'-]/g, '').replace(/^['-]+|['-]+$/g, '') }))
    .filter((w) => w.norm)
}

/** 대략 음절 수(모음 덩어리). 숫자는 자리 수 × 2. 최소 1. */
export function syllables(norm) {
  if (/^\d+$/.test(norm)) return Math.max(1, norm.length * 2)
  const w = norm.replace(/'s$/, '').replace(/e$/, '')
  return Math.max(1, (w.match(/[aeiouy]+/g) ?? []).length)
}

/** 말 구간: 95분위에서 drop dB 안인 틀의 첫·끝(초). */
export function speechSpan(db, hop = 0.01, drop = 30) {
  const top = [...db].sort((a, b) => a - b)[Math.floor(0.95 * (db.length - 1))]
  if (!(top > -60)) return null // 들리는 소리가 없다
  const on = db.map((d) => d > top - drop)
  const first = on.indexOf(true), last = on.lastIndexOf(true)
  return first < 0 ? null : { start: first * hop, end: (last + 1) * hop, on }
}

/**
 * ② 로컬 에너지 맞춤: 말 구간 안에서 음절 수 비례로 경계를 놓고, 경계마다 ±snap 초 안의 가장 조용한 틀로 옮긴다.
 * 무음 틈(≥ minGap)이 있으면 그 틈을 먼저 경계로 쓴다(틈 수가 낱말 경계 후보보다 적을 때만).
 * 반환 [{word, start, end}] 초(소수 셋째 자리).
 */
export function energyAlign(samples, rate, text, { hop = 0.01, snap = 0.08, minGap = 0.12 } = {}) {
  const words = tokenize(text)
  if (!words.length) return []
  const db = frameDb(samples, rate, 0.02, hop)
  const span = speechSpan(db, hop)
  if (!span) return []
  const weights = words.map((w) => syllables(w.norm) + 0.5)
  const total = weights.reduce((a, b) => a + b, 0)
  // 안쪽 무음 틈
  const gaps = []
  let run = -1
  const i0 = Math.round(span.start / hop), i1 = Math.round(span.end / hop)
  for (let i = i0; i < i1; i++) {
    if (!span.on[i] && run < 0) run = i
    if (span.on[i] && run >= 0) { if ((i - run) * hop >= minGap) gaps.push({ s: run * hop, e: i * hop }); run = -1 }
  }
  // 비례 경계(낱말 사이 n-1 개)
  let acc = 0
  const bounds = []
  for (let k = 0; k < words.length - 1; k++) { acc += weights[k]; bounds.push(span.start + (acc / total) * (span.end - span.start)) }
  // 틈을 가장 가까운 비례 경계에 하나씩 붙인다
  const taken = new Set()
  const pinned = new Map()
  for (const g of gaps) {
    const mid = (g.s + g.e) / 2
    let best = -1
    for (let k = 0; k < bounds.length; k++) if (!taken.has(k) && (best < 0 || Math.abs(bounds[k] - mid) < Math.abs(bounds[best] - mid))) best = k
    if (best >= 0) { taken.add(best); pinned.set(best, g) }
  }
  const quietest = (t) => {
    const a = Math.max(0, Math.round((t - snap) / hop)), b = Math.min(db.length - 1, Math.round((t + snap) / hop))
    let m = Math.round(t / hop)
    for (let i = a; i <= b; i++) if (db[i] < db[m] || m < a || m > b) m = i
    return m * hop + hop / 2
  }
  const cuts = bounds.map((t, k) => (pinned.has(k) ? pinned.get(k) : { s: quietest(t), e: quietest(t) }))
  // 오름차순 강제(앞 경계보다 뒤)
  for (let k = 1; k < cuts.length; k++) if (cuts[k].s <= cuts[k - 1].e) { const t = cuts[k - 1].e + hop; cuts[k] = { s: t, e: Math.max(t, cuts[k].e) } }
  const r3 = (x) => Math.round(x * 1000) / 1000
  return words.map((w, k) => ({ word: w.raw, start: r3(k === 0 ? span.start : cuts[k - 1].e), end: r3(k === words.length - 1 ? span.end : cuts[k].s) }))
}

/**
 * ① 받아 적기 응답(JSON 글) → [{word,start,end}]. 낱말을 글 낱말과 차례대로 맞춘다(문장부호·대소문자 무시).
 * 낱말이 다르거나 수가 다르면 { ok:false, reason }.
 */
export function parseModelWords(raw, text) {
  let arr
  try {
    const s = String(raw ?? '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim()
    arr = JSON.parse(s)
    if (!Array.isArray(arr)) arr = arr?.words
  } catch { return { ok: false, reason: 'not_json', words: [] } }
  if (!Array.isArray(arr)) return { ok: false, reason: 'not_array', words: [] }
  const toSec = (v) => (typeof v === 'number' ? v : typeof v === 'string' && /^\d+:\d+(\.\d+)?$/.test(v) ? Number(v.split(':')[0]) * 60 + Number(v.split(':')[1]) : Number(v))
  const got = arr.map((x) => ({ word: String(x.word ?? x.w ?? ''), start: toSec(x.start ?? x.s), end: toSec(x.end ?? x.e) })).filter((x) => tokenize(x.word).length)
  const want = tokenize(text)
  if (got.length !== want.length) return { ok: false, reason: `count:${got.length}/${want.length}`, words: got }
  for (let k = 0; k < want.length; k++) {
    if (tokenize(got[k].word)[0]?.norm !== want[k].norm) return { ok: false, reason: `word:${k}:${got[k].word}`, words: got }
    if (!Number.isFinite(got[k].start) || !Number.isFinite(got[k].end)) return { ok: false, reason: `time:${k}`, words: got }
  }
  return { ok: true, reason: null, words: got.map((g, k) => ({ word: want[k].raw, start: g.start, end: g.end })) }
}

/** 시각 열 자체 검사: 수·오름차순·길이 안. 이유 목록(빈 배열이면 통과). */
export function checkTimings(words, text, duration) {
  const why = []
  const want = tokenize(text)
  if (words.length !== want.length) why.push('count')
  for (let k = 0; k < words.length; k++) {
    const w = words[k]
    if (!(w.start >= 0) || !(w.end > w.start)) why.push(`order:${k}`)
    if (k && w.start < words[k - 1].start) why.push(`ascending:${k}`)
    if (duration && w.end > duration + 0.05) why.push(`beyond:${k}`)
  }
  return why
}

/** 두 시각 열의 시작 시각 차이(초): 중간값·최대·tol 넘는 비율. 수가 다르면 null. */
export function compareStarts(a, b, tol = 0.2) {
  if (!a?.length || a.length !== b?.length) return null
  const d = a.map((w, k) => Math.abs(w.start - b[k].start)).sort((x, y) => x - y)
  const median = d.length % 2 ? d[(d.length - 1) / 2] : (d[d.length / 2 - 1] + d[d.length / 2]) / 2
  return { n: d.length, median: Math.round(median * 1000) / 1000, max: Math.round(d[d.length - 1] * 1000) / 1000, over: d.filter((x) => x > tol).length / d.length }
}

/** 설계 출발값: 시작 차이 중간값 ≤ 0.08초 · 0.2초 넘는 것 ≤ 5%. */
export const GATE = { median: 0.08, tol: 0.2, overRate: 0.05 }

/**
 * 줄 판정. 받아 적기 시각(primary)을 쓰되, 로컬 에너지 맞춤(check)과 GATE 안에서 맞아야 통과.
 * 반환 { pass, words(통과면 primary), reasons, agreement }.
 */
export function gateLine({ text, duration, primary, check, gate = GATE }) {
  const reasons = []
  if (!primary?.length) reasons.push('primary_missing')
  else reasons.push(...checkTimings(primary, text, duration).map((r) => `primary_${r}`))
  if (!check?.length) reasons.push('check_missing')
  const agreement = primary?.length && check?.length ? compareStarts(primary, check, gate.tol) : null
  if (primary?.length && check?.length && !agreement) reasons.push('count_mismatch')
  if (agreement && agreement.median > gate.median) reasons.push('median_over')
  if (agreement && agreement.over > gate.overRate) reasons.push('outliers_over')
  if (tokenize(text).length < 2) reasons.push('single_word')
  return { pass: reasons.length === 0, words: reasons.length ? null : primary, reasons, agreement }
}

/**
 * 장부·대기열 → 통과한 줄. 그 조각의 마지막 시도(대기열)가 장부를 만든 요청이고 판정이 통과여야 한다.
 * 대기열에 기록이 없으면 넣지 않는다(검증 안 된 줄).
 */
export function passingClips(ledger, queue) {
  const latest = new Map()
  for (const it of queue?.items ?? []) {
    if (it.state === 'blocked' || it.state === 'split' || it.state === 'queued') continue
    for (const s of it.segments ?? []) {
      const v = (it.verdicts ?? []).find((x) => x.id === s.id)
      latest.set(s.id, { request: it.id, pass: v ? v.pass === true : it.state === 'done', text: s.text, lang: s.lang })
    }
  }
  const out = []
  for (const [key, c] of Object.entries(ledger?.clips ?? {})) {
    const l = latest.get(c.id)
    if (!l || l.request !== c.request || !l.pass || (l.lang && l.lang !== 'en') || !l.text) continue
    out.push({ key, id: c.id, out: c.out, sha256: c.sha256, seconds: c.seconds, text: l.text, request: c.request })
  }
  return out.sort((a, b) => a.id.localeCompare(b.id))
}
