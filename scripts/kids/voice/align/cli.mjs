// scripts/kids/voice/align/cli.mjs
// 낱말 시각 맞춤 CLI. TTS 를 만들지 않는다(받아 적기 일반 모델만, TTS 한도 밖). DB 쓰기 없음. 대기열·장부는 읽기만.
//   measure : 기존 wav 견주기 — node scripts/kids/voice/align/cli.mjs measure [--dir scripts/kids/voice/checks/20261215] [--only id,id] [--limit 10] [--calls 20] [--no-model]
//             결과 → <dir>/align-measure.json (재실행 시 받아 적기 결과를 다시 쓴다 — 호출 없이 다시 판정하려면 --reuse)
//   ledger  : 장부 통과 줄의 낱말 시각 — node scripts/kids/voice/align/cli.mjs ledger [--calls 20] [--out scripts/kids/voice/queue/word-times.json]
//             이미 같은 sha256 으로 적힌 줄은 건너뛴다(재실행 안전). 기준 미달 줄은 reasons 만 남긴다(문장 불빛만).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { loadKey } from '../gemini-tts.mjs'
import { readWav } from '../tts-checks.mjs'
import { energyAlign, parseModelWords, gateLine, compareStarts, checkTimings, passingClips, tokenize, GATE } from './align.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../../..')
const API = 'https://generativelanguage.googleapis.com/v1beta'
const QUEUE_DIR = path.join(ROOT, 'scripts/kids/voice/queue')
export const MAX_CALLS = 20

export function wordTimePrompt(text) {
  return `This English audio clip reads exactly this text:\n"${text}"\nReturn ONLY a JSON array with one object per word of that text, in order: {"word": string, "start": seconds, "end": seconds}. Times are seconds from the start of the clip with millisecond precision (e.g. 1.234), measured from the audio itself. Do not merge, split, add or drop words; ignore punctuation.`
}

async function call(url, body, key) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: body ? JSON.stringify(body) : undefined })
    if (r.ok) return r.json()
    const detail = (await r.text()).slice(0, 200)
    if (attempt < 3 && (r.status === 429 || r.status >= 500)) { await new Promise((res) => setTimeout(res, 3000 * attempt)); continue }
    throw new Error(`HTTP ${r.status}: ${detail}`)
  }
}

async function pickListenModel(key) {
  const listed = await call(`${API}/models?pageSize=200`, null, key)
  const names = (listed.models ?? []).map((m) => m.name.replace(/^models\//, ''))
  return names.filter((n) => /^gemini-[\d.]+-flash$/.test(n)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0]
}

/** 받아 적기 모델에 낱말 시각을 묻는다. 호출 1회. */
export async function modelWords(wav, text, model, key) {
  const body = { contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: wav.toString('base64') } }, { text: wordTimePrompt(text) }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }
  const res = await call(`${API}/models/${model}:generateContent`, body, key)
  const raw = res.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  return { raw, usage: res.usageMetadata ?? null }
}

const arg = (argv, name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : null }
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')

async function budget(argv) {
  const calls = Math.min(MAX_CALLS, Number(arg(argv, 'calls') ?? MAX_CALLS))
  if (argv.includes('--no-model')) return { calls: 0 }
  const key = loadKey()
  if (!key) throw new Error('Gemini 키 없음 — --no-model 로 로컬만 돌릴 수 있다')
  return { calls, key, model: await pickListenModel(key) }
}

