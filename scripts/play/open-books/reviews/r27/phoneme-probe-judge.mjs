// scripts/play/open-books/reviews/r27/phoneme-probe-judge.mjs
// 낱소리 가능성 시험 판정(27차-2 · 다시 쓸 수 있음). 정기 run 이 만든 phoneme_probe 결과를 찾아
//   ① 통째 파일을 무음으로 다시 잘라 토막(되풀이 `p p p` 는 3토막)으로 나누고
//   ② 26차와 같은 기계 지표(길이 · 유성 틀 · 앞 100ms 유성 · 띠 에너지)를 재고
//   ③ gemini-3.5-flash 로 토막마다 받아 적는다(목표를 알린 판정 1번 · 목표를 알리지 않은 판정 3번 — 셋 중 둘)
//   ④ 소리 · 표기 · 통과 k/n · 판정 표를 쓴다(26차 결과를 합쳐 섬 3 의 20소리 + 섬 2 덧 소리).
// 판정은 ai_review 다 — 사람 귀 · 학습 효과 검증을 대신하지 않는다. TTS 호출 없음 · 대기열 · 장부 · DB 쓰기 없음.
// 받아 적기 모델: 요청 gemini-3.5-flash 만. 응답 modelVersion 을 기록하고 3.8 · 3.7 · flash-latest 면 판정을 버리고 멈춘다.
// 사용:
//   node phoneme-probe-judge.mjs [--root D:/workspace/Vocaflow-main-serving] [--spec <segments.json>] [--out <result.md>]
//        [--recut-dir <다시 자른 토막 폴더 · 기본 main-serving scripts/kids/voice/checks/queue>] [--no-listen(기계 지표만)] [--partial(안 끝난 요청이 있어도 표를 쓴다)] [--dry(찾은 요청만 보인다)]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const arg = (n, d = null) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) }
const ROOT = path.resolve(arg('root', 'D:/workspace/Vocaflow-main-serving'))
const SPEC = path.resolve(arg('spec', path.join(HERE, 'phoneme-probe2-segments.json')))
const OUT_MD = path.resolve(arg('out', path.join(HERE, 'phoneme-probe2-result.md')))
const OUT_JSON = OUT_MD.replace(/\.md$/, '.json')
const LISTEN = !args.includes('--no-listen')
const MODEL = 'gemini-3.5-flash'
const FORBIDDEN_MODEL = /3\.8|3\.7|latest/i
const API = 'https://generativelanguage.googleapis.com/v1beta'
const RECUT_DIR = path.resolve(arg('recut-dir', path.join(ROOT, 'scripts/kids/voice/checks/queue')))

const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href)

// ---------- 소리 정보 ----------

/** 섬 3 의 20소리(phoneme-plan-isl3.md §2 차례) · 섬 2 덧 6. */
export const ISLAND3 = ['s', 'f', 'm', 'n', 'l', 'r', 'ʃ', 'θ', 'ŋ', 'p', 'b', 't', 'd', 'k', 'tʃ', 'w', 'æ', 'ɪ', 'ɑ', 'ɛ']
export const ISLAND2_EXTRA = ['h', 'g', 'v', 'dʒ', 'ks', 'ʌ']
const CLASS_OF = { s: 'fricative_voiceless', ʃ: 'fricative_voiceless', f: 'fricative_voiceless', θ: 'fricative_voiceless', h: 'fricative_voiceless', v: 'sonorant', m: 'sonorant', n: 'sonorant', l: 'sonorant', r: 'sonorant', ŋ: 'sonorant', w: 'glide', p: 'stop_voiceless', t: 'stop_voiceless', k: 'stop_voiceless', tʃ: 'affricate_voiceless', b: 'stop_voiced', d: 'stop_voiced', g: 'stop_voiced', dʒ: 'affricate_voiced', æ: 'vowel', ɪ: 'vowel', ɑ: 'vowel', ɛ: 'vowel', ʌ: 'vowel' }
const AS_IN = { s: 'sun', f: 'fish', m: 'map', n: 'net', l: 'leg', r: 'red', ʃ: 'ship', θ: 'think', ŋ: 'sing (end sound)', p: 'pig', b: 'bed', t: 'top', d: 'dog', k: 'cat', tʃ: 'chip', w: 'wet', æ: 'cat', ɪ: 'sit', ɑ: 'stop', ɛ: 'bed', g: 'gum', dʒ: 'job' }

