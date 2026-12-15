// scripts/kids/voice/tts-checks.mjs
// PLAY_TTS_DESIGN §17 여덟 가지 확인 — 책 한 권(How Do You Sleep?)으로 영어 소리만 만들어 기계로 판정한다.
// - 모델은 gemini-3.8-flash-tts(Interactions API)만. 한국어·글자 낱소리·챈트/노래는 만들지 않는다.
// - 상한: 생성 시도 100회(재시도 포함) · 클립당 3회 · 실제 사용량 기준 $0.30 넘으면 멈춤.
// - DB 쓰기 없음. 키는 출력하지 않는다. 결과: scripts/kids/voice/checks/<날짜>/ 의 wav + results.json.
// 사용: node scripts/kids/voice/tts-checks.mjs [--dry] [--out scripts/kids/voice/checks/20261215]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadKey, interactionBody, listen, sameSpeech, toWav, normalize } from './gemini-tts.mjs'
import { questionStyle, riseApplies, speedApplies, narratorConsistent, CHECK_RULES } from './voice-rules.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
export const MODEL = 'gemini-3.8-flash-tts'
export const LIMITS = { attempts: 100, triesPerClip: 3, dollars: 0.30, tokensPerSecond: 25, dollarsPerMillion: 9 }

// ---------- 순수 지표 ----------

/** WAV(16bit mono, 머리 44바이트) → { samples: Float32Array(-1..1), rate } */
export function readWav(buf) {
  const rate = buf.readUInt32LE(24)
  const n = Math.floor((buf.length - 44) / 2)
  const samples = new Float32Array(n)
  for (let i = 0; i < n; i++) samples[i] = buf.readInt16LE(44 + i * 2) / 32768
  return { samples, rate }
}

/** 틀마다 RMS(dB). hop·win 초 단위. */
export function frameDb(samples, rate, win = 0.02, hop = 0.01) {
  const w = Math.round(win * rate), h = Math.round(hop * rate), out = []
  for (let s = 0; s + w <= samples.length; s += h) {
    let e = 0
    for (let i = s; i < s + w; i++) e += samples[i] * samples[i]
    out.push(10 * Math.log10(e / w + 1e-12))
  }
  return out
}

const quantile = (arr, q) => { if (!arr.length) return NaN; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))] }
export const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1)
export const std = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)) }

/** 말하는 틀만의 평균 크기(dB). 말하는 틀 = 그 클립 95분위에서 30dB 안. */
export function speechLoudness(samples, rate) {
  const db = frameDb(samples, rate)
  const top = quantile(db, 0.95)
  const voiced = db.filter(d => d > top - 30)
  // 에너지 평균(dB 평균이 아니라 파워 평균)
  return 10 * Math.log10(mean(voiced.map(d => 10 ** (d / 10))) + 1e-12)
}

/** 안쪽 무음 구간(앞뒤 끝 제외) — 길이 minSec 이상. [{start,end}] 초. */
export function findSilences(samples, rate, minSec = 0.15, hop = 0.01) {
  const db = frameDb(samples, rate, 0.02, hop)
  const top = quantile(db, 0.95)
  const silent = db.map(d => d < top - 30)
  const first = silent.indexOf(false), last = silent.lastIndexOf(false)
  const gaps = []
  let run = -1
  for (let i = first; i <= last; i++) {
    if (silent[i] && run < 0) run = i
    if (!silent[i] && run >= 0) { const len = (i - run) * hop; if (len >= minSec) gaps.push({ start: run * hop, end: i * hop }); run = -1 }
  }
  return gaps
}

/** 쉼 표시 적중: 표시마다 예상 시각(앞 낱말 수 비례)에서 길이의 ±tol 안에 무음이 있는가. */
export function pauseHits(markWordIdx, totalWords, gaps, duration, tol = 0.15) {
  return markWordIdx.map(k => {
    const t = (k / totalWords) * duration
    return gaps.some(g => Math.abs((g.start + g.end) / 2 - t) <= tol * duration)
  })
}

