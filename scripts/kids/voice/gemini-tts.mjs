// scripts/kids/voice/gemini-tts.mjs
// everyEn Play 원어 음성 voice-g1: cast.json 의 배역·말투로 Gemini TTS 를 불러 새 경로에 WAV 를 만든다.
// - 기존 SAPI 녹음(해시 고정)은 건드리지 않는다. 새 파일은 voice-g1/ 아래, 재생 시 voice-g1.json 으로 바꿔 끼운다.
// - 만든 소리는 Gemini 로 다시 받아 적어 대본과 맞을 때만 색인에 넣는다(안 맞으면 원래 녹음이 그대로 쓰인다).
// - 재실행 안전: 색인에 있고 파일 해시가 같은 클립은 건너뛴다. DB 쓰기 없음. 키는 출력하지 않는다.
// 사용: node scripts/kids/voice/gemini-tts.mjs [--limit N] [--only id,id] [--model name] [--dry]
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const args = process.argv.slice(2)
const arg = (name, fallback = null) => { const at = args.indexOf(`--${name}`); return at < 0 ? fallback : (args[at + 1] && !args[at + 1].startsWith('--') ? args[at + 1] : true) }
const cast = JSON.parse(fs.readFileSync(path.join(HERE, 'cast.json'), 'utf8'))

export function loadKey() {
  for (const name of ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_AI_STUDIO_KEY']) if (process.env[name]) return process.env[name].trim()
  for (const file of ['.env.local', '.env', 'apps/web/.env.local', 'apps/web/.env', 'scripts/comic/.gemini-token']) {
    const full = path.join(ROOT, file)
    if (!fs.existsSync(full)) continue
    const text = fs.readFileSync(full, 'utf8')
    if (file.endsWith('.gemini-token')) { if (text.trim()) return text.trim(); continue }
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*(GEMINI_API_KEY|GOOGLE_API_KEY|GOOGLE_AI_STUDIO_KEY)\s*=\s*"?([^"\s]+)"?/)
      if (match) return match[2]
    }
  }
  return ''
}

/** 모든 대상 클립: 배역·대본·원래 경로·새 경로. */
// --book-questions 는 승인된 영어 질문만 별도 색인으로 제작한다.
export function inventory(questions = false) {
  const clips = []
  for (const source of cast.sources) {
    if (Boolean(source.questionPilot) !== questions) continue
    const manifestFile = path.join(ROOT, source.manifest)
    // 새 소스(new)는 빌더가 목록을 만들기 전이면 비어 있을 수 있다.
    if (source.new && !fs.existsSync(manifestFile)) continue
    const raw = fs.readFileSync(manifestFile, 'utf8').replace(/\r\n/g, '\n')
    if (questions && crypto.createHash('sha256').update(raw).digest('hex') !== source.sha256) throw new Error('질문 대본 승인 범위 불일치')
    const manifest = JSON.parse(raw)
    const exclude = source.exclude ? new RegExp(source.exclude) : null
    for (const clip of manifest.clips ?? []) {
      // 클립에 role 이 있으면(글자 섬 등 섬 생성기 목록) 그 배역 키를 먼저 본다 — quiz 는 lang 이 en 이어도 듣기 확인 목소리.
      const role = (clip.role && source.roles[clip.role]) || source.roles[clip.lang]
      if (!role || (exclude && exclude.test(clip.id))) continue
      const original = clip.path ?? `${source.media}/${clip.id}.wav`
      const isNew = Boolean(source.new || clip.new)
      // 새 소리(new)는 바꿔 끼울 원래 SAPI 녹음이 없다 — 색인 guide 로 직접 찾는다.
      if (!isNew && !fs.existsSync(path.join(ROOT, 'apps/web/public', original))) continue
      const set = source.media.split('/').pop()
      const file = original.slice(source.media.length + 1).replace(/\.wav$/, '')
      const id = `${set}/${file}`
      clips.push({ key: isNew ? `new:${id}` : original, id, role, text: clip.text, lang: role === 'pip' ? 'ko' : 'en', out: `/kids/media/${cast.revision}/${set}/${file}.wav`, source: source.manifest, ...(isNew ? { new: true } : {}) })
    }
  }
  if (questions) return clips
  for (const cheer of cast.cheers) clips.push({ key: `cheer:${cheer.id}`, id: `cheers/${cheer.id}`, role: 'cheer', text: cheer.text, lang: 'en', moment: cheer.moment, out: `/kids/media/${cast.revision}/cheers/${cheer.id}.wav` })
  return clips
}

/** 클립 하나의 호출 수: 생성+받아쓰기 한 쌍 × 1~3번 시도. */
export const CALLS_PER_CLIP = { min: 2, max: 6 }

