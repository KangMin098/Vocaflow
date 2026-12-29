import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const { riffPcm } = await import(pathToFileURL('D:/workspace/Vocaflow-main-serving/scripts/kids/voice/gemini-tts.mjs').href)
const KEY = process.env.GEMINI_API_KEY
const dir = process.argv[2]
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.pcm'))) {
  const buf = fs.readFileSync(path.join(dir, f))
  const r = riffPcm(buf)
  const secs = r ? r.pcm.length / 2 / r.rate : buf.length / 48000
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent', { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify({ contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: buf.toString('base64') } }, { text: 'Transcribe ALL speech verbatim. Output only the transcript.' }] }], generationConfig: { temperature: 0 } }) })
  const j = await res.json()
  console.log(f, 'riff', !!r, 'rate', r?.rate, 'sec', secs.toFixed(2), 'heard:', (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text).join('').trim() || res.status)
}