/** 자기상관 음높이(Hz) — 한 틀. 유성음 아니면 0. */
export function pitchOf(frame, rate, lo = 75, hi = 500) {
  let e0 = 0
  for (const x of frame) e0 += x * x
  if (e0 / frame.length < 1e-5) return 0
  const minLag = Math.floor(rate / hi), maxLag = Math.min(frame.length - 1, Math.ceil(rate / lo))
  const rs = []
  for (let lag = minLag; lag <= maxLag; lag++) {
    let c = 0, e1 = 0, e2 = 0
    for (let i = 0; i + lag < frame.length; i++) { c += frame[i] * frame[i + lag]; e1 += frame[i] * frame[i]; e2 += frame[i + lag] * frame[i + lag] }
    rs.push(c / Math.sqrt(e1 * e2 + 1e-12))
  }
  const best = Math.max(...rs)
  if (!(best > 0.6)) return 0
  // 배수 주기(옥타브 아래)로 잘못 잡지 않게, 최댓값의 90% 안인 첫 봉우리를 고른다.
  for (let i = 1; i < rs.length - 1; i++) if (rs[i] >= 0.9 * best && rs[i] >= rs[i - 1] && rs[i] >= rs[i + 1]) return rate / (minLag + i)
  return rate / (minLag + rs.indexOf(best))
}

/** 음높이 궤적 [{t, hz}] — 유성 틀만. */
export function pitchTrack(samples, rate, win = 0.04, hop = 0.01) {
  const w = Math.round(win * rate), h = Math.round(hop * rate), out = []
  for (let s = 0; s + w <= samples.length; s += h) {
    const hz = pitchOf(samples.subarray(s, s + w), rate)
    if (hz) out.push({ t: s / rate, hz })
  }
  return out
}

export const semitones = (a, b) => 12 * Math.log2(a / b)

/** 끝 상승: 마지막 유성 tail 초의 중앙 음높이 vs 그 앞 유성 틀 중앙. 반음 차이. */
export function endingRise(track, tail = 0.3) {
  if (track.length < 6) return { rise: NaN, end: NaN, before: NaN }
  const lastT = track[track.length - 1].t
  const endHz = quantile(track.filter(p => p.t > lastT - tail).map(p => p.hz), 0.5)
  const beforeHz = quantile(track.filter(p => p.t <= lastT - tail).map(p => p.hz), 0.5)
  return { rise: semitones(endHz, beforeHz), end: endHz, before: beforeHz }
}

/** 중앙 음높이(Hz) */
export const medianPitch = track => quantile(track.map(p => p.hz), 0.5)

export const words = text => text.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(w => /[a-z0-9]/i.test(w))
export const stripMarks = text => text.replace(/\s*<[^>]+>\s*/g, ' ').replace(/\s+/g, ' ').trim()

// ---------- 계획 ----------

const BOOK = {
  id: '5139e2e2-c6b4-4c13-9faf-c56d893f7acb',
  title: 'How Do You Sleep?',
  pages: ['How do you sleep, bird? I fly in my sleep.', 'How do you sleep, bat? I sleep upside down.', 'How do you sleep, bullfrog? I rest on my side.', 'How do you sleep, octopus? I change colour in my dreams.', 'How do you sleep, duck? We take turns to guard each other.', 'How do you sleep, baby owl? I sleep on my face.', 'How do you sleep, otter? We sleep holding hands.', 'How do you sleep, walrus? I sleep on the land and under the water.', 'How do you sleep, giraffe? We sleep on each other.', 'How do you sleep, meerkat? We sleep in a heap.', 'How do you sleep, Pula? Goodnight! Sleep tight'],
}
export const VOICES = {
  narrator: { voice: 'Sulafat', why: '따뜻한 여성 — 기존 원어 모델과 같은 목소리(앱의 목소리)' },
  characters: [
    { voice: 'Puck', why: '밝고 장난스러운 남성 — 동물 대답 1' },
    { voice: 'Leda', why: '젊고 밝은 여성 — 동물 대답 2(cheer 와 같은 계열)' },
    { voice: 'Zephyr', why: '밝은 여성 — 동물 대답 3' },
  ],
}
const BOOK_LINE = 'Calm bedtime picture book read to a 7-year-old: soft, cozy and gently curious, unhurried, every word clear.'
const CLEAR = 'Clear model reading for a child to repeat and write down. General American English, a little slower than normal, even and steady, no acting, every word fully pronounced.'
// 2026-12-16 결정: 질문 말투는 cast.json content_styles(wh 는 상승 요구 없음, 예/아니오만 상승). 아래는 12-15 생성 때의 옛 문구(기록용).
const QUESTION = 'Asking a real, curious question; let the voice rise at the end.'
const ANSWER = 'An animal answering happily in its own voice.'