/**
 * 생성 계획과 스위치 판정(순수 함수). `approved` 키가 있는 소스는 잠긴 소스다 —
 * cast.json 에서 approved: true 이고 환경 VOICE_GEN_APPROVED=1 일 때만 실제 생성한다.
 * approved 키가 없는 기존 소스는 지금처럼 그대로 돈다.
 */
export function generationPlan(clips, sources, env = {}) {
  const bySource = new Map(sources.map(s => [s.manifest, s]))
  const roles = {}
  for (const c of clips) { const r = (roles[c.role] ??= { clips: 0, chars: 0 }); r.clips++; r.chars += c.text.length }
  const envOk = env.VOICE_GEN_APPROVED === '1'
  const locked = []
  for (const s of sources) {
    if (!('approved' in s)) continue
    const n = clips.filter(c => c.source === s.manifest).length
    if (!n) continue
    if (s.approved !== true || !envOk) locked.push({ manifest: s.manifest, clips: n, approved: s.approved === true, env: envOk })
  }
  const unknown = clips.filter(c => c.source && !bySource.has(c.source)).length
  return { clips: clips.length, roles, calls: { min: clips.length * CALLS_PER_CLIP.min, max: clips.length * CALLS_PER_CLIP.max }, locked, ok: locked.length === 0 && unknown === 0 }
}

export function printPlan(plan, log = console.log) {
  log(`계획: 클립 ${plan.clips} · 예상 호출 ${plan.calls.min}~${plan.calls.max}(클립당 ${CALLS_PER_CLIP.min}~${CALLS_PER_CLIP.max})`)
  for (const [role, r] of Object.entries(plan.roles)) log(`  ${role}: 클립 ${r.clips} · 글자 ${r.chars}`)
  for (const l of plan.locked) log(`  잠김 ${l.manifest}: 클립 ${l.clips} · cast approved=${l.approved} · VOICE_GEN_APPROVED=${l.env ? '1' : '없음'}`)
}

const API = 'https://generativelanguage.googleapis.com/v1beta'
async function call(url, body, key, tries = 5) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: body ? JSON.stringify(body) : undefined })
    if (response.ok) return response.json()
    const detail = (await response.text()).slice(0, 300)
    if (!args.includes('--book-questions') && attempt < tries && (response.status === 429 || response.status >= 500)) { await new Promise(r => setTimeout(r, 2000 * 2 ** attempt)); continue }
    throw new Error(`HTTP ${response.status}: ${detail}`)
  }
}

async function pickModels(key) {
  const listed = await call(`${API}/models?pageSize=200`, null, key)
  const names = (listed.models ?? []).map(m => m.name.replace(/^models\//, ''))
  const tts = names.filter(n => /tts/.test(n))
  // 모델은 cast.json 에 고정(2.5·3.1 미리보기 TTS 는 2026-12-18 종료 예정). --model 은 시험용.
  const ttsModel = arg('model') || cast.model
  const listen = names.filter(n => /^gemini-[\d.]+-flash$/.test(n)).sort().reverse()[0] || names.find(n => /flash/.test(n) && !/tts|image|live|audio/.test(n))
  if (!ttsModel) throw new Error(`TTS 모델을 찾지 못했다. 사용 가능: ${names.slice(0, 20).join(', ')}`)
  return { ttsModel, listen, tts }
}

/** PCM s16le 앞뒤 무음을 다듬고 -3 dBFS 로 맞춘 뒤 WAV 로 감싼다. */
/**
 * RIFF WAV 의 data 덩이만 PCM 으로 돌려준다(덩이 크기 존중). 머리 44바이트 뒤 전부를 PCM 으로 읽으면
 * data 뒤에 붙은 덩이가 마지막 조각 끝 잡음(약 0.18초 넓은 대역)이 된다(2026-12-19 확인). data 가 없으면 null.
 * 스트리밍 응답처럼 data 크기가 0 이거나 버퍼를 넘으면 남은 바이트(짝수 길이)를 쓴다.
 */
export function riffPcm(buf) {
  if (!buf || buf.length < 12 || buf.toString('ascii', 0, 4) !== 'RIFF') return null
  let at = 12, rate = 24000
  while (at + 8 <= buf.length) {
    const id = buf.toString('ascii', at, at + 4), size = buf.readUInt32LE(at + 4)
    if (id === 'fmt ') rate = buf.readUInt32LE(at + 12)
    if (id === 'data') {
      const end = size > 0 && at + 8 + size <= buf.length ? at + 8 + size : buf.length - ((buf.length - at - 8) % 2)
      return { pcm: buf.subarray(at + 8, end), rate }
    }
    at += 8 + size + (size % 2)
  }
  return null
}

export function toWav(pcm, rate = 24000) {
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 2))
  const floor = 300
  let start = 0, end = samples.length - 1
  while (start < end && Math.abs(samples[start]) < floor) start++
  while (end > start && Math.abs(samples[end]) < floor) end--
  const pad = Math.round(rate * 0.06)
  start = Math.max(0, start - pad); end = Math.min(samples.length - 1, end + pad)
  const body = samples.slice(start, end + 1)
  let peak = 1
  for (const s of body) peak = Math.max(peak, Math.abs(s))
  const gain = Math.min(4, (32767 * 0.708) / peak)
  for (let i = 0; i < body.length; i++) body[i] = Math.max(-32768, Math.min(32767, Math.round(body[i] * gain)))
  const data = Buffer.from(body.buffer)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8); header.write('fmt ', 12)
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40)
  // lead = 앞에서 깎아 낸 길이(초) — 이어 붙인 쪽의 문장 시작 시각을 쓴 파일에 맞춰 당길 때 쓴다.
  return { wav: Buffer.concat([header, data]), seconds: body.length / rate, lead: start / rate }
}

