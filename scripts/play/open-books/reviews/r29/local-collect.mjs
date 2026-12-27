// scripts/play/open-books/reviews/r29/local-collect.mjs
// 29차(12-27 18:30 조율 · Gemini 지출 상한) — 배치 결과를 거두되 받아 적기를 Gemini 밖(로컬 Whisper · transformers.js · onnxruntime CPU)으로.
// 검증은 main `run.mjs batchCollect → finishItem → judgePieces/verifyRequest` 그대로(크기·높이·받아 적기 대조 · 탈락은 고침 길).
// 배치 결과 내려받기(GET)는 생성 호출이 아니다. 오늘 날의 listen_stopped(Gemini 받아 적기 429 표시)는 이 실행 동안만 비우고 끝나면 되돌린다.
//   VOICE_GEN_APPROVED=1 node local-collect.mjs --asr-dir <transformers.js 설치 폴더> [--model onnx-community/whisper-small.en] [--max-items N]
// 쓰는 것: main queue.json · ledger.json · 통과 클립 WAV(장부 경로). 열쇠는 헤더로만.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const Q = 'D:/workspace/projects/vocaflow/main/scripts/kids/voice/queue'
const imp = (f) => import(pathToFileURL(path.join(Q, f)).href)
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const ASR_DIR = arg('asr-dir')
if (!ASR_DIR) throw new Error('--asr-dir 필요')
const MODEL = arg('model', 'onnx-community/whisper-small.en')
const req = createRequire(path.join(ASR_DIR, 'package.json'))
const tmod = await import(pathToFileURL(req.resolve('@huggingface/transformers')).href)
const { pipeline, env } = tmod.pipeline ? tmod : tmod.default
const wavefile = (await import(pathToFileURL(req.resolve('wavefile')).href)).default
env.cacheDir = path.join(ASR_DIR, 'models')
const asr = await pipeline('automatic-speech-recognition', MODEL, { device: 'cpu', dtype: 'q8' })
const LABEL = `${MODEL.split('/').pop()} (local · transformers.js 3.7.5 · onnxruntime cpu)`

const { loadConfig } = await imp('config.mjs')
const { acquireLock } = await imp('lock.mjs')
const { writeJsonFile, quotaDay, day, dailyLine } = await imp('queue.mjs')
const { batchCollect } = await imp('run.mjs')
const { cfg } = loadConfig()

const toText = async (b64) => {
  const w = new wavefile.WaveFile(Buffer.from(b64, 'base64'))
  w.toBitDepth('32f'); w.toSampleRate(16000)
  let s = w.getSamples()
  if (Array.isArray(s)) s = s[0]
  const r = await asr(Float32Array.from(s), { chunk_length_s: 30 })
  return String(r.text ?? '').trim()
}
let calls = 0
/** Gemini generate 자리: 소리 여럿이면 「1: …」 줄로(transcribePrompt 꼴), 하나면 글만(LISTEN_ONE 꼴). */
const listenImpl = async (parts) => {
  calls++
  const audios = parts.filter((p) => p.inlineData?.data)
  const prompt = parts.map((p) => p.text ?? '').join(' ')
  const texts = []
  for (const a of audios) texts.push(await toText(a.inlineData.data))
  const numbered = audios.length > 1 || /line|number|clip\s*1|1[:.)]/i.test(prompt)
  return numbered ? texts.map((t, i) => `${i + 1}: ${t}`).join('\n') : texts[0] ?? ''
}

const file = path.join(Q, 'queue.json'), lfile = path.join(Q, 'ledger.json')
const lock = acquireLock()
if (!lock.ok) { console.error(`다른 run 이 돌고 있다(pid ${lock.holder?.pid ?? '?'}) — 멈춤`); process.exit(5) }
try {
  const q = JSON.parse(fs.readFileSync(file, 'utf8')), ledger = JSON.parse(fs.readFileSync(lfile, 'utf8'))
  const qd = quotaDay(new Date(), cfg.reset_hour_kst)
  const d = day(q, qd)
  const keep = d.listen_stopped
  d.listen_stopped = null
  const save = () => { writeJsonFile(file, q); writeJsonFile(lfile, ledger) }
  try {
    const out = await batchCollect(q, ledger, cfg, { save, listenImpl, listenLabel: LABEL, maxItems: Number(arg('max-items', Infinity)) })
    console.log(JSON.stringify({ ...out, listen: LABEL, local_calls: calls }))
  } finally { d.listen_stopped = keep; d.local_listen = (d.local_listen ?? 0) + calls; save() }
  console.log(dailyLine(q, qd, cfg))
} finally { lock.release() }