/** 기계 관문(26차 지표 + 27차 무리별). */
export const GATES = {
  fricative_voiceless: { min: 0.5, voicedRatioMax: 0.1, leadMax: 2 },
  sonorant: { min: 0.5, voicedRatioMin: 0.5 },
  glide: { min: 0.2, voicedRatioMin: 0.5 },
  stop_voiceless: { max: 0.25, runMaxMs: 30 },
  affricate_voiceless: { max: 0.35, runMaxMs: 30 },
  stop_voiced: { max: 0.3, runMaxMs: 60 },
  affricate_voiced: { max: 0.35, runMaxMs: 60 },
  vowel: { min: 0.25, max: 0.7, voicedRatioMin: 0.4 },
}

/** 되풀이 표기(`t t t`)면 토막 수 = 되풀이 수, 아니면 1. */
export const tokensOf = (seg) => seg.tokens ?? (/^(\S+)(\s+\1)+$/.test(seg.text.trim()) ? seg.text.trim().split(/\s+/).length : 1)

/** IPA 비교용 정리 — 괄호 · 길이 · 기식 · 무성 표시를 지우고 흔한 다른 적기를 하나로. */
export function normIpa(x) {
  let s = String(x ?? '').toLowerCase().normalize('NFD')
  s = s.replace(/[\[\]\/'"ˈˌːˑʰ̥̊̃̚.\s()]/g, '').replace(/[\u0300-\u036f]/g, '')
  s = s.replace(/ʧ/g, 'tʃ').replace(/ʤ/g, 'dʒ').replace(/ɡ/g, 'g').replace(/[ɹɻ]/g, 'r').replace(/ɫ/g, 'l')
  if (s === 'sh') s = 'ʃ'; if (s === 'th') s = 'θ'; if (s === 'ch') s = 'tʃ'; if (s === 'ng') s = 'ŋ'; if (s === 'j') s = 'dʒ'
  return s
}
const VARIANTS = { ɑ: ['ɑ', 'ɒ', 'ɔ', 'a'], ɛ: ['ɛ', 'e'], ɪ: ['ɪ', 'ɨ'], w: ['w', 'u'], ŋ: ['ŋ'], θ: ['θ'] }
export const ipaMatches = (heard, target) => { const h = normIpa(heard); return (VARIANTS[target] ?? [normIpa(target)]).includes(h) }

// ---------- 소리 계산(순수) ----------

function fft(re, im) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k)
      const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi, vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr
      re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi
    }
  }
}

/** 띠 에너지 비: 4kHz 위 · 2~4kHz (300Hz 위 전체 대비). */
export function bands(samples, rate, N = 1024) {
  const acc = new Float64Array(N / 2)
  let frames = 0
  for (let s = 0; s + N <= samples.length; s += N / 2) {
    const re = new Float64Array(N), im = new Float64Array(N)
    for (let i = 0; i < N; i++) re[i] = samples[s + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)))
    fft(re, im)
    for (let k = 0; k < N / 2; k++) acc[k] += re[k] * re[k] + im[k] * im[k]
    frames++
  }
  if (!frames) return { hf: NaN, mid: NaN }
  let tot = 0, hf = 0, mid = 0
  for (let k = 0; k < N / 2; k++) { const f = k * rate / N; if (f < 300) continue; tot += acc[k]; if (f >= 4000) hf += acc[k]; else if (f >= 2000) mid += acc[k] }
  return { hf: tot ? hf / tot : NaN, mid: tot ? mid / tot : NaN }
}