export function splitSentences(page) { return page.match(/[^.?!]+[.?!]?/g).map(s => s.trim()).filter(Boolean) }

export function buildPlan() {
  const clips = []
  const add = c => clips.push(c)
  let n = 0
  BOOK.pages.forEach((page, p) => {
    splitSentences(page).forEach((text, s) => {
      const id = `p${String(p + 1).padStart(2, '0')}s${s + 1}`
      const question = text.endsWith('?')
      const answer = s === 1 && p < 10
      const ch = VOICES.characters[n % 3]
      if (answer) n++
      add({ id: `story-${id}`, check: 'base', set: 'story', page: p + 1, text, question, speaker: answer ? ch.voice : 'narrator', voice: answer ? ch.voice : VOICES.narrator.voice, style: `${BOOK_LINE} ${question ? questionStyle(text) : answer ? ANSWER : ''}`.trim() })
      add({ id: `clear-${id}`, check: 'base', set: 'clear', page: p + 1, text, question, speaker: 'narrator', voice: VOICES.narrator.voice, style: CLEAR })
    })
  })
  // 1: 말투 없음 대조 5
  ;['How do you sleep, bird?', 'How do you sleep, otter?', 'How do you sleep, meerkat?', 'Goodnight!', 'How do you sleep, Pula?'].forEach((text, i) => add({ id: `c1-plain-${i + 1}`, check: 1, text, voice: VOICES.narrator.voice, style: null }))
  // 2: 속삭임 2 · 큰 소리 2
  add({ id: 'c2-whisper-1', check: 2, kind: 'whisper', text: 'We sleep in a heap.', voice: VOICES.narrator.voice, style: `${BOOK_LINE} Whisper this softly, as if a baby is asleep nearby, but keep every word clear.` })
  add({ id: 'c2-whisper-2', check: 2, kind: 'whisper', text: 'Goodnight! Sleep tight.', voice: VOICES.narrator.voice, style: `${BOOK_LINE} Whisper this softly, as if a baby is asleep nearby, but keep every word clear.` })
  add({ id: 'c2-loud-1', check: 2, kind: 'loud', text: 'I fly in my sleep.', voice: VOICES.characters[0].voice, style: 'Loud, proud and excited, calling out across the sky, every word clear.' })
  add({ id: 'c2-loud-2', check: 2, kind: 'loud', text: 'I change colour in my dreams.', voice: VOICES.characters[1].voice, style: 'Loud, amazed and excited, almost shouting with joy, every word clear.' })
  // 3: 쉼 표시 6
  ;[
    'The little bat hangs upside down <short pause> in a dark and quiet cave <short pause> and sleeps all day long.',
    'The two otters float on the water <short pause> and hold hands <short pause> so they do not drift apart.',
    'The tall giraffes lie down together <short pause> and rest their long necks <short pause> on each other.',
    'One duck keeps watch <short pause> while the other duck sleeps <short pause> and then they take turns.',
    'The baby owl is so sleepy <short pause> that it puts its face down <short pause> and sleeps on its tummy.',
    'All the meerkats pile up in a heap <short pause> to stay warm <short pause> until the sun comes up.',
  ].forEach((text, i) => add({ id: `c3-pause-${i + 1}`, check: 3, text, voice: VOICES.narrator.voice, style: CLEAR }))
  // 5: 수 one~twenty
  const NUM = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
  NUM.forEach((w, i) => add({ id: `c5-num-${String(i + 1).padStart(2, '0')}`, check: 5, text: w[0].toUpperCase() + w.slice(1) + '.', voice: VOICES.narrator.voice, style: 'Counting objects with a child: say this one number once, clearly, at a steady medium pitch and even length, falling slightly at the end.' }))
  // 6: 같은 철자 다른 소리 5 × 2
  ;[
    ['read', 'I read a book every night.', "Say 'read' as REED (present tense)."],
    ['read', 'Last night I read a book.', "Say 'read' as RED (past tense)."],
    ['live', 'Owls live in trees.', "Say 'live' as LIV (to live somewhere)."],
    ['live', 'We saw a live owl.', "Say 'live' as LYVE (alive)."],
    ['wind', 'The wind is cold.', "Say 'wind' as WIND rhyming with 'pinned' (moving air)."],
    ['wind', 'Wind the toy clock.', "Say 'wind' as WYND rhyming with 'find' (to turn)."],
    ['tear', 'A tear fell from her eye.', "Say 'tear' as TEER rhyming with 'ear' (from crying)."],
    ['tear', 'Do not tear the page.', "Say 'tear' as TAIR rhyming with 'bear' (to rip)."],
    ['bow', 'The bird takes a bow.', "Say 'bow' as BOW rhyming with 'cow' (bending forward)."],
    ['bow', 'She has a red bow.', "Say 'bow' as BOH rhyming with 'go' (a ribbon)."],
  ].forEach(([word, text, hint], i) => add({ id: `c6-${word}-${(i % 2) + 1}`, check: 6, word, hint, text, voice: VOICES.narrator.voice, style: `${CLEAR} ${hint}` }))
  return clips
}

