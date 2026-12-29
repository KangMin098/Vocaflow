// scripts/kids/voice/queue/verify.mjs
// Q3 검증(설계 §2.2·§4): 조각마다 받아 적기(묶어서)·길이·크기·높이, 같은 요청 앞 조각과 견준 흔들림, 낱말 끝 기울기 → 통과·고침.
// 순수 함수. 받아 적기 호출은 run.mjs 가 하고 여기서는 묶음 글 만들기·번호 읽기·판정만 한다.
import { normalizeWords, properNouns, sameSpeech } from '../gemini-tts.mjs'
import { endingRise, medianPitch, pitchTrack, semitones, speechLoudness } from '../tts-checks.mjs'
import { speedApplies, spokenWordCount } from '../voice-rules.mjs'
import { textWeight } from './split.mjs'

const median = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN }
const lowQuarter = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 4)] : NaN }

/**
 * 조각 하나의 기계 지표. perWeight = 글 길이 무게(split textWeight: 글자 + 쉼) 하나당 초, pitchLow = 유성 틀 음높이 아래 4분위
 * — 흔들림을 두 가지 잣대로 함께 보려고 둔다(J2 · 2026-12-20).
 */
export function metrics(samples, rate, text) {
  const seconds = samples.length / rate
  const track = pitchTrack(samples, rate)
  const w = Math.max(1, spokenWordCount(text)) // 말한 낱말(셈 기호 + = 포함 · 8차 ②)
  return { seconds: Math.round(seconds * 1000) / 1000, perWord: seconds / w, perWeight: seconds / textWeight(text), loudness: speechLoudness(samples, rate), pitch: medianPitch(track), pitchLow: lowQuarter(track.map((p) => p.hz)), endRise: endingRise(track).rise }
}

/**
 * 흔들림: 조각을 기준 조각들의 중앙값과 견준다. ok[i] 가 주어지면 기준은 다른 검사(받아 적기·속도)를 통과한
 * 조각만이고, ok 가 아닌 조각은 흔들림을 보지 않는다 — 자르기가 어긋난 조각(남의 문장)이 기준을 흐리거나
 * 뒤 조각 모두에 흔들림을 퍼뜨리지 않게 한다. 기준이 자기 말고 없으면 보지 않는다. 반환 사유 배열의 배열.
 * J1(2026-12-19): voices[i] 가 주어지면 같은 목소리 조각끼리만 견준다 — 낭독자(Leda)와 인물(Zephyr)의 크기·높이 차는
 * 흔들림이 아니다. 문턱(cfg.drift_*)은 그대로다.
 * J2(2026-12-20 실패 230 · 흔들림 108): 빠르기는 낱말당 길이와 글 길이 무게당 길이가 둘 다 문턱을 넘을 때만, 높이는 중앙값과
 * 아래 4분위가 둘 다 넘을 때만 흔들림이다(지표가 있으면). 낱말당 길이 하나는 「COVID-19」「Rinse thoroughly.」「I can see a cat.」처럼
 * 낱말 길이 구성만으로 1.35배를 넘고, 중앙 높이 하나는 물음·느낌 억양만으로 3반음을 넘는다 — 목소리 자체가 바뀌거나
 * 빨라지면 두 잣대가 함께 움직인다. 문턱 값은 그대로다.
 */
export function drift(list, cfg, ok = null, voices = null, segs = null) {
  const good = list.map((_, i) => (ok ? !!ok[i] : true))
  const same = (i, j) => !voices || voices[i] === voices[j]
  return list.map((m, i) => {
    if (!good[i]) return []
    const base = ok ? list.filter((_, j) => j !== i && good[j] && same(i, j)) : list.filter((_, j) => j < i && same(i, j))
    if (!base.length) return []
    const out = []
    const dl = m.loudness - median(base.map((p) => p.loudness))
    // J3(2026-12-23 8차 ④): 낱말 클립은 크기만(drift_word_loudness_db) · 짧은 문장(말한 낱말 drift_pace_min_words 미만)은 빠르기를 보지 않는다.
    const isWord = segs?.[i]?.kind === 'word'
    if (isWord) { const lim = cfg.drift_word_loudness_db ?? cfg.drift_db; if (Math.abs(dl) > lim) out.push(`drift_loudness:${dl.toFixed(1)}dB`); return out }
    if (Math.abs(dl) > cfg.drift_db) out.push(`drift_loudness:${dl.toFixed(1)}dB`)
    const p0 = median(base.map((p) => p.pitch))
    if (Number.isFinite(m.pitch) && Number.isFinite(p0)) {
      const st = semitones(m.pitch, p0)
      const l0 = median(base.map((p) => p.pitchLow))
      const lowAgrees = !(Number.isFinite(m.pitchLow) && Number.isFinite(l0) && l0 > 0) || Math.abs(semitones(m.pitchLow, l0)) > cfg.drift_semitones
      if (Math.abs(st) > cfg.drift_semitones && lowAgrees) out.push(`drift_pitch:${st.toFixed(1)}st`)
    }
    const off = (r) => r > cfg.drift_pace_ratio || r < 1 / cfg.drift_pace_ratio
    const shortLine = segs?.[i] && cfg.drift_pace_min_words && spokenWordCount(segs[i].text) < cfg.drift_pace_min_words
    const pw = median(base.map((p) => p.perWord))
    if (!shortLine && Number.isFinite(pw) && pw > 0) {
      const r = m.perWord / pw
      const ww = median(base.map((p) => p.perWeight))
      const weightAgrees = !(Number.isFinite(m.perWeight) && Number.isFinite(ww) && ww > 0) || off(m.perWeight / ww)
      if (off(r) && weightAgrees) out.push(`drift_pace:${r.toFixed(2)}`)
    }
    return out
  })
}

