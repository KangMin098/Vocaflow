// 탐색: Gemini Batch API 로 TTS 한 요청(낱말 셋)을 보내고 결과 소리를 받는다. 열쇠는 헤더로만, 출력에 쓰지 않는다.
import fs from 'node:fs'
import path from 'node:path'
const KEY = process.env.GEMINI_API_KEY
if (!KEY) throw new Error('열쇠 없음')
const API = 'https://generativelanguage.googleapis.com/v1beta'
const OUT = process.argv[2]
const H = { 'content-type': 'application/json', 'x-goog-api-key': KEY }
const clean = (s) => String(s).split(KEY).join('[KEY]').slice(0, 600)
const style = "Say this single English word once for a child learner, clearly and naturally, General American English, no extra words."
const speech = { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Sulafat' } } } }
const narr = "Warm, smiling picture-book narrator for a 7-year-old. General American English, a little slower than normal, crisp consonants, every word fully pronounced; delighted, not exaggerated, no baby talk."
const lines = ['The cat sat on the mat.', 'It was a sunny day.', 'Pip ran to the park.']
const reqs = [
  ['A/apple', { systemInstruction: { parts: [{ text: style }] }, contents: [{ parts: [{ text: 'apple' }] }], generationConfig: speech }],
  ['A/river', { systemInstruction: { parts: [{ text: style }] }, contents: [{ parts: [{ text: 'river' }] }], generationConfig: speech }],
  ['D/apple', { contents: [{ parts: [{ text: `Speak only the transcript below; do not read these directions. Voice direction: ${style}

TRANSCRIPT:
apple` }] }], generationConfig: speech }],
  ['A/narr3', { systemInstruction: { parts: [{ text: narr }] }, contents: [{ parts: [{ text: lines.join(' <long pause> ') }] }], generationConfig: speech }],
  ['D/narr3', { contents: [{ parts: [{ text: `Speak only the transcript below; do not read these directions. Voice direction: ${narr}

TRANSCRIPT:
${lines.join(' <long pause> ')}` }] }], generationConfig: speech }],
]
const body = { batch: { display_name: 'vf-tts-probe2-r18', input_config: { requests: { requests: reqs.map(([k, r]) => ({ request: r, metadata: { key: k } })) } } } }
const r = await fetch(`${API}/models/gemini-3.8-flash-tts:batchGenerateContent`, { method: 'POST', headers: H, body: JSON.stringify(body) })
const t = await r.text()
console.log('create', r.status, clean(t))
if (!r.ok) process.exit(1)
const name = JSON.parse(t).name
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'job.json'), JSON.stringify({ name, at: new Date().toISOString() }))
for (let i = 0; i < 120; i++) {
  await new Promise((s) => setTimeout(s, 30000))
  const g = await fetch(`${API}/${name}`, { headers: { 'x-goog-api-key': KEY } })
  const j = await g.json()
  const state = j.metadata?.state ?? j.state
  console.log('poll', i, g.status, state, j.done ?? '')
  if (j.done || /SUCCEEDED|FAILED|CANCELLED|EXPIRED/.test(String(state))) {
    const resp = j.response ?? j.metadata?.output ?? {}
    const inl = resp.inlinedResponses?.inlinedResponses ?? resp.inlinedResponses ?? []
    fs.writeFileSync(path.join(OUT, 'result-shape.json'), clean(JSON.stringify(j, (k, v) => (k === 'data' ? `<${String(v).length} b64>` : v), 1)))
    for (const x of Array.isArray(inl) ? inl : []) {
      const part = x.response?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)
      const key = x.metadata?.key ?? 'x'
      if (part) { fs.writeFileSync(path.join(OUT, key.replace('/', '_') + '.pcm'), Buffer.from(part.inlineData.data, 'base64')); console.log('audio', key, part.inlineData.mimeType, part.inlineData.data.length) }
      else console.log('no audio', key, clean(JSON.stringify(x).slice(0, 300)))
    }
    break
  }
}