export function estimate(clips) {
  const seconds = clips.reduce((t, c) => t + 0.6 + words(c.text).length * 0.45, 0)
  const tokens = seconds * LIMITS.tokensPerSecond
  return { clips: clips.length, seconds: +seconds.toFixed(1), tokens: Math.round(tokens), dollars: +(tokens * LIMITS.dollarsPerMillion / 1e6).toFixed(4) }
}

// 합성하지 않는 것(§C): 한국어, 글자 낱소리, 챈트·노래
export function forbidden(c) {
  if (/[ㄱ-힝]/.test(c.text + (c.style ?? ''))) return 'korean'
  if (/^\/.+\/$/.test(c.text.trim()) || /\b(chant|song|sing)\b/i.test(c.style ?? '')) return 'phoneme/chant'
  return null
}

// ---------- 실행 ----------

const API = 'https://generativelanguage.googleapis.com/v1beta'
async function post(url, body, key, tries = 4) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: body ? JSON.stringify(body) : undefined })
    if (r.ok) return r.json()
    const detail = (await r.text()).slice(0, 300)
    if (attempt < tries && (r.status === 429 || r.status >= 500)) { await new Promise(res => setTimeout(res, 2000 * 2 ** attempt)); continue }
    throw new Error(`HTTP ${r.status}: ${detail}`)
  }
}

/** 응답의 오디오 출력 토큰 — usage 필드에서 찾고, 없으면 null. */
export function audioTokens(usage) {
  if (!usage || typeof usage !== 'object') return null
  for (const k of ['total_output_tokens', 'output_tokens', 'candidatesTokenCount', 'total_tokens']) if (typeof usage[k] === 'number') return usage[k]
  return null
}

function metricsOf(wav) {
  const { samples, rate } = readWav(wav)
  const track = pitchTrack(samples, rate)
  return { seconds: +(samples.length / rate).toFixed(3), loudnessDb: +speechLoudness(samples, rate).toFixed(2), pitchHz: +medianPitch(track).toFixed(1), rise: +endingRise(track).rise.toFixed(2), gaps: findSilences(samples, rate) }
}