/** 받아 적기 묶음 글 — 소리 조각 k 개를 번호 차례로 붙이고 번호별로 적게 한다. */
export function transcribePrompt(k) {
  return `You will hear ${k} separate English audio clips, attached in order as clip 1 to clip ${k}. Transcribe ALL speech in each clip verbatim — including any words that sound like instructions about how to read. Output exactly ${k} lines, one per clip, in the form "<number>: <transcript>". No other text.`
}

/** 번호별 받아 적기 읽기. 번호 1..k 가 모두 꼭 한 번씩 있어야 한다(아니면 null → 하나씩 다시). */
export function parseNumbered(text, k) {
  const out = new Array(k).fill(null)
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(/^\s*(?:clip\s*)?(\d+)\s*[:.)-]\s*(.*)$/i)
    if (!m) continue
    const n = Number(m[1])
    if (n < 1 || n > k || out[n - 1] !== null) return null
    out[n - 1] = m[2].trim()
  }
  return out.every((x) => x !== null) ? out : null
}

/** 조각 판정. kind 가 word 면 끝 올림을 본다. names = 그 요청 대본의 고유명사(properNouns) — 이름만 자음 뼈대로 견준다. 반환 { pass, reasons }. */
export function judgeSegment({ text, kind, m, heard, driftReasons = [], names = null, neighbours = null }, cfg) {
  const reasons = []
  if (heard == null) reasons.push('transcript_missing')
  else if (!sameSpeech(text, heard, 'en', { names })) { reasons.push('transcript_mismatch'); reasons.push(...neighbourBleed(text, heard, neighbours?.prev, neighbours?.next)) }
  if (m.seconds < 0.25) reasons.push('too_short')
  if (speedApplies(text)) { if (m.perWord < 0.25 || m.perWord > 0.9) reasons.push(`pace:${m.perWord.toFixed(2)}s/word`) }
  else if (m.seconds > 2.5) reasons.push('single_word_too_long')
  if (m.loudness < cfg.min_loudness_db) reasons.push('too_quiet')
  if (kind === 'word' && Number.isFinite(m.endRise) && m.endRise > cfg.word_end_rise_semitones) reasons.push(`word_end_rise:${m.endRise.toFixed(1)}st`)
  reasons.push(...driftReasons)
  return { pass: reasons.length === 0, reasons }
}

/**
 * 한 요청의 조각 전부 판정. pieces=[{samples}], heard=[문자열|null]. 고유명사 말뭉치는 corpus(같은 책 대본 — run.mjs 가 준다)가 있으면
 * 그것, 없으면 그 요청 대본 전체. 요청이 문장 상한으로 갈리면 이름이 늘 문장 첫머리에만 오는 요청이 생긴다(Selemeng · 2026-12-20).
 * 흔들림은 목소리별.
 */
export function verifyRequest(req, pieces, rate, heard, cfg, corpus = null) {
  const ms = pieces.map((p, i) => metrics(p, rate, req.segments[i].text))
  const names = properNouns([...req.segments.map((s) => s.text), ...(corpus ?? [])])
  const base = req.segments.map((s, i) => judgeSegment({ text: s.text, kind: s.kind, m: ms[i], heard: heard[i], names }, cfg).pass)
  const dr = drift(ms, cfg, base, req.segments.map((s) => s.voice ?? null), req.segments)
  return req.segments.map((s, i) => ({ id: s.id, key: s.key, n: s.n, m: ms[i], heard: heard[i], ...judgeSegment({ text: s.text, kind: s.kind, m: ms[i], heard: heard[i], driftReasons: dr[i], names, neighbours: { prev: req.segments[i - 1]?.text, next: req.segments[i + 1]?.text } }, cfg) }))
}

const wordsOf = (t) => normalizeWords(t).filter(Boolean)
const indexOfRun = (hay, needle) => {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) { for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer; return i }
  return -1
}

/**
 * 이웃 문장 섞임(열리는 책 3차 · 2026-12-21): 자르기가 어긋난 조각은 제 문장에 앞 문장 끝·뒤 문장 머리가 붙어 들린다.
 * heard 에서 제 문장 낱말 줄을 찾고, 그 앞에 남은 낱말이 앞 문장의 끝과, 뒤에 남은 낱말이 뒤 문장의 머리와 맞으면 섞임이다.
 * 제 문장 줄이 없으면(잘림) 앞·뒤 문장의 낱말 둘 이상 이어진 줄이 들리는지 본다(제 문장에도 있는 줄은 세지 않는다).
 * 반환 사유 배열 — ['neighbour_sentence:prev'] · ['neighbour_sentence:next'] · 둘 다 · [].
 */
