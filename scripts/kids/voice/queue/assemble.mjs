// scripts/kids/voice/queue/assemble.mjs
// Q1 담기(설계 §2.1·§2.3): 조각을 목소리·말투별로 묶어 요청 하나로 만든다. 순수 함수 — 호출 없음.
// - 해시 장부: 열쇠 = sha256(글 + 목소리 + 말투 + 모델). 장부에 있거나 같은 목록에 이미 있는 열쇠는 다시 만들지 않는다.
// - 길이 상한(cfg.request_max_seconds) · 요청당 목소리 둘(cfg.max_voices_per_request) · 조각 번호(요청 안 1부터, 책 속 차례는 order).
import crypto from 'node:crypto'

import { blockedReason } from './targets.mjs'

export function segmentKey({ text, voice, style, model }) {
  return crypto.createHash('sha256').update(JSON.stringify([String(text), String(voice), String(style ?? ''), String(model)])).digest('hex')
}

/** 장부에 있는 것·목록 안 중복을 뺀다. 중복은 첫 조각의 aliases 로 남긴다(같은 소리를 다시 쓴다). */
export function dedupe(segments, ledger = {}) {
  const fresh = [], reused = [], seen = new Map()
  for (const s of segments) {
    const key = s.key ?? segmentKey(s)
    if (ledger[key]) { reused.push({ ...s, key, from: ledger[key] }); continue }
    const first = seen.get(key)
    if (first) { (first.aliases ??= []).push(s.id); reused.push({ ...s, key, alias_of: first.id }); continue }
    const seg = { ...s, key }
    seen.set(key, seg); fresh.push(seg)
  }
  return { fresh, reused }
}

const words = (t) => String(t).split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length
const PER_WORD = { narration_clear: 0.6, narration_story: 0.45, number_count: 0.55, guide_line: 0.5, word: 0.7, check7_yesno: 0.45 }

/** 조각 예상 초 = 낱말 × 낱말당 + 앞뒤 0.6 + 쉼 표시 몫. */
export function estimateSeconds(seg, cfg) {
  return words(seg.text) * (PER_WORD[seg.kind] ?? 0.55) + 0.6 + cfg.silence_seconds + 0.4
}

/** 한 요청에 담을 조각 수 상한(종류별). 낱말이 아닌 문장 조각은 모두 sentences_per_request_max 이하(첫날 확인 — 문장이 많으면 긴 쉼이 줄어 자르기가 깨진다). */
export function capFor(kind, cfg, lane) {
  if (kind === 'word') return lane === 'fix' ? cfg.words_per_request_fix : cfg.words_per_request
  const sentences = cfg.sentences_per_request_max ?? Infinity
  if (kind === 'guide_line') return Math.min(cfg.guide_lines_per_request, sentences)
  if (kind === 'number_count') return Math.min(20, sentences)
  return sentences
}

/** 목소리를 둘씩 가른다 — 낭독자가 있으면 첫 무리에(낭독자+인물1, 인물2+인물3). */
export function voiceGroups(voices, narrator, max = 2) {
  const order = [...new Set(narrator && voices.includes(narrator) ? [narrator, ...voices] : voices)]
  const out = []
  for (let i = 0; i < order.length; i += max) out.push(order.slice(i, i + max))
  return out
}

/** 무리 열쇠: 고침·시험·생산 길을 섞지 않고, 낭독은 책·벌 단위, 나머지는 목소리+말투 단위. */
function bucketOf(s) {
  if (s.group === 'narration') return `${s.lane}|${s.priority}|narr|${s.book_id}|${s.set}`
  return `${s.lane}|${s.priority}|${s.group}|${s.kind}|${s.voice}|${s.style}`
}

const reqId = (bucket, segs) => crypto.createHash('sha256').update(bucket + '\n' + segs.map((s) => s.key).join('\n')).digest('hex').slice(0, 16)

/**
 * 요청 묶기. 반환 [{ id, lane, priority, group, kind, book_id?, set?, voices[], styles[], seconds, segments:[{n, ...seg}] }].
 * 막힌 조각(blockedReason)이 하나라도 있으면 예외 — 대기열에 들어가지 못한다.
 */
export function assemble(segments, cfg) {
  for (const s of segments) { const why = blockedReason(s); if (why) throw new Error(`막힘 ${why}: ${s.id}`) }
  const buckets = new Map()
  for (const s of segments) { const b = bucketOf(s); if (!buckets.has(b)) buckets.set(b, []); buckets.get(b).push(s) }
  const requests = []
  for (const [bucket, list] of buckets) {
    list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    const voices = [...new Set(list.map((s) => s.voice))]
    const groups = voiceGroups(voices, list[0].narrator, cfg.max_voices_per_request)
    for (const vg of groups) {
      const mine = list.filter((s) => vg.includes(s.voice))
      const cap = capFor(mine[0].kind, cfg, mine[0].lane)
      let cur = [], secs = 0
      const flush = () => {
        if (!cur.length) return
        const head = cur[0]
        requests.push({
          id: reqId(bucket, cur), lane: head.lane, priority: head.priority, group: head.group, kind: head.kind,
          ...(head.book_id ? { book_id: head.book_id, title: head.title, set: head.set } : {}),
          voices: [...new Set(cur.map((s) => s.voice))], styles: [...new Set(cur.map((s) => s.style))],
          seconds: Math.round(secs * 10) / 10, segments: cur.map((s, i) => ({ n: i + 1, ...s })),
        })
        cur = []; secs = 0
      }
      for (const s of mine) {
        const est = estimateSeconds(s, cfg)
        if (cur.length && (secs + est > cfg.request_max_seconds || cur.length >= cap)) flush()
        cur.push(s); secs += est
      }
      flush()
    }
  }
  return requests.sort((a, b) => a.priority - b.priority || a.lane.localeCompare(b.lane) || a.id.localeCompare(b.id))
}

/**
 * Interactions API 몸통 — 첫날 확인(checks/20261216-quota, quota-probe.mjs body·part)에서 맞은 모양.
 * 문장 하나 = 글 칸 하나(마지막 빼고 끝에 긴 쉼 표시) + speech_metadata 주석(말투, 목소리 둘이면 화자 이름).
 * 칸마다 말투를 달리해도 소리는 하나로 온다(c2). 목소리 둘은 speech_config 에 {speaker, voice} 둘(c3, 공식 예시 모양).
 */
export function requestBody(req, cfg) {
  const speakers = req.voices.map((voice, i) => ({ speaker: `S${i + 1}`, voice }))
  const speakerOf = (v) => speakers.find((s) => s.voice === v).speaker
  const last = req.segments.length - 1
  const content = req.segments.map((s, i) => {
    const ann = { type: 'speech_metadata', style: s.style }
    if (speakers.length > 1) ann.speaker = speakerOf(s.voice)
    return { type: 'text', text: i < last ? `${s.text} ${cfg.pause_mark}` : s.text, annotations: [ann] }
  })
  return {
    model: cfg.model,
    input: [{ type: 'user_input', content }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: speakers.length > 1 ? speakers : [{ voice: speakers[0].voice }] },
  }
}

/** 요청 수·초·금액 합(계획 표시용). */
export function totals(requests, cfg) {
  const seconds = requests.reduce((a, r) => a + r.seconds, 0)
  const tokens = Math.round(seconds * cfg.tokens_per_second)
  return { requests: requests.length, segments: requests.reduce((a, r) => a + r.segments.length, 0), seconds: Math.round(seconds), minutes: Math.round(seconds / 6) / 10, audioTokens: tokens, dollars: Math.round(tokens * cfg.dollars_per_million / 1e4) / 100 }
}