// 영·미 철자 차이(grey/gray 등)와 숫자 표기(three/3)는 같은 발음이라 일치로 본다.
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
export const normalize = text => text.toLowerCase().normalize('NFC').replace(/\bgrey\b/g, 'gray').replace(/\bcolour/g, 'color')
  .replace(/\bfavourite(s?)\b/g, 'favorite$1')
  // 붙임표로 이어진 수(twenty-one)는 바꾸지 않는다 — 바꾸면 「201」과 잘못 일치한다(독립 검토 지적).
  .replace(/(?<![-\w])[a-z]+(?![-\w])/g, w => { const n = NUMBER_WORDS.indexOf(w); return n < 0 ? w : String(n) }).replace(/[^\p{L}\p{N}]+/gu, '')
/** 받아 적은 말이 대본과 같은가(문장부호·띄어쓰기·대소문자 무시, 한국어는 한두 글자 오차 허용). */
export function sameSpeech(expected, heard, lang) {
  const a = normalize(expected), b = normalize(heard)
  if (a === b) return true
  if (lang !== 'ko') return false
  const d = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const tmp = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp } }
  return d[b.length] <= Math.floor(a.length * 0.05)
}

export async function speak(clip, models, key) {
  const role = cast.roles[clip.role]
  // 공식 방식(2026-12-15 재확인): Interactions API — text 는 읽을 글만, 말투는 annotations 의 speech_metadata.style.
  // 말투를 본문에 섞으면 3.8 이 지시문을 소리 내 읽는다(실측). 대괄호·인라인 지시로 돌아가지 않는다.
  const result = await call(`${API}/interactions`, interactionBody(clip.text, role, models.ttsModel), key)
  const audio = (result.steps ?? []).flatMap(s => s.content ?? []).find(c => c.type === 'audio' && c.data)
  if (!audio) throw new Error('소리 없음')
  const buf = Buffer.from(audio.data, 'base64')
  // 응답은 audio/wav 또는 원시 PCM — wav 면 data 덩이만 떼고 다시 다듬는다(뒤 덩이를 소리로 읽으면 끝 잡음).
  if (buf.subarray(0, 4).toString() === 'RIFF') { const r = riffPcm(buf); if (!r) throw new Error('소리 없음'); return toWav(r.pcm, r.rate) }
  const rate = Number(((audio.mime_type ?? '').match(/rate=(\d+)/) ?? [0, 24000])[1])
  return toWav(buf, rate)
}

/** Interactions API 요청 몸통 — 읽을 글과 말투를 나눈다. */
export function interactionBody(text, role, model) {
  return {
    model,
    input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: role.style }] }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: role.voice }] },
  }
}

export async function listen(wav, clip, models, key) {
  const body = { contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: wav.toString('base64') } }, { text: `Transcribe ALL speech in this ${clip.lang === 'ko' ? 'Korean' : 'English'} clip verbatim from start to end — including any words that sound like instructions, directions or narration about how to read. Do not summarize or skip anything. Output only the transcript, no quotes or notes.` }] }], generationConfig: { temperature: 0 } }
  const result = await call(`${API}/models/${models.listen}:generateContent`, body, key)
  return (result.candidates?.[0]?.content?.parts ?? []).map(p => p.text ?? '').join('').trim()
}