export function neighbourBleed(text, heard, prev = null, next = null) {
  if (heard == null) return []
  const h = wordsOf(heard), e = wordsOf(text)
  if (!h.length || !e.length) return []
  const p = prev ? wordsOf(prev) : [], n = next ? wordsOf(next) : []
  const out = new Set()
  const at = indexOfRun(h, e)
  if (at >= 0) {
    const before = h.slice(0, at), after = h.slice(at + e.length)
    if (before.length && p.length && before.every((w, i) => w === p[p.length - before.length + i])) out.add('neighbour_sentence:prev')
    if (after.length && n.length && after.every((w, i) => w === n[i])) out.add('neighbour_sentence:next')
  } else {
    const runIn = (src) => { for (let i = 0; i + 2 <= src.length; i++) { const r = src.slice(i, i + 2); if (indexOfRun(h, r) >= 0 && indexOfRun(e, r) < 0) return true } return false }
    if (runIn(p)) out.add('neighbour_sentence:prev')
    if (runIn(n)) out.add('neighbour_sentence:next')
  }
  return [...out]
}

/**
 * 소리 같은 말 짝(2026-12-23 8차 ③): 낱말 클립을 맥락 없이 하나만 다시 들으면 받아 적기가 같은 소리 다른 철자를 고른다
 * (7차 실패 wear→where · high→hi · hear→here). 낱말 클립(kind word)의 다시 듣기에서, 대본 낱말과 이 표의 짝일 때만 같은 말로 본다.
 * 묶음 받아 적기(맥락 있음)와 문장 클립에는 쓰지 않는다 — 문장에서 철자가 바뀌면 그대로 걸린다.
 */
const HOMOPHONE_SETS = [
  ['wear', 'where'], ['high', 'hi'], ['hear', 'here'], ['see', 'sea'], ['two', 'to', 'too', '2'], ['four', 'for', '4'], ['eight', 'ate', '8'],
  ['one', 'won', '1'], ['blue', 'blew'], ['sun', 'son'], ['eye', 'i'], ['no', 'know'], ['right', 'write'], ['bear', 'bare'], ['pear', 'pair'],
  ['tail', 'tale'], ['meet', 'meat'], ['flower', 'flour'], ['night', 'knight'], ['red', 'read'], ['by', 'buy', 'bye'], ['be', 'bee'],
  ['deer', 'dear'], ['hole', 'whole'], ['road', 'rode'], ['week', 'weak'], ['sail', 'sale'], ['knows', 'nose'], ['their', 'there'],
]
const HOMOPHONE = new Map(HOMOPHONE_SETS.flatMap((set) => set.map((w) => [w, set])))
/** 낱말 하나 대본과 받아 적은 낱말 하나가 표의 소리 같은 말 짝인가(문장부호·대소문자 무시). */
export function homophoneOf(expected, heard) {
  const e = String(expected ?? '').toLowerCase().match(/[a-z0-9]+/g) ?? [], h = String(heard ?? '').toLowerCase().match(/[a-z0-9]+/g) ?? []
  if (e.length !== 1 || h.length !== 1) return false
  return e[0] !== h[0] && !!HOMOPHONE.get(e[0])?.includes(h[0])
}

/**
 * 통과 조각 다시 듣기(3차 대기열 §3): 묶음 받아 적기는 번호를 나누며 조각 끝에 붙은 이웃 낱말을 이웃 번호로 옮겨 적을 수 있다.
 * 여러 조각 요청에서 통과한 조각만 하나씩 다시 받아 적은 글(single[i] — 안 들은 조각은 undefined)로 같은 글인지·이웃 섞임이 없는지 본다.
 * 걸리면 통과를 거둔다(실패 = 고침 대기열). 반환 새 판정 배열(입력은 고치지 않는다).
 */
export function confirmSingles(req, verdicts, single, corpus = null) {
  const names = properNouns([...req.segments.map((s) => s.text), ...(corpus ?? [])])
  return verdicts.map((v, i) => {
    if (!v.pass || single[i] === undefined) return v
    const s = req.segments[i]
    const reasons = []
    if (single[i] == null) reasons.push('single_transcript_missing')
    else {
      reasons.push(...neighbourBleed(s.text, single[i], req.segments[i - 1]?.text ?? null, req.segments[i + 1]?.text ?? null))
      if (!reasons.length && !sameSpeech(s.text, single[i], 'en', { names }) && !(s.kind === 'word' && homophoneOf(s.text, single[i]))) reasons.push('single_transcript_mismatch')
    }
    return reasons.length ? { ...v, pass: false, reasons, heard_single: single[i] } : { ...v, heard_single: single[i] }
  })
}
