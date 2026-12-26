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

// 받아 적기 판정 정규화(2026-12-19 실패 196 분석 N1·N2·N4 — scripts/kids/voice/queue/analysis/fail-20261219.json).
// 같은 소리를 다르게 적은 표기만 맞춘다: 축약형·둥근 따옴표(N1), 영·미 철자(N2), 늘인 글자·숫자 표기(N4).
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }
// N1 축약형 — 양쪽을 펼친다. 's 는 「is」가 확실한 대명사·의문사 뒤만(소유격 Mama's 는 그대로).
const CONTRACTIONS = [
  [/\blet's\b/g, 'let us'], [/\bwon't\b/g, 'will not'], [/\bcan't\b/g, 'can not'], [/\bshan't\b/g, 'shall not'],
  [/(?<=\p{L})n't\b/gu, ' not'], [/(?<=\p{L})'re\b/gu, ' are'], [/(?<=\p{L})'ll\b/gu, ' will'], [/(?<=\p{L})'ve\b/gu, ' have'], [/\bi'm\b/g, 'i am'],
  [/\b(it|that|what|where|who|there|here|he|she|how|when|why|this|everyone|everything|nothing|something|someone|somebody|nobody)'s\b/g, '$1 is'],
]
// N2 영·미 철자 — 영국 쪽을 미국 쪽으로. 낱말 머리에서만(hour·four·rise·promise 같은 낱말은 목록에 없어 그대로).
const SPELLINGS = [
  [/\bgrey/g, 'gray'], [/\bcos(y|ier|iest|ily|iness)\b/g, 'coz$1'], [/\bpyjama/g, 'pajama'], [/\baeroplane/g, 'airplane'], [/\btyre(s?)\b/g, 'tire$1'],
  [/\bjewell?ery\b/g, 'jewelry'], [/\bmould/g, 'mold'], [/\bmoustache/g, 'mustache'], [/\bplough/g, 'plow'], [/\bdoughnut/g, 'donut'], [/\bsceptic/g, 'skeptic'],
  [/\bcatalogue/g, 'catalog'], [/\bprogramme/g, 'program'], [/\bageing\b/g, 'aging'], [/\b(defen|offen|licen|preten)ce(s?)\b/g, '$1se$2'], [/\bpractis/g, 'practic'],
  [/\b(colo|flavo|neighbo|behavio|hono|humo|harbo|labo|favo|rumo|armo|vapo|odo|savo|parlo|endeavo|splendo|cando|clamo|glamo|rigo|tumo|vigo)ur/g, '$1r'],
  [/\b(cent|met|theat|lit|fib|calib|somb|spect|lust|kilomet|centimet|millimet|manoeuv)re(s?)\b/g, '$1er$2'],
  [/\b(travel|cancel|label|model|level|signal|fuel|quarrel|marvel|jewel|dial|tunnel|total|counsel|channel|shovel|snorkel|pedal|panel|rival|duel|equal)l(ed|ing|er|ers|ous)\b/g, '$1$2'],
  [/\b(real|organ|recogn|apolog|categor|memor|emphas|summar|minim|maxim|optim|critic|special|standard|personal|visual|civil|colon|familiar|final|harmon|hospital|immun|legal|mobil|modern|neutral|normal|public|social|symbol|sympath|util|agon|author|capital|character|fertil|global|ideal|magnet|material|moral|patron|polar|popular|stabil|steril|theor|tranquil|energ|fantas|item|terror|vandal|vocal|central|natural|motor|priorit)is(e|es|ed|ing|ation|ations|er|ers)\b/g, '$1iz$2'],
  [/\b(anal|paral|catal)ys(e|es|ed|ing)\b/g, '$1yz$2'],
]
const WORD_NUMBERS = new Map([...NUMBER_WORDS.map((w, i) => [w, String(i)]), ...Object.entries(TENS).map(([w, n]) => [w, String(n)])])
/** 정규화한 낱말 목록(소문자·표기 맞춤). normalize 는 이것을 붙인 것 — 띄어쓰기·문장부호는 비교하지 않는다. */
export function normalizeWords(text, opts = {}) {
  let t = String(text ?? '').toLowerCase().normalize('NFC').replace(/[‘’ʼ`´]/g, "'")
  for (const [re, to] of CONTRACTIONS) t = t.replace(re, to)
  for (const [re, to] of SPELLINGS) t = t.replace(re, to)
  // N4 늘인 글자: 같은 글자 셋 이상은 둘로(shhh→shh, hmmm→hmm), 「쉿」「흠」은 한 꼴로.
  t = t.replace(/(\p{L})\1{2,}/gu, '$1$1').replace(/\bs+h+\b/g, 'shh').replace(/\bh+m+\b/g, 'hmm')
  // N4 수: 붙임표·띄어 쓴 두 자리 수(twenty-one·twenty one)는 통째로 21 — 「201」과는 여전히 다르다.
  t = t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[-\s](one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) => String(TENS[a] + NUMBER_WORDS.indexOf(b)))
  // N5 셈 기호(2026-12-21 · 셈 그림책 「Snail + Fish」 「1 + 1 = 2」): 띄어 쓴 + = 는 소리 그대로 plus · equals.
  // 숫자에 붙여 쓴 기호(「1 +1 … =6」「1+1=2」 · 2026-12-23 8차 ①)도 띄어 쓴 것과 같다 — 숫자 옆의 + = 만 띄운다(「C++」 같은 글은 그대로).
  t = t.replace(/([+=])(?=\d)/g, '$1 ').replace(/(\d)([+=])/g, '$1 $2')
  t = t.replace(/(^|\s)\+(?=\s|$)/g, '$1plus').replace(/(^|\s)=(?=\s|$)/g, '$1equals')
  // N5 숫자와 그 수 낱말을 나란히 쓴 책 글(「0 Zero cats.」 「3 Three」)은 한 번으로도 두 번으로도 읽힌다.
  // opts.pairOnce 일 때만 「숫자 + 같은 값의 수 낱말」 짝을 숫자 하나로 — 대본 쪽에서만 쓴다(sameSpeech).
  // 수 낱말을 숫자로 바꾸기 전에 원래 글에서 짝을 찾는다 — 「two two」·「one, one」 처럼 수 낱말 되풀이는 짝이 아니다(2026-12-21 독립 검토 D-V1).
  if (opts.pairOnce) t = t.replace(/(?<![\w.])(\d+)[\s,.!?]+([a-z]+)(?![-\w])/g, (m, d, w) => (WORD_NUMBERS.get(w) === d ? d : m))
  // 홀로 선 수 낱말만 숫자로(someone·one-way 처럼 붙은 것은 그대로).
  t = t.replace(/(?<![-\w])[a-z]+(?![-\w])/g, (w) => WORD_NUMBERS.get(w) ?? w)
  return t.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
}
export const normalize = (text, opts) => normalizeWords(text, opts).join('')

/**
 * N3 고유명사 말뭉치: 대본(그 요청의 문장들)에서 문장 첫머리가 아닌 자리에 첫 글자 대문자로만 나오고
 * 소문자로는 한 번도 나오지 않는 낱말. 전부 대문자(WHEELS)·한 글자(I)·문장 첫머리 대문자는 셈에 넣지 않는다.
 * 반환 Set(소문자).
 */
export function properNouns(texts) {
  const cap = new Set(), low = new Set()
  for (const raw of texts ?? []) {
    const t = String(raw ?? '').normalize('NFC')
    for (const m of t.matchAll(/\p{L}+/gu)) {
      const w = m[0]
      if (/^\p{Ll}/u.test(w)) { low.add(w.toLowerCase()); continue }
      if (w.length < 2 || !/^\p{Lu}\p{Ll}/u.test(w)) continue
      const before = t.slice(0, m.index).replace(/\s+$/u, '')
      // 첫머리: 글 처음, 문장 끝(. ! ? …) 뒤, 따옴표·괄호·쌍점·줄표·붙임표·아포스트로피 바로 뒤.
      if (!before || /[.!?…:;"“”‘’'(\[—–-]$/u.test(before)) continue
      cap.add(w.toLowerCase())
    }
  }
  return new Set([...cap].filter((w) => !low.has(w)))
}

/**
 * 자음 뼈대: 모음·y·h 를 빼고 겹자음은 하나로(Saroeun→srn, Sarun→srn · Socheat→sct, Soji→sj).
 * 같은 소리 다른 철자 둘은 먼저 맞춘다(2026-12-20 실패 230): ph→f(Lirafi↔Lirophy) · e·i·y 앞 c→s(Selemeng↔Celeming).
 */
export const consonantSkeleton = (w) => String(w).replace(/ph/g, 'f').replace(/c(?=[eiy])/g, 's').replace(/[aeiouyh]/g, '').replace(/(.)\1+/g, '$1')

/**
 * 이름 낱말만 자음 뼈대로 견준다(N3). 대본 낱말을 이름 덩이(이어진 이름 낱말)와 글자 덩이로 나누고, 글자 덩이는
 * 받아 적은 글과 글자 그대로 같아야 한다. 이름 덩이 자리의 받아 적은 글은 뼈대가 같고 길이가 비슷해야 한다.
 */
function sameWithNames(expected, heardCompact, names) {
  const chunks = []
  for (const w of normalizeWords(expected)) {
    const kind = names.has(w) ? 'name' : 'lit'
    const last = chunks[chunks.length - 1]
    if (last && last.kind === kind) last.text += w
    else chunks.push({ kind, text: w })
  }
  if (!chunks.some((c) => c.kind === 'name')) return false
  const seen = new Set()
  const go = (ci, pos) => {
    if (ci === chunks.length) return pos === heardCompact.length
    const memo = `${ci}:${pos}`
    if (seen.has(memo)) return false
    seen.add(memo)
    const c = chunks[ci]
    if (c.kind === 'lit') return heardCompact.startsWith(c.text, pos) && go(ci + 1, pos + c.text.length)
    const want = consonantSkeleton(c.text)
    const slack = Math.max(2, Math.ceil(c.text.length / 3))
    for (let end = pos + 1; end <= heardCompact.length; end++) {
      const x = heardCompact.slice(pos, end)
      if (x.length > c.text.length + slack) break
      if (x.length < c.text.length - slack) continue
      const ok = want ? consonantSkeleton(x) === want : x === c.text
      if (ok && go(ci + 1, end)) return true
    }
    return false
  }
  return go(0, 0)
}

/**
 * 받아 적은 말이 대본과 같은가(문장부호·띄어쓰기·대소문자·축약형·영미 철자·늘인 글자·숫자 표기 무시, 한국어는 한두 글자 오차 허용).
 * opts.names(properNouns 결과)가 있으면 그 이름 낱말만 자음 뼈대로 견준다 — 일반 낱말은 그대로 엄격하다.
 */
export function sameSpeech(expected, heard, lang, opts = {}) {
  const a = normalize(expected), b = normalize(heard)
  if (a === b) return true
  // N5 대본의 「숫자 + 같은 수 낱말」 짝은 한 번 읽어도 같다(들은 말은 합치지 않는다 — 빠뜨린 되풀이 수는 그대로 걸린다).
  if (lang !== 'ko' && normalize(expected, { pairOnce: true }) === b) return true
  if (lang === 'ko') {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j)
    for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const tmp = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp } }
    return d[b.length] <= Math.floor(a.length * 0.05)
  }
  return opts.names?.size ? sameWithNames(expected, b, opts.names) : false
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