/** 말하는 구간들(무음 minSec 으로 나눔 · 30ms 미만 딸깍은 버림). 26차와 같은 문턱(95분위 −30dB). */
export function speechRegions(samples, rate, minSec, frameDb, hop = 0.01) {
  const db = frameDb(samples, rate, 0.02, hop)
  const sorted = [...db].sort((a, b) => a - b)
  const top = sorted[Math.round(0.95 * (sorted.length - 1))]
  const loud = db.map((d) => d >= top - 30)
  const out = []
  let start = -1, quiet = 0
  for (let i = 0; i <= loud.length; i++) {
    const on = i < loud.length && loud[i]
    if (on) { if (start < 0) start = i; quiet = 0; continue }
    if (start < 0) continue
    quiet++
    if (quiet * hop >= minSec || i === loud.length) { const end = i - quiet + 1; if ((end - start) * hop >= 0.03) out.push({ start: start * hop, end: end * hop + 0.02 }); start = -1; quiet = 0 }
  }
  return out
}

/** 기대 토막 수에 꼭 맞는 무음 길이를 찾는다. */
export function recut(samples, rate, expected, frameDb) {
  for (const sec of [0.2, 0.15, 0.25, 0.3, 0.12, 0.35, 0.1]) {
    const r = speechRegions(samples, rate, sec, frameDb)
    if (r.length === expected) return { ok: true, silence: sec, regions: r }
  }
  return { ok: false, regions: speechRegions(samples, rate, 0.2, frameDb) }
}

const longestRun = (flags) => { let best = 0, cur = 0; for (const f of flags) { cur = f ? cur + 1 : 0; best = Math.max(best, cur) } return best }

/** 토막 하나의 지표. tools = { frameDb, pitchTrack }. */
export function measure(samples, rate, { frameDb, pitchTrack }) {
  const hop = 0.01
  const db = frameDb(samples, rate, 0.02, hop)
  const sorted = [...db].sort((a, b) => a - b)
  const top = sorted[Math.round(0.95 * (sorted.length - 1))] ?? -120
  const loud = db.map((d) => d >= top - 30)
  const a = loud.indexOf(true), b = loud.lastIndexOf(true)
  const spanStart = a < 0 ? 0 : a * hop, spanEnd = b < 0 ? 0 : b * hop + 0.02
  const track = pitchTrack(samples, rate, 0.04, hop)
  const voicedAt = new Set(track.map((p) => Math.round(p.t / hop)))
  const inSpan = []
  for (let i = Math.max(0, a); i <= b; i++) inSpan.push(voicedAt.has(i))
  const lead = [...voicedAt].filter((i) => i >= a && i * hop < spanStart + 0.1).length
  const band = bands(samples.subarray(Math.round(spanStart * rate), Math.round(spanEnd * rate)), rate)
  return {
    seconds: Math.round((spanEnd - spanStart) * 100) / 100,
    voiced_frames: inSpan.filter(Boolean).length,
    voiced_run_ms: longestRun(inSpan) * 10,
    voiced_ratio: inSpan.length ? Math.round(inSpan.filter(Boolean).length / inSpan.length * 100) / 100 : 0,
    lead_voiced_frames: lead,
    hf_ratio: Math.round(band.hf * 100) / 100,
    mid_ratio: Math.round(band.mid * 100) / 100,
    track,
  }
}

/** 관문 판정. 반환 { ok, why[] }. */
export function gate(cls, m) {
  const g = GATES[cls]; const why = []
  if (!g) return { ok: false, why: [`무리 모름 ${cls}`] }
  if (g.min != null && m.seconds < g.min) why.push(`짧음 ${m.seconds}s < ${g.min}`)
  if (g.max != null && m.seconds > g.max) why.push(`김 ${m.seconds}s > ${g.max}`)
  if (g.voicedRatioMax != null && m.voiced_ratio >= g.voicedRatioMax) why.push(`유성 비율 ${m.voiced_ratio} ≥ ${g.voicedRatioMax}`)
  if (g.voicedRatioMin != null && m.voiced_ratio < g.voicedRatioMin) why.push(`유성 비율 ${m.voiced_ratio} < ${g.voicedRatioMin}`)
  if (g.leadMax != null && m.lead_voiced_frames > g.leadMax) why.push(`앞 유성 ${m.lead_voiced_frames}틀`)
  if (g.runMaxMs != null && m.voiced_run_ms > g.runMaxMs) why.push(`유성 ${m.voiced_run_ms}ms > ${g.runMaxMs}`)
  return { ok: why.length === 0, why }
}