async function main() {
  const argv = process.argv.slice(2)
  const outArg = argv.indexOf('--out')
  const OUT = path.resolve(ROOT, outArg >= 0 ? argv[outArg + 1] : 'scripts/kids/voice/checks/20261215')
  const clips = buildPlan()
  const bad = clips.filter(forbidden)
  if (bad.length) throw new Error(`합성 금지 항목: ${bad.map(c => c.id).join(', ')}`)
  const est = estimate(clips)
  console.log(`계획: 클립 ${est.clips} · 예상 소리 ${est.seconds}초 · ${est.tokens} 토큰 · $${est.dollars} (상한 시도 ${LIMITS.attempts} · $${LIMITS.dollars})`)
  for (const k of ['base', 1, 2, 3, 5, 6]) console.log(`  확인 ${k}: ${clips.filter(c => c.check === k).length}`)
  if (argv.includes('--dry')) return
  if (argv.includes('--judge')) { // 네트워크 없이 기존 results.json 만 다시 판정
    const file = path.join(OUT, 'results.json'), prev = JSON.parse(fs.readFileSync(file, 'utf8'))
    for (const r of prev.clips) if (r.match && fs.existsSync(path.join(OUT, `${r.id}.wav`))) delete r.error
    prev.generated ??= prev.clips.filter(r => fs.existsSync(path.join(OUT, `${r.id}.wav`))).length
    prev.checks = judge(prev.clips.map(r => ({ ...r, gaps: (r.gaps ?? []).map(([start, end]) => ({ start, end })) })))
    fs.writeFileSync(file, JSON.stringify(prev, null, 1) + '\n'); console.log(JSON.stringify(prev.checks, (k, v) => k === 'detail' ? undefined : v, 1)); return
  }
  if (clips.length > LIMITS.attempts || est.dollars > LIMITS.dollars) throw new Error('계획이 상한을 넘는다')
  const key = loadKey()
  if (!key) { console.error('Gemini 키 없음'); process.exit(3) }
  const listed = await post(`${API}/models?pageSize=200`, null, key)
  const names = (listed.models ?? []).map(m => m.name.replace(/^models\//, ''))
  if (!names.includes(MODEL)) throw new Error(`${MODEL} 없음`)
  const models = { ttsModel: MODEL, listen: names.filter(n => /^gemini-[\d.]+-flash$/.test(n)).sort().reverse()[0] }
  fs.mkdirSync(OUT, { recursive: true })
  // 이어 하기: 앞선 results.json 에서 일치·파일 있는 클립은 다시 만들지 않는다(재실행 안전).
  const prevFile = path.join(OUT, 'results.json')
  const prev = fs.existsSync(prevFile) ? JSON.parse(fs.readFileSync(prevFile, 'utf8')) : null
  const kept = new Map((prev?.clips ?? []).filter(r => r.match && fs.existsSync(path.join(OUT, `${r.id}.wav`))).map(r => { const { error, ...rest } = r; return [r.id, rest] }))
  let attempts = prev?.attempts ?? 0, generated = prev?.generated ?? kept.size, tokens = prev?.spend?.tokensFromUsage ?? 0, estTokens = prev?.spend?.tokensEstimatedFromSeconds ?? 0, stopped = null, rateLimited = 0
  const usageSamples = prev?.spend?.usageSample?.slice(0, 2) ?? []
  const results = [...kept.values()].map(r => ({ ...r, gaps: (r.gaps ?? []).map(([start, end]) => ({ start, end })) }))
  const queue = clips.filter(c => !kept.has(c.id))
  console.log(`이어 하기: 유지 ${kept.size} · 남은 ${queue.length} · 지금까지 생성 ${generated}`)
  // Tier 1 한도: 분당 10회·하루 100회 — 6.5초 간격으로 한 줄씩 부른다.
  let nextAt = 0
  const pace = async () => { const wait = nextAt - Date.now(); nextAt = Math.max(Date.now(), nextAt) + 6500; if (wait > 0) await new Promise(res => setTimeout(res, wait)) }
  async function worker() {
    while (queue.length) {
      const c = queue.shift()
      const r = { ...c, tries: 0, match: false }
      for (let t = 1; t <= LIMITS.triesPerClip; t++) {
        if (generated >= LIMITS.attempts) { stopped = 'generated-limit'; break }
        if (rateLimited) { stopped = 'daily-quota'; break }
        if ((tokens + estTokens) * LIMITS.dollarsPerMillion / 1e6 > LIMITS.dollars) { stopped = 'dollars'; break }
        attempts++; r.tries = t
        try {
          await pace()
          const role = { voice: c.voice, style: c.style ?? undefined }
          const body = interactionBody(c.text, role, MODEL)
          if (!c.style) delete body.input[0].content[0].annotations
          let res
          try { res = await post(`${API}/interactions`, body, key, 1) } catch (e) {
            // 한도(429)는 소리를 만들지 않았다 — 시도에서 빼고, 하루 한도면 멈춘다.
            if (/HTTP 429/.test(e.message)) { attempts--; t--; if (/per day/.test(e.message)) { rateLimited++; throw e } await new Promise(res2 => setTimeout(res2, 60000)); continue }
            throw e
          }
          generated++
          const tk = audioTokens(res.usage ?? res.usage_metadata ?? res.usageMetadata)
          if (usageSamples.length < 2) usageSamples.push(res.usage ?? res.usage_metadata ?? res.usageMetadata ?? null)
          const audio = (res.steps ?? []).flatMap(s => s.content ?? []).find(x => x.type === 'audio' && x.data)
          if (!audio) throw new Error('소리 없음')
          const buf = Buffer.from(audio.data, 'base64')
          const raw = buf.subarray(0, 4).toString() === 'RIFF' ? buf.subarray(44) : buf
          const rawSec = raw.length / 2 / 24000
          if (tk != null) tokens += tk; else estTokens += rawSec * LIMITS.tokensPerSecond
          const { wav } = toWav(raw, buf.subarray(0, 4).toString() === 'RIFF' ? buf.readUInt32LE(24) : 24000)
          const heard = await listen(wav, { lang: 'en' }, models, key)
          const expected = stripMarks(c.text)
          delete r.error
          r.heard = heard; r.match = sameSpeech(expected, heard, 'en')
          r.leak = /pause|whisper|pronounce|tense|rhym/i.test(heard) && !/pause/i.test(expected)
          Object.assign(r, metricsOf(wav))
          fs.writeFileSync(path.join(OUT, `${c.id}.wav`), wav)
          if (r.match) break
        } catch (e) { r.error = String(e.message ?? e).replace(/key=[^&\s]+/g, 'key=***') }
      }
      results.push(r)
      process.stdout.write(`${r.match ? '.' : 'x'}`)
    }
  }
  await Promise.all(Array.from({ length: 2 }, worker))
  console.log()
  for (const r of results) if (r.match) delete r.error
  results.sort((a, b) => clips.findIndex(c => c.id === a.id) - clips.findIndex(c => c.id === b.id))
  const spendTokens = tokens + estTokens
  const report = judge(results)
  const out = {
    made: '2026-12-15', model: MODEL, listenModel: models.listen, book: { id: BOOK.id, title: BOOK.title }, voices: VOICES, styles: { book: BOOK_LINE, clear: CLEAR, question: QUESTION, answer: ANSWER },
    limits: LIMITS, stopped, attempts, generated,
    spend: { tokensFromUsage: tokens, tokensEstimatedFromSeconds: Math.round(estTokens), dollars: +(spendTokens * LIMITS.dollarsPerMillion / 1e6).toFixed(4), usageSample: usageSamples },
    checks: report, clips: results.map(({ gaps, ...r }) => ({ ...r, gaps: gaps?.map(g => [+g.start.toFixed(2), +g.end.toFixed(2)]) })),
  }
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(out, null, 1) + '\n')
  console.log(JSON.stringify({ stopped, attempts, spend: out.spend, checks: Object.fromEntries(Object.entries(report).map(([k, v]) => [k, v.pass])) }, null, 1))
}

/** 여덟 가지 판정(순수). 기준값은 출발값이다. */
export function judge(results) {
  const by = f => results.filter(f)
  const ok = r => r.match && !r.error
  const narr = by(r => r.set === 'story' && r.speaker === 'narrator' && ok(r))
  const plain = by(r => r.check === 1 && ok(r))
  const loudStd = std(narr.map(r => r.loudnessDb)), pitchStdSt = std(narr.map(r => semitones(r.pitchHz, mean(narr.map(x => x.pitchHz)))))
  const plainPitchSt = std(plain.map(r => semitones(r.pitchHz, mean(plain.map(x => x.pitchHz)))))
  const c1 = { pass: narr.length >= 10 && narratorConsistent({ pitchStd: pitchStdSt, plainPitchStd: plainPitchSt, loudnessStd: loudStd }), narratorClips: narr.length, loudnessStdDb: +loudStd.toFixed(2), pitchStdSemitones: +pitchStdSt.toFixed(2), plainLoudnessStdDb: +std(plain.map(r => r.loudnessDb)).toFixed(2), plainPitchStdSemitones: +plainPitchSt.toFixed(2), rule: `이야기 낭독자 문장 크기 표준편차 ≤${CHECK_RULES.narrator_loudness_std_db}dB · 중앙 음높이 표준편차 ≤ 말투 없음 대조 + ${CHECK_RULES.narrator_pitch_margin_semitones}반음 (2026-12-16 결정)` }
  const c2s = by(r => r.check === 2)
  const c2 = { pass: c2s.every(ok) && !c2s.some(r => r.leak), matched: `${c2s.filter(ok).length}/${c2s.length}`, byKind: Object.fromEntries(['whisper', 'loud'].map(k => [k, c2s.filter(r => r.kind === k).map(r => ({ id: r.id, match: r.match, loudnessDb: r.loudnessDb }))])), rule: '속삭임 2·큰 소리 2 모두 받아 적기 일치' }
  const c3all = by(r => r.check === 3), c3s = c3all.filter(ok)
  let marks = 0, hits = 0
  const c3detail = c3s.map(r => {
    const toks = r.text.split(/\s+/); const idx = []; let w = 0
    for (const t of toks) { if (/^<.*>$/.test(t) || t === '<short' || t === 'pause>') { if (t !== 'pause>') idx.push(w); continue } w++ }
    const h = r.gaps ? pauseHits(idx, w, r.gaps, r.seconds) : idx.map(() => false)
    marks += idx.length; hits += h.filter(Boolean).length
    return { id: r.id, match: r.match, leak: r.leak, marks: idx.length, hits: h.filter(Boolean).length, gaps: r.gaps?.length ?? 0 }
  })
  const c3 = { pass: marks > 0 && hits / marks >= 0.9 && c3s.every(ok), hitRate: +(hits / (marks || 1)).toFixed(3), marks, hits, matched: `${c3s.length}/${c3all.length}`, detail: c3detail, rule: '표시 자리(낱말 비례 예상 시각 ±15%)의 90% 이상에서 0.15초 넘는 무음 + 표시를 읽지 않음' }
  const deltas = []
  for (let p = 1; p <= 10; p++) {
    const q = results.find(r => r.set === 'story' && r.page === p && r.question), a = results.find(r => r.set === 'story' && r.page === p && !r.question)
    if (q && a && ok(q) && ok(a)) deltas.push({ page: p, voice: a.voice, deltaDb: +(a.loudnessDb - q.loudnessDb).toFixed(2), pitchSt: +semitones(a.pitchHz, q.pitchHz).toFixed(2) })
  }
  const maxD = Math.max(...deltas.map(d => Math.abs(d.deltaDb)))
  const c4 = { pass: deltas.length >= 8 && maxD <= 3, pairs: deltas.length, maxAbsDeltaDb: +maxD.toFixed(2), meanAbsDeltaDb: +mean(deltas.map(d => Math.abs(d.deltaDb))).toFixed(2), detail: deltas, rule: '낭독자 질문 → 인물 대답 크기 차 |Δ| ≤3dB (어색함은 사람 듣기)' }
  const nums = by(r => r.check === 5 && ok(r))
  const durCv = std(nums.map(r => r.seconds)) / mean(nums.map(r => r.seconds))
  const numPitch = std(nums.map(r => semitones(r.pitchHz, mean(nums.map(x => x.pitchHz)))))
  const c5 = { pass: nums.length === 20 && durCv <= 0.35 && numPitch <= 2, matched: `${nums.length}/20`, durationMean: +mean(nums.map(r => r.seconds)).toFixed(3), durationCv: +durCv.toFixed(3), pitchStdSemitones: +numPitch.toFixed(2), loudnessStdDb: +std(nums.map(r => r.loudnessDb)).toFixed(2), concatSeconds: +nums.reduce((t, r) => t + r.seconds, 0).toFixed(2), rule: '20개 모두 일치 · 길이 변동계수 ≤0.35 · 음높이 표준편차 ≤2반음', decision: '낱개를 이어 세지 않는다 — 이어 세기는 countClip(「One, two, three…」 한 클립, voice-rules.mjs)' }
  const het = by(r => r.check === 6)
  const c6 = { pass: het.every(ok) && !het.some(r => r.leak), matched: `${het.filter(ok).length}/${het.length}`, leaks: het.filter(r => r.leak).map(r => r.id), note: '받아 적기는 철자만 본다 — 어느 소리로 읽었는지는 사람 듣기', rule: '10문장 받아 적기 일치·지시 노출 없음' }
  const qs = by(r => r.check === 'base' && r.question && ok(r) && riseApplies(r.text))
  const rises = qs.map(r => ({ id: r.id, rise: r.rise }))
  const storyQ = rises.filter(r => r.id.startsWith('story')), clearQ = rises.filter(r => r.id.startsWith('clear'))
  const rate = arr => arr.filter(r => r.rise >= 1).length / (arr.length || 1)
  const c7 = { pass: storyQ.length ? rate(storyQ) >= 0.8 : null, whExcluded: by(r => r.check === 'base' && r.question && !riseApplies(r.text)).length, storyRiseRate: +rate(storyQ).toFixed(2), clearRiseRate: +rate(clearQ).toFixed(2), medianRiseStory: +quantile(storyQ.map(r => r.rise), 0.5).toFixed(2), medianRiseClear: +quantile(clearQ.map(r => r.rise), 0.5).toFixed(2), detail: rises, rule: '예/아니오 질문만: 이야기 낭독 질문의 80% 이상에서 끝 300ms 중앙 음높이가 앞보다 ≥1반음 높다 (2026-12-16 결정: wh-질문은 상승 요구 없음)' }
  const clear = by(r => r.set === 'clear')
  const spw = clear.filter(ok).filter(r => speedApplies(r.text)).map(r => ({ id: r.id, spw: +(r.seconds / words(r.text).length).toFixed(3) }))
  const inRange = spw.filter(s => s.spw >= 0.25 && s.spw <= 0.9)
  const c8 = { pass: clear.every(ok) && inRange.length === spw.length, matched: `${clear.filter(ok).length}/${clear.length}`, secondsPerWord: { min: Math.min(...spw.map(s => s.spw)), median: quantile(spw.map(s => s.spw), 0.5), max: Math.max(...spw.map(s => s.spw)) }, outOfRange: spw.filter(s => !(s.spw >= 0.25 && s.spw <= 0.9)), singleWordExcluded: clear.filter(r => !speedApplies(r.text)).map(r => r.id), rule: '또렷한 낭독 전부 받아 적기 일치 · 낱말당 0.25~0.9초 (한 낱말 클립은 속도 판정에서 뺀다 — 2026-12-16 결정)' }
  const storyAll = by(r => r.set === 'story')
  const out = { 1: c1, 2: c2, 3: c3, 4: c4, 5: c5, 6: c6, 7: c7, 8: c8 }
  // 클립이 모자라면(한도로 못 만듦) 판정하지 않는다 — 미실행은 FAIL 도 PASS 도 아니다.
  const need = { 1: [r => (r.set === 'story' && r.speaker === 'narrator') || r.check === 1], 2: [r => r.check === 2], 3: [r => r.check === 3], 4: [r => r.set === 'story' && r.page <= 10], 5: [r => r.check === 5], 6: [r => r.check === 6], 7: [r => r.set === 'story' && r.question && riseApplies(r.text)], 8: [r => r.set === 'clear'] }
  for (const [k, [f]] of Object.entries(need)) {
    const all = by(f), have = all.filter(ok).length
    out[k].have = `${have}/${all.length}`
    out[k].status = !all.length ? 'NOT_APPLICABLE' : have < all.length ? 'INCOMPLETE' : out[k].pass ? 'PASS' : 'FAIL'
    if (have < all.length || !all.length) out[k].pass = null
  }
  out.storyTranscript = `${storyAll.filter(ok).length}/${storyAll.length}`
  return out
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(String(e.message ?? e).replace(/key=[^&\s]+/g, 'key=***')); process.exit(1) })