async function measure(argv) {
  const dir = path.resolve(ROOT, arg(argv, 'dir') ?? 'scripts/kids/voice/checks/20261215')
  const results = JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8'))
  const only = arg(argv, 'only')?.split(',')
  const limit = Number(arg(argv, 'limit') ?? 10)
  const outFile = path.join(dir, 'align-measure.json')
  const prev = argv.includes('--reuse') && fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : null
  const clips = results.clips.filter((c) => (only ? only.includes(c.id) : c.match && /^(clear|story)-/.test(c.id)) && fs.existsSync(path.join(dir, `${c.id}.wav`))).slice(0, limit)
  const b = prev ? { calls: 0 } : await budget(argv)
  let used = 0
  const rows = []
  for (const c of clips) {
    const buf = fs.readFileSync(path.join(dir, `${c.id}.wav`))
    const { samples, rate } = readWav(buf)
    const duration = samples.length / rate
    const energy = energyAlign(samples, rate, c.text)
    let modelRaw = prev?.rows?.find((r) => r.id === c.id)?.modelRaw ?? null
    if (!modelRaw && used < b.calls) { used++; modelRaw = (await modelWords(buf, c.text, b.model, b.key)).raw }
    const parsed = modelRaw ? parseModelWords(modelRaw, c.text) : { ok: false, reason: 'no_call', words: [] }
    const gate = gateLine({ text: c.text, duration, primary: parsed.ok ? parsed.words : null, check: energy })
    rows.push({ id: c.id, text: c.text, duration: Math.round(duration * 1000) / 1000, words: tokenize(c.text).length, modelOk: parsed.ok, modelReason: parsed.reason, modelChecks: parsed.ok ? checkTimings(parsed.words, c.text, duration) : null, agreement: parsed.ok ? compareStarts(parsed.words, energy, GATE.tol) : null, pass: gate.pass, reasons: gate.reasons, model: parsed.words, energy, modelRaw })
    console.log(`${c.id.padEnd(14)} 낱말 ${String(tokenize(c.text).length).padStart(2)} · 모델 ${parsed.ok ? 'ok' : parsed.reason} · 일치 ${gate.agreement ? `중간 ${gate.agreement.median}s 최대 ${gate.agreement.max}s 0.2초초과 ${(gate.agreement.over * 100).toFixed(0)}%` : '-'} · ${gate.pass ? '통과' : gate.reasons.join(',')}`)
  }
  const all = rows.filter((r) => r.agreement)
  const pooled = all.flatMap((r) => r.model.map((w, k) => Math.abs(w.start - r.energy[k].start)))
  pooled.sort((x, y) => x - y)
  const summary = { clips: rows.length, calls: used, model: b.model ?? prev?.summary?.model ?? null, modelParsed: rows.filter((r) => r.modelOk).length, pass: rows.filter((r) => r.pass).length, pooledWords: pooled.length, pooledMedian: pooled.length ? pooled[Math.floor(pooled.length / 2)] : null, pooledOver02: pooled.length ? pooled.filter((x) => x > 0.2).length / pooled.length : null }
  fs.writeFileSync(outFile, JSON.stringify({ made: new Date().toISOString().slice(0, 10), gate: GATE, summary, rows }, null, 1) + '\n')
  console.log(JSON.stringify(summary))
}

async function ledgerRun(argv) {
  const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d)
  const ledger = read(path.join(QUEUE_DIR, 'ledger.json'), null)
  const queue = read(path.join(QUEUE_DIR, 'queue.json'), null)
  const outFile = path.resolve(ROOT, arg(argv, 'out') ?? path.join(QUEUE_DIR, 'word-times.json'))
  if (!ledger) { console.log('장부(ledger.json) 없음 — 통과한 줄이 아직 없다. 쓰지 않음.'); return }
  const clips = passingClips(ledger, queue)
  const prev = read(outFile, { version: 1, lines: {} })
  const todo = clips.filter((c) => prev.lines[c.key]?.sha256 !== c.sha256)
  console.log(`통과 줄 ${clips.length} · 새로 맞출 줄 ${todo.length}`)
  const b = todo.length ? await budget(argv) : { calls: 0 }
  let used = 0
  for (const c of todo) {
    const file = path.join(ROOT, 'apps/web/public', c.out)
    if (!fs.existsSync(file)) { console.log(`  파일 없음 ${c.id}`); continue }
    const buf = fs.readFileSync(file)
    if (sha(buf) !== c.sha256) { console.log(`  sha 다름 ${c.id}`); continue }
    if (used >= b.calls) { console.log(`  호출 상한 ${b.calls} — 남은 줄은 다음 실행`); break }
    used++
    const { samples, rate } = readWav(buf)
    const duration = samples.length / rate
    const parsed = parseModelWords((await modelWords(buf, c.text, b.model, b.key)).raw, c.text)
    const gate = gateLine({ text: c.text, duration, primary: parsed.ok ? parsed.words : null, check: energyAlign(samples, rate, c.text) })
    prev.lines[c.key] = { id: c.id, out: c.out, sha256: c.sha256, text: c.text, method: 'gemini-words+energy-check', model: b.model, made: new Date().toISOString().slice(0, 10), pass: gate.pass, ...(gate.pass ? { words: gate.words } : { reasons: parsed.ok ? gate.reasons : [`model_${parsed.reason}`, ...gate.reasons] }), agreement: gate.agreement }
    fs.writeFileSync(outFile, JSON.stringify(prev, null, 1) + '\n')
  }
  console.log(`호출 ${used} · 기록 ${path.relative(ROOT, outFile)}`)
}

async function main(argv = process.argv.slice(2)) {
  if (argv[0] === 'measure') return measure(argv)
  if (argv[0] === 'ledger') return ledgerRun(argv)
  console.log('사용: measure | ledger (파일 머리 주석 참고)')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(String(e.message ?? e).replace(/key=[^&\s]+/g, 'key=***')); process.exit(1) })