/** 낱말 첫소리 잘라내기(대안 B): 처음으로 50ms 넘게 이어지는 유성 연속(첫 모음)의 시작 + 40ms 까지. 반환 { ok, samples, end }. */
export function exciseOnset(samples, rate, { pitchTrack }, keepMs = 40) {
  const hop = 0.01
  const track = pitchTrack(samples, rate, 0.04, hop)
  const idx = track.map((p) => Math.round(p.t / hop))
  let best = null, curStart = null, prev = null, len = 0
  for (const i of idx) {
    if (prev != null && i === prev + 1) len++; else { curStart = i; len = 1 }
    if (!best && len >= 5) best = { start: curStart, len }
    prev = i
  }
  if (!best || best.len < 5) return { ok: false, why: '모음 유성 연속을 못 찾음' }
  const end = Math.min(samples.length, Math.round((best.start * hop + keepMs / 1000) * rate))
  const out = Float32Array.from(samples.subarray(0, end))
  const fade = Math.min(out.length, Math.round(0.008 * rate))
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade
  return { ok: true, samples: out, end: Math.round(end / rate * 1000) / 1000 }
}

/** 소리 판정: 통과 토막 k / 토막 n. */
export function soundVerdict(tokens) {
  const n = tokens.length, k = tokens.filter((t) => t.verdict === 'pass').length, hold = tokens.filter((t) => t.verdict === 'hold').length
  if (!n) return { k: 0, n: 0, verdict: '미측정' }
  if (k >= 1 && k * 2 >= n) return { k, n, verdict: '통과' }
  if (k >= 1 || hold >= 1) return { k, n, verdict: '보류' }
  return { k, n, verdict: '실패' }
}

/** 블라인드 표 셋 → 요약(말소리 하나 + 목표 IPA 인 표 수). 아주 짧은 토막은 한 번 답이 크게 흔들려(26차 t 가 「double-u」 · 「ef」) 셋 중 둘을 본다. */
export function blindSummary(votes, target) {
  const ok = (v) => !v.error && v.category === 'speech_sound' && ipaMatches(v.ipa_heard, target)
  const cats = votes.map((v) => v.category ?? v.error)
  const top = [...new Set(cats)].sort((a, b) => cats.filter((c) => c === b).length - cats.filter((c) => c === a).length)[0]
  return { votes, pass_votes: votes.filter(ok).length, category: top, ipa_heard: votes.map((v) => normIpa(v.ipa_heard) || '?').join('/') }
}

/** 토막 판정: 관문 + 목표를 알린 판정 + 블라인드 셋 중 둘. */
export function tokenVerdict(gateRes, targeted, blind, target) {
  const tOk = targeted && !targeted.error && targeted.matches_intended === true && targeted.is_letter_name !== true && targeted.vowel_added_after !== true && targeted.vowel_added_before !== true
  const bOk = !!blind && blind.pass_votes * 2 > blind.votes.length
  const unknown = !targeted || targeted.error || !blind || blind.votes.some((v) => v.error)
  if (gateRes.ok && tOk && bOk) return 'pass'
  if (gateRes.ok && (tOk || bOk) && (unknown || tOk !== bOk)) return 'hold'
  return 'fail'
}

function wavBytes(samples, rate) {
  const n = samples.length, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2)
  return buf
}

// ---------- 받아 적기 ----------