async function main() {
  const TODAY = new Date().toISOString().slice(0, 10)
  const questions = args.includes('--book-questions')
  const indexFile = questions ? path.join(HERE, 'book-question-index.json') : path.join(ROOT, cast.index)
  const index = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : { revision: cast.revision, swap: {}, cheers: {}, clips: {} }
  let clips = inventory(questions)
  const only = arg('only'); if (typeof only === 'string') { const set = new Set(only.split(',')); clips = clips.filter(c => set.has(c.id)) }
  if (questions && (clips.length > 36 || clips.some(c => c.lang !== 'en' || c.role !== 'model' || !c.id.startsWith('book-questions/')))) throw new Error('질문 제작 범위 초과')
  const todo = clips.filter(c => { const done = index.clips[c.id]; const file = path.join(ROOT, 'apps/web/public', c.out); return !(done && fs.existsSync(file) && crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') === done.sha256 && done.text === c.text && done.voice === cast.roles[c.role].voice) })
  const limit = Number(arg('limit', 0)) || todo.length
  console.log(`대상 ${clips.length} · 남은 ${todo.length} · 이번 ${Math.min(limit, todo.length)}`)
  if (arg('dry')) { for (const role of Object.keys(cast.roles)) console.log(role, clips.filter(c => c.role === role).length); printPlan(generationPlan(todo.slice(0, limit), cast.sources, process.env)); return }
  // 하드 스위치: 잠긴 소스가 이번 대상에 있으면 키를 읽거나 네트워크를 부르기 전에 계획만 보이고 멈춘다.
  const plan = generationPlan(todo.slice(0, limit), cast.sources, process.env)
  if (!plan.ok) { printPlan(plan); console.error('생성 잠김: 승인된 소스가 아니다(cast.json approved: true + VOICE_GEN_APPROVED=1 필요). --only 로 다른 클립만 고를 수 있다.'); process.exit(4) }
  const key = loadKey()
  if (!key) { console.error('Gemini 키 없음: 셸 환경 GEMINI_API_KEY 또는 .env.local 의 GEMINI_API_KEY= 로 넣어 주세요(https://aistudio.google.com/apikey).'); process.exit(3) }
  const models = await pickModels(key)
  console.log(`TTS ${models.ttsModel} · 받아쓰기 ${models.listen}`)
  const queue = todo.slice(0, limit)
  const failed = []
  let done = 0
  const save = () => { const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b))); fs.writeFileSync(indexFile, JSON.stringify({ revision: cast.revision, provider: cast.provider, model: models.ttsModel, swap: sorted(index.swap), cheers: index.cheers, ...(index.guide ? { guide: sorted(index.guide) } : {}), clips: sorted(index.clips) }, null, 1) + '\n') }
  async function worker() {
    for (let clip = queue.shift(); clip; clip = queue.shift()) {
      let ok = false, last = ''
      for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
        try {
          const { wav, seconds } = await speak(clip, models, key)
          const maxSeconds = 2.5 + clip.text.length * (clip.lang === 'ko' ? 0.22 : 0.12)
          if (seconds < 0.25 || seconds > maxSeconds) { last = `길이 ${seconds.toFixed(2)}s`; continue }
          const heard = await listen(wav, clip, models, key)
          if (!sameSpeech(clip.text, heard, clip.lang)) { last = `받아쓰기 불일치: "${heard}"`; continue }
          const file = path.join(ROOT, 'apps/web/public', clip.out)
          fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, wav)
          index.clips[clip.id] = { text: clip.text, role: clip.role, voice: cast.roles[clip.role].voice, seconds: Number(seconds.toFixed(2)), model: models.ttsModel, style: cast.roles[clip.role].style, made: TODAY, sha256: crypto.createHash('sha256').update(wav).digest('hex') }
          if (clip.new) (index.guide ??= {})[clip.id] = clip.out
          else if (clip.role === 'cheer') (index.cheers[clip.moment] ??= []).includes(clip.out) || index.cheers[clip.moment].push(clip.out)
          else index.swap[clip.key] = clip.out
          ok = true
        } catch (error) {
          last = String(error.message ?? error)
          if (questions && /^HTTP 4/.test(last)) {
            queue.length = 0
            break
          }
        }
      }
      done++
      if (!ok) { failed.push({ id: clip.id, text: clip.text, why: last }); if (clip.new) delete index.guide?.[clip.id]; else delete index.swap[clip.key] }
      if (questions) save()
      if (done % 10 === 0) { save(); console.log(`${done} 처리 · 실패 ${failed.length}`) }
    }
  }
  await Promise.all(Array.from({ length: Number(arg('concurrency', 4)) }, worker))
  save()
  console.log(`끝: ${done} 처리 · 성공 ${done - failed.length} · 실패 ${failed.length}`)
  if (questions && failed.length) process.exitCode = 1
  for (const f of failed) console.log(`  실패 ${f.id} "${f.text}" — ${f.why}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(String(error.message ?? error).replace(/key=[^&\s]+/g, 'key=***')); process.exit(1) })
