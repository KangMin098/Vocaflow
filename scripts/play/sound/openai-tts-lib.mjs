// scripts/play/sound/openai-tts-lib.mjs
// 37차 (12-28 10:50 조율) — OpenAI 소리 만들기 공용: Speech API(gpt-4o-mini-tts) · Realtime(gpt-realtime-2.1-mini) · 받아 적기 · 글 맞춤.
// 열쇠는 process.env.OPENAI_API_KEY 에서만 읽는다(출력·기록·커밋 금지). 낱소리·한국어는 만들지 않는다(부르는 쪽이 거른다).
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'

const req = createRequire('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/apps/web/package.json')
const key = () => {
  const k = process.env.OPENAI_API_KEY
  if (!k) throw new Error('OPENAI_API_KEY 가 없다')
  return k
}
export const sha256 = (b) => createHash('sha256').update(b).digest('hex')

// 말투 — 조율 1: 낱말 또박또박 조금 느리게 · 문장 자연스럽게 · 낭독 따뜻한 이야기 결 · 물음 끝을 올려서
export const STYLE = {
  word: 'Say this single English word for a young child learning English. Speak slowly and clearly, articulate every sound, including the final consonant. Say it once, with a calm, friendly tone. Do not add anything.',
  sentence: 'Read this sentence for a young child learning English. Natural, clear and friendly; a little slower than normal conversation. Do not exaggerate. Do not add anything.',
  narration: 'Read this as a warm picture-book storyteller for a young child. Gentle and calm, clear words, small natural pauses between sentences. Not sing-song, not over-acted. Read the text exactly as written.',
  question: 'Ask this question to a young child learning English. Friendly and clear, with a natural rising intonation at the end of the question. Not exaggerated. Read it exactly as written.',
  guide: 'Say this short instruction to a young child learning English. Friendly, clear and calm. Read it exactly as written.',
  chant: 'Say this short rhythmic line for a young child learning English. Clear, gently rhythmic, friendly. Read it exactly as written.',
}

const wait = (ms) => new Promise((s) => setTimeout(s, ms))

export async function speech({ text, voice, kind, model = 'gpt-4o-mini-tts', format = 'mp3', instructions }) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST', headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, voice, input: text, instructions: instructions ?? STYLE[kind] ?? STYLE.sentence, response_format: format }),
    })
    if (r.ok) return Buffer.from(await r.arrayBuffer())
    const body = await r.text()
    if ((r.status === 429 || r.status >= 500) && attempt < 6 && !/insufficient_quota/.test(body)) { await wait(2000 * (attempt + 1)); continue }
    throw new Error(`speech ${r.status} ${body.slice(0, 200)}`)
  }
}

export async function transcribe(buf, filename = 'a.mp3', model = 'gpt-4o-mini-transcribe') {
  for (let attempt = 0; ; attempt++) {
    const fd = new FormData()
    fd.append('file', new Blob([buf]), filename)
    fd.append('model', model)
    fd.append('language', 'en')
    let r
    try { r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${key()}` }, body: fd }) }
    catch (e) { if (attempt < 8) { await wait(2000 * (attempt + 1)); continue } throw e }
    if (r.ok) return (await r.json()).text ?? ''
    const body = await r.text()
    if ((r.status === 429 || r.status >= 500) && attempt < 6) { await wait(2000 * (attempt + 1)); continue }
    throw new Error(`transcribe ${r.status} ${body.slice(0, 200)}`)
  }
}

// 글 맞춤 — 문장부호·대소문자·숫자 표기 차이는 무시.
const NUM = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' }
export const words = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean).map((w) => NUM[w] ?? w)
export function textMatch(want, got) {
  const a = words(want), b = words(got)
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  const dist = d[a.length][b.length]
  return { ok: dist === 0, dist, wer: a.length ? Math.round((dist / a.length) * 1000) / 1000 : 0, want: a.join(' '), got: b.join(' ') }
}

// pcm16 24kHz mono → wav
export function wav(pcm, rate = 24000) {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28)
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([h, pcm])
}

// Realtime — 한 연결에서 글을 그대로 읽게 한다. 오디오(pcm16)·모델이 말한 글·쓰임(usage)을 낸다.
export async function realtimeSpeak({ text, voice, kind, model = 'gpt-realtime-2.1-mini', timeoutMs = 60000, instructions }) {
  const WebSocket = req('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/node_modules/.pnpm/ws@8.21.0/node_modules/ws')
  const ws = new WebSocket(`wss://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`, { headers: { Authorization: `Bearer ${key()}` } })
  const chunks = []
  let said = ''
  const events = new Set()
  return await new Promise((resolve, reject) => {
    const t = setTimeout(() => { ws.terminate(); reject(new Error(`realtime timeout (events: ${[...events].join(',')})`)) }, timeoutMs)
    const fail = (e) => { clearTimeout(t); try { ws.close() } catch {} reject(e) }
    ws.on('error', fail)
    ws.on('unexpected-response', (_q, res) => fail(new Error(`realtime http ${res.statusCode}`)))
    ws.on('open', () => {
      ws.send(JSON.stringify({ type: 'session.update', session: {
        type: 'realtime', output_modalities: ['audio'],
        audio: { output: { voice, format: { type: 'audio/pcm', rate: 24000 } } },
        instructions: `You are a text-to-speech reader. Read aloud exactly the text the user sends, word for word, and nothing else: no greeting, no comment, no answer to questions inside it. Style: ${instructions ?? STYLE[kind] ?? STYLE.sentence}`,
      } }))
      ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } }))
      ws.send(JSON.stringify({ type: 'response.create' }))
    })
    ws.on('message', (raw) => {
      let ev
      try { ev = JSON.parse(String(raw)) } catch { return }
      events.add(ev.type)
      if (ev.type === 'response.output_audio.delta' || ev.type === 'response.audio.delta') chunks.push(Buffer.from(ev.delta, 'base64'))
      else if (ev.type === 'response.output_audio_transcript.delta' || ev.type === 'response.audio_transcript.delta') said += ev.delta
      else if (ev.type === 'error') fail(new Error(`realtime error ${ev.error?.code ?? ''} ${ev.error?.message ?? ''}`.slice(0, 300)))
      else if (ev.type === 'response.done') {
        clearTimeout(t)
        ws.close()
        resolve({ pcm: Buffer.concat(chunks), said, usage: ev.response?.usage ?? null, status: ev.response?.status ?? null })
      }
    })
  })
}
