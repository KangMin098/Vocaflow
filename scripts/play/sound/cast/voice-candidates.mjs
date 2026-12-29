// scripts/play/sound/cast/voice-candidates.mjs
// 37차 20:00 ② 목소리 후보 — OpenAI 기본 목소리 전부로 같은 10줄을 gpt-4o-mini-tts 로 만들어 높이 · 빠르기 · 억양 폭 · 크기를 재고,
//   Realtime(gpt-realtime-2.1-mini)에 같은 이름이 있는지 한 줄씩 불러 본다(없거나 거절 = 2027-01-06 뒤 이어지지 않음 → 뺀다).
//   소리는 로컬 임시 폴더에만(Storage 올리지 않음 · 견본 단계 전 측정용). 복제·맞춤 목소리 없음.
// 실행(apps/web): node --env-file=<env> --tls-max-v1.2 ../../scripts/play/sound/cast/voice-candidates.mjs <tmpdir> <out.json>
import fs from 'node:fs'
import path from 'node:path'
import { speech, realtimeSpeak, wav } from '../openai-tts-lib.mjs'
import { measure, median, countWords } from '../voice-measure-lib.mjs'

const [tmp, out] = process.argv.slice(2)
const VOICES = ['alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'nova', 'onyx', 'sage', 'shimmer', 'verse', 'marin', 'cedar']
const LINES = ['apple', 'moon', 'friend', 'Look and tap.', 'Can you find the red ball?', 'The cat sits on the mat.', 'Pip runs to the big tree.',
  'Wow! The little bird can fly!', 'It is quiet in the forest at night.', 'Where did the rabbit go?']
const INSTR = 'Warm, friendly English for young children learning English. Clear and natural, a little slow, not exaggerated.'
fs.mkdirSync(tmp, { recursive: true })
const res = []
for (const v of VOICES) {
  const rows = []
  for (const [i, t] of LINES.entries()) {
    const f = path.join(tmp, `${v}-${i}.wav`)
    if (!fs.existsSync(f)) {
      const buf = await speech({ text: t, voice: v, model: 'gpt-4o-mini-tts', format: 'wav', instructions: INSTR })
      fs.writeFileSync(f, buf)
    }
    rows.push({ text: t, ...measure(f, countWords(t)) })
  }
  let realtime = null
  try {
    const r = await realtimeSpeak({ text: 'Look and tap.', voice: v, kind: 'sentence', instructions: INSTR })
    const f = path.join(tmp, `${v}-rt.wav`)
    fs.writeFileSync(f, wav(r.pcm))
    realtime = { ok: true, ...measure(f, 3) }
  } catch (e) { realtime = { ok: false, error: String(e.message ?? e).slice(0, 120) } }
  const sent = rows.filter((r) => countWords(r.text) >= 3)
  const s = { voice: v, pitch: median(rows.map((r) => r.pitch)), range_st: median(rows.map((r) => r.range_st)), wps_sent: median(sent.map((r) => r.wps)), pause: median(rows.flatMap((r) => r.pauses)), lufs: median(rows.map((r) => r.lufs)), realtime_ok: realtime.ok, realtime_pitch: realtime.pitch ?? null }
  res.push({ ...s, rows, realtime })
  console.log(JSON.stringify(s))
}
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-28 37차 20:00 ② 목소리 후보', instructions: INSTR, lines: LINES, voices: res }, null, 1) + '\n')