const served = new Set()
async function ask(wav, prompt, key) {
  const body = { contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: wav.toString('base64') } }, { text: prompt }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`${API}/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) })
    if (!res.ok) {
      if ((res.status === 429 || res.status >= 500) && attempt < 4) { await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt)); continue }
      return { error: `HTTP ${res.status}` }
    }
    const json = await res.json()
    const version = json.modelVersion ?? '(없음)'
    served.add(version)
    if (FORBIDDEN_MODEL.test(version)) throw new Error(`응답 모델 ${version} — 3.8 · 3.7 · flash-latest 판정은 쓰지 않는다. 멈춤`)
    const text = (json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim()
    try { return { ...JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')), model: version } } catch { if (attempt < 2) continue; return { error: 'parse', raw: text.slice(0, 300), model: version } }
  }
  return { error: 'retries' }
}

const targetedPrompt = (target, word) => `This very short clip is meant to be ONE isolated English speech sound used in phonics teaching: IPA [${target}] as in "${word}". It must be the sound only, not the letter name and not a syllable. Listen carefully and answer as JSON only: {"ipa_heard": string (IPA of exactly what you hear), "is_letter_name": boolean (true if it is the alphabet letter name such as "bee", "dee", "ess", "double-u"), "vowel_added_after": boolean (a vowel such as "uh"/"ee" after the consonant), "vowel_added_before": boolean (a vowel before it, as in "ess"/"em"), "matches_intended": boolean (true only if it is the intended isolated sound [${target}]), "note": string}`
const BLIND_PROMPT = 'Listen to this very short English clip. Classify it as exactly one of: "letter_name" (the name of an alphabet letter, e.g. "bee", "ess", "double-u"), "speech_sound" (one isolated speech sound / phoneme, no letter name, no added vowel), "word_or_syllable" (a word, or a consonant plus vowel like "duh", "kuh"), "silence_or_noise". Then write in IPA exactly what you hear. Answer as JSON only: {"category": string, "ipa_heard": string, "letter_name_if_any": string, "note": string}'

// ---------- 실행 ----------

async function main() {
  const { readWav, frameDb, pitchTrack } = await imp('scripts/kids/voice/tts-checks.mjs')
  const tools = { frameDb, pitchTrack }
  const spec = JSON.parse(fs.readFileSync(SPEC, 'utf8'))
  const queue = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/kids/voice/queue/queue.json'), 'utf8'))
  const probes = queue.items.filter((i) => i.kind === 'phoneme_probe')
  let key = ''
  if (LISTEN && !args.includes('--dry')) { key = (await imp('scripts/kids/voice/gemini-tts.mjs')).loadKey(); if (!key) { console.error('Gemini 키 없음 — --no-listen 으로 기계 지표만 낼 수 있다'); process.exit(3) } }

  const requests = []
  for (const r of spec.requests) {
    const ids = r.segments.map((s) => s.id)
    const item = probes.filter((i) => ids.every((id) => i.segments.some((s) => s.id === id))).sort((a, b) => String(b.added ?? '').localeCompare(String(a.added ?? '')))[0]
    requests.push({ spec: r, item })
    console.log(`${r.variant}: ${item ? `${item.id} ${item.state}${item.probe ? ` cut=${item.probe.cut} whole=${item.probe.whole}` : ''}` : '대기열에 없음'}`)
  }
  if (args.includes('--dry')) return
  const notDone = requests.filter((x) => x.item?.state !== 'done' || !x.item.probe?.whole)
  if (notDone.length && !args.includes('--partial')) { console.error(`안 끝난 시험 요청 ${notDone.length} — run 뒤에 다시 돌리거나 --partial`); process.exit(4) }

  const rows = [], detail = []
  for (const { spec: r, item } of requests) {
    if (!item || item.state !== 'done' || !item.probe?.whole) { for (const s of r.segments) rows.push({ sound: s.target, notation: `${r.notation_label ?? r.variant} \`${s.text}\``, k: 0, n: 0, verdict: '미실행', note: item ? `요청 ${item.id} ${item.state}` : '대기열에 없음' }); continue }
    const { samples, rate } = readWav(fs.readFileSync(path.join(ROOT, item.probe.whole)))
    const expected = r.segments.reduce((a, s) => a + tokensOf(s), 0)
    let cut = recut(samples, rate, expected, frameDb)
    let perSeg = null
    if (!cut.ok && item.probe.cut !== 'failed' && item.probe.files?.length === r.segments.length) {
      // 통째 파일이 안 맞으면 run 이 자른 조각 파일 안에서 다시 나눈다.
      perSeg = r.segments.map((s, i) => { const w = readWav(fs.readFileSync(path.join(ROOT, item.probe.files[i]))); return { w, cut: recut(w.samples, w.rate, tokensOf(s), frameDb) } })
    }
    const how = cut.ok ? `통째 무음 ${cut.silence}s · 토막 ${expected}` : perSeg ? `조각 파일 안에서(run cut=${item.probe.cut})` : `자르기 실패 — 기대 ${expected} · 찾음 ${cut.regions.length}`
    console.log(`${r.variant} ${item.id}: ${how}`)
    let at = 0
    for (const [si, s] of r.segments.entries()) {
      const n = tokensOf(s), cls = s.class ?? CLASS_OF[s.target]
      let pieces = null
      if (cut.ok) { pieces = cut.regions.slice(at, at + n).map((g) => ({ src: samples, g, rate })); at += n }
      else if (perSeg?.[si]?.cut.ok) pieces = perSeg[si].cut.regions.map((g) => ({ src: perSeg[si].w.samples, g, rate: perSeg[si].w.rate }))
      if (!pieces) { rows.push({ sound: s.target, notation: `${r.notation_label ?? r.variant} \`${s.text}\``, k: 0, n, verdict: '보류', note: '자르기 실패(토막 수 안 맞음)' }); continue }
      const tokens = []
      for (const [ti, p] of pieces.entries()) {
        const pad = 0.03
        let tok = p.src.subarray(Math.max(0, Math.round((p.g.start - pad) * p.rate)), Math.min(p.src.length, Math.round((p.g.end + pad) * p.rate)))
        let excise = null
        if (r.excise === 'onset') { excise = exciseOnset(tok, p.rate, tools); if (excise.ok) tok = excise.samples }
        const file = path.join(RECUT_DIR, `phoneme2-recut-${r.variant.toLowerCase()}-${s.id.split('/').pop()}${n > 1 ? `-${ti + 1}` : ''}.wav`)
        const wav = wavBytes(tok, p.rate)
        const sil = new Float32Array(Math.round(0.35 * p.rate)), padded = new Float32Array(sil.length * 2 + tok.length)
        padded.set(tok, sil.length) // 받아 적기에는 앞뒤 0.35초 무음을 붙여 보낸다(0.1초대 토막을 모델이 못 잡는다)
        const listenWav = wavBytes(padded, p.rate)
        fs.mkdirSync(RECUT_DIR, { recursive: true }); fs.writeFileSync(file, wav)
        const m = measure(tok, p.rate, tools)
        const { track, ...metrics } = m
        const g = r.excise === 'onset' && !excise?.ok ? { ok: false, why: [excise?.why ?? '잘라내기 실패'] } : gate(cls, m)
        let targeted = null, blind = null
        if (LISTEN) {
          targeted = await ask(listenWav, targetedPrompt(s.target, AS_IN[s.target] ?? s.word ?? s.target), key)
          await new Promise((res) => setTimeout(res, 800))
          const votes = []
          for (let v = 0; v < 3; v++) { votes.push(await ask(listenWav, BLIND_PROMPT, key)); await new Promise((res) => setTimeout(res, 800)) }
          blind = blindSummary(votes, s.target)
        }
        const verdict = LISTEN ? tokenVerdict(g, targeted, blind, s.target) : (g.ok ? 'hold' : 'fail')
        tokens.push({ file: path.relative(ROOT, file).split(path.sep).join('/'), at: [Math.round(p.g.start * 100) / 100, Math.round(p.g.end * 100) / 100], ...metrics, gate: g, targeted, blind, verdict, ...(excise ? { excise_end: excise.end ?? null } : {}) })
        console.log(`  ${s.target} ${s.text}${n > 1 ? ` #${ti + 1}` : ''}: ${metrics.seconds}s 유성 ${metrics.voiced_run_ms}ms(${metrics.voiced_ratio}) 관문 ${g.ok ? 'ok' : g.why.join('·')} · 목표 ${targeted?.ipa_heard ?? targeted?.error ?? '-'} · 블라인드 ${blind ? `${blind.category} ${blind.ipa_heard} (${blind.pass_votes}/3)` : '-'} → ${verdict}`)
      }
      const v = soundVerdict(tokens)
      const note = tokens.map((t) => `${t.seconds}s/${t.voiced_run_ms}ms ${t.blind?.ipa_heard ?? ''}${t.blind?.category && t.blind.category !== 'speech_sound' ? `(${t.blind.category})` : ''}`).join(' · ')
      rows.push({ sound: s.target, notation: `${r.notation_label ?? r.variant} \`${s.text}\``, ...v, note })
      detail.push({ variant: r.variant, request: item.id, segment: s.id, text: s.text, target: s.target, class: cls, tokens })
    }
  }

  // 26차 결과(phoneme-test-result.md · r26/phoneme-test-*-judge.json) — 다시 재지 않는다.
  const r26 = [
    { sound: 's', notation: '26차 R2 `sssss`', k: 1, n: 1, verdict: '통과', note: '1.41s · 유성 0 · 블라인드 s · 27차 다시 판정 3/3' },
    { sound: 's', notation: '26차 R1 `/s/`', k: 1, n: 1, verdict: '통과', note: '0.86s · 유성 0' },
    { sound: 'ʃ', notation: '26차 R2 `shhhhh`', k: 1, n: 1, verdict: '통과', note: '1.30s · 유성 0 · 블라인드 ʃː · 27차 다시 판정 3/3' },
    { sound: 'ʃ', notation: '26차 R1 `/sh/`', k: 1, n: 1, verdict: '통과', note: '0.76s · 유성 0' },
    { sound: 't', notation: '26차 R2 `t t t`', k: 2, n: 3, verdict: '통과', note: '0.12~0.14s · 유성 0·0·0 · 블라인드 tʰ · k · t(가운데 하나를 쓴다) · 27차 스크립트 다시 판정(블라인드 셋 중 둘): 1/3 보류 — 블라인드가 「ti」(글자 이름)로 둘 갈림' },
    { sound: 't', notation: '26차 R1 `/t/`', k: 0, n: 1, verdict: '보류', note: '모음 0 이지만 첫 판정 「tee」' },
    { sound: 'æ', notation: '26차 R2 `aaa`', k: 1, n: 1, verdict: '통과', note: '0.47s · 유성 390ms · æ · 27차 스크립트 다시 판정: 0/3 표 → 보류(블라인드 a · ɑ · eɪ)' },
    { sound: 'æ', notation: '26차 R1 `/a/`', k: 0, n: 1, verdict: '실패', note: 'ɑː 로 들림' },
    { sound: 'd', notation: '26차 R2 `d d d`', k: 0, n: 3, verdict: '실패', note: '유성 100~110ms · dʊ · də · diː' },
    { sound: 'd', notation: '26차 R1 `/d/`', k: 0, n: 1, verdict: '실패', note: '유성 90ms · də' },
  ]
  const all = [...r26, ...rows]
  const rank = { 통과: 4, 보류: 3, 실패: 2, 미실행: 1, 미측정: 0 }
  const best = (snd) => all.filter((x) => x.sound === snd).sort((a, b) => rank[b.verdict] - rank[a.verdict] || (b.n ? b.k / b.n : 0) - (a.n ? a.k / a.n : 0))[0]
  const esc = (x) => String(x).replace(/\|/g, '\\|')
  const line = (x) => `| /${x.sound}/ | ${esc(x.notation)} | ${x.n ? `${x.k}/${x.n}` : '—'} | ${x.verdict} | ${esc(x.note ?? '')} |`
  const order = [...ISLAND3, ...ISLAND2_EXTRA]
  const summary = order.map((snd) => { const b = best(snd); return `| /${snd}/ | ${ISLAND3.includes(snd) ? '섬 3' : '섬 2 덧'} | ${b ? esc(b.notation) : '—'} | ${b?.n ? `${b.k}/${b.n}` : '—'} | ${b?.verdict ?? '미측정'} |` })
  const count = (v) => ISLAND3.filter((snd) => (best(snd)?.verdict ?? '미측정') === v).length
  const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ')
  const md = [
    '# 27차-2 낱소리 가능성 시험 2 — 결과',
    '',
    `> ${now} KST · 판정 스크립트 \`r27/phoneme-probe-judge.mjs\` · 조각 \`r27/phoneme-probe2-segments.json\` · 자세한 값 \`${path.basename(OUT_JSON)}\``,
    `> 판정은 ai_review 다. 받아 적기 요청 모델 \`${MODEL}\` · 응답 modelVersion **${LISTEN ? ([...served].join(', ') || '(호출 없음)') : '받아 적기 안 함(--no-listen)'}**(3.8 · 3.7 · flash-latest 면 멈추게 되어 있다). 사람이 듣지 않았고 학습 효과는 검증하지 않았다(EDUCATION_EFFECT_UNVERIFIED). 생산은 정본대로 막혀 있다.`,
    '',
    '## 판정 규칙',
    '',
    '- 토막 통과 = 기계 관문 + 목표를 알린 판정(맞음 · 글자 이름 아님 · 앞뒤 모음 없음) + 목표를 알리지 않은 판정 3번 중 2번 이상(말소리 하나 · IPA 가 목표). 받아 적기에는 토막 앞뒤에 무음 0.35초를 붙인다.',
    '- 소리 통과 = 통과 토막이 하나 이상이고 절반 이상. 하나라도 통과했거나 판정이 갈렸으면 보류.',
    '- 관문: ' + Object.entries(GATES).map(([c, g]) => `${c} ${JSON.stringify(g)}`).join(' · '),
    '',
    `## 섬 3 소리별 요약(가장 좋은 표기) — 통과 ${count('통과')} · 보류 ${count('보류')} · 실패 ${count('실패')} · 미실행 ${count('미실행')} · 미측정 ${count('미측정')} / 20`,
    '',
    '| 소리 | 섬 | 표기 | 통과 k/n | 판정 |',
    '| --- | --- | --- | --- | --- |',
    ...summary,
    '',
    '## 표기별 전부',
    '',
    '| 소리 | 표기 | 통과 k/n | 판정 | 토막(길이/가장 긴 유성 · 블라인드 IPA) |',
    '| --- | --- | --- | --- | --- |',
    ...order.flatMap((snd) => all.filter((x) => x.sound === snd).map(line)),
    '',
    '## 남은 것',
    '',
    '- 26차 행은 26차 판정을 그대로 옮겼다. 27차 스크립트로 26차 R2 를 다시 판정하면(2026-12-25) s · ʃ 통과, d 실패는 같고 t · æ 는 블라인드 표가 갈려 보류였다 — 26차 t · æ 「통과」는 이 기준에서는 약하다.',
    '- 섬 2 덧 소리 h · v · ks · ʌ 는 재지 않았다(미측정). g · dʒ 는 대안 A · B 로만 쟀다.',
    '- 생산 kind · `/kids/media/phonics/` 출력은 정본 개정(사용자 결정) 전까지 열지 않는다.',
    '',
  ].join('\n')
  fs.writeFileSync(OUT_MD, md)
  fs.writeFileSync(OUT_JSON, JSON.stringify({ made: now, model_requested: MODEL, served: [...served], listen: LISTEN, rows: all, detail }, null, 1))
  console.log(`썼다 ${OUT_MD} · ${OUT_JSON} · 응답 모델 ${[...served].join(', ') || '-'}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(String(e.message ?? e).replace(/key=[^&\s]+/g, 'key=***')); process.exit(1) })
