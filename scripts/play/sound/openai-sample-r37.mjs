// scripts/play/sound/openai-sample-r37.mjs
// 37차 ① 견본 20줄 — gpt-4o-mini-tts 목소리 넷 + Realtime(gpt-realtime-2.1-mini) 목소리 둘. 받아 적기로 글 맞춤.
// 실행: node --env-file=<env> sample-run.mjs <sample-20.json> <out 폴더> [--only-realtime] [--voices a,b]
import fs from 'node:fs'
import path from 'node:path'
import { speech, transcribe, textMatch, realtimeSpeak, wav, sha256 } from './openai-tts-lib.mjs'

const [src, out] = process.argv.slice(2)
const args = process.argv.slice(4)
const lines = JSON.parse(fs.readFileSync(src, 'utf8')).sample
const SPEECH_VOICES = ['marin', 'cedar', 'coral', 'sage']
const RT_VOICES = ['marin', 'cedar']
const jobs = []
if (!args.includes('--only-realtime')) for (const v of SPEECH_VOICES) for (const l of lines) jobs.push({ path: 'speech', voice: v, l })
if (!args.includes('--only-speech')) for (const v of RT_VOICES) for (const l of lines) jobs.push({ path: 'realtime', voice: v, l })
const results = []
let i = 0
async function worker() {
  while (i < jobs.length) {
    const j = jobs[i++]
    const dir = path.join(out, j.path === 'speech' ? `gpt-4o-mini-tts-${j.voice}` : `realtime-2.1-mini-${j.voice}`)
    fs.mkdirSync(dir, { recursive: true })
    const r = { path: j.path, voice: j.voice, id: j.l.id, kind: j.l.kind, text: j.l.text, text_sha: sha256(j.l.text) }
    try {
      let buf, file
      if (j.path === 'speech') { buf = await speech({ text: j.l.text, voice: j.voice, kind: j.l.kind }); file = `${j.l.id}.mp3` }
      else {
        const rt = await realtimeSpeak({ text: j.l.text, voice: j.voice, kind: j.l.kind })
        buf = wav(rt.pcm); file = `${j.l.id}.wav`
        r.rt_said = rt.said; r.rt_status = rt.status; r.rt_usage = rt.usage; r.seconds = Math.round((rt.pcm.length / 48000) * 100) / 100
      }
      fs.writeFileSync(path.join(dir, file), buf)
      r.file = path.relative(out, path.join(dir, file)).replace(/\\/g, '/')
      r.bytes = buf.length
      const heard = await transcribe(buf, file)
      r.heard = heard
      r.match = textMatch(j.l.text, heard)
    } catch (e) { r.error = String(e.message ?? e).slice(0, 300) }
    results.push(r)
    process.stdout.write(`${r.error ? 'E' : r.match.ok ? '.' : 'x'}`)
  }
}
await Promise.all(Array.from({ length: 6 }, worker))
results.sort((a, b) => (a.path + a.voice + a.id).localeCompare(b.path + b.voice + b.id))
const summary = {}
for (const r of results) {
  const k = `${r.path}/${r.voice}`
  summary[k] ??= { n: 0, ok: 0, err: 0, miss: [] }
  summary[k].n++
  if (r.error) summary[k].err++
  else if (r.match.ok) summary[k].ok++
  else summary[k].miss.push(`${r.id}: ${r.match.got}`)
}
const name = args.includes('--only-realtime') ? 'results-realtime.json' : args.includes('--only-speech') ? 'results-speech.json' : 'results.json'
fs.writeFileSync(path.join(out, name), JSON.stringify({ made: new Date().toISOString(), summary, results }, null, 1) + '\n')
console.log('\n' + JSON.stringify(summary, null, 1))
