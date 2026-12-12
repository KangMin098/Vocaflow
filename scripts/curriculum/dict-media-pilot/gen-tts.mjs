// scripts/curriculum/dict-media-pilot/gen-tts.mjs
// 파일럿: Edge TTS(키 없음·무료)로 30어 × (us, uk) 를 로컬 audio/ 에만 굽는다. DB·스토리지 쓰기 없음.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
const require = createRequire(new URL('../../../packages/video-factory/package.json', import.meta.url))
const { EdgeTTS } = require('@andresaya/edge-tts')
const HERE = import.meta.dirname
const WORDS = JSON.parse(fs.readFileSync(path.join(HERE, 'words.json'), 'utf8')).map((w) => w.word)
const VOICES = { us: 'en-US-AriaNeural', uk: 'en-GB-SoniaNeural' }
const out = { voices: VOICES, items: [], failed: [] }
const t0 = Date.now()
for (const w of WORDS) {
  for (const [acc, voice] of Object.entries(VOICES)) {
    const base = path.join(HERE, 'audio', `${w}.${acc}`)
    const t = Date.now()
    try {
      const tts = new EdgeTTS()
      await tts.synthesize(w, voice, { rate: '-10%' })
      await tts.toFile(base)
      const f = fs.existsSync(base + '.mp3') ? base + '.mp3' : base
      out.items.push({ word: w, accent: acc, file: path.relative(HERE, f).split(path.sep).join('/'), bytes: fs.statSync(f).size, ms: Date.now() - t })
    } catch (e) { out.failed.push({ word: w, accent: acc, error: String(e.message || e).slice(0, 120) }) }
  }
}
out.total_ms = Date.now() - t0
fs.writeFileSync(path.join(HERE, 'tts-result.json'), JSON.stringify(out, null, 1))
console.log(`ok=${out.items.length} failed=${out.failed.length} total_ms=${out.total_ms}`)
