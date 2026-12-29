// art-src/game/tools/gen.mjs
// Play 게임 그래픽 생성기 — OpenAI 이미지 API(gpt-image) 한 장씩 생성 + ledger 기록.
// 열쇠: 환경 OPENAI_API_KEY 또는 main-serving 루트 .env.vuda.local 의 OPENAI_API_KEY(값은 출력·기록하지 않는다).
// 사용:
//   node gen.mjs --id pip-pose-idle --out B/pip-pose-idle.png --prompt-file p.txt [--size 1024x1024] [--bg transparent|opaque]
//                [--quality high|medium|low] [--ref a.png --ref b.png] [--model gpt-image-1]
// 결과: 파일 저장 + stdout 한 줄 JSON(크기·소요·사용 토큰). ledger 기록은 ledger.mjs 가 맡는다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const API = 'https://api.openai.com/v1'

function readKey() {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY.trim()
  const envPath = 'D:/workspace/Vocaflow-main-serving/.env.vuda.local'
  if (!fs.existsSync(envPath)) return ''
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = /^OPENAI_API_KEY=(.*)$/.exec(line)
    if (m) return m[1].trim().replace(/^["']|["']$/g, '')
  }
  return ''
}

const argv = process.argv.slice(2)
const arg = (k, d) => {
  const i = argv.indexOf(`--${k}`)
  return i >= 0 ? argv[i + 1] : d
}
const args = (k) => argv.flatMap((v, i) => (v === `--${k}` ? [argv[i + 1]] : []))

const id = arg('id')
const out = arg('out')
const promptFile = arg('prompt-file')
const size = arg('size', '1024x1024')
const bg = arg('bg', 'opaque')
const quality = arg('quality', 'high')
const model = arg('model', 'gpt-image-1')
const refs = args('ref')
if (!id || !out || !promptFile) {
  console.error('필요: --id --out --prompt-file')
  process.exit(2)
}
const KEY = readKey()
if (!KEY) {
  console.error('OpenAI 열쇠 없음')
  process.exit(3)
}
const prompt = fs.readFileSync(path.resolve(promptFile), 'utf8')
const outPath = path.isAbsolute(out) ? out : path.join(GAME, out)
fs.mkdirSync(path.dirname(outPath), { recursive: true })

async function call() {
  const t0 = Date.now()
  let res
  if (refs.length === 0) {
    const body = { model, prompt, size, quality, n: 1 }
    if (bg === 'transparent') { body.background = 'transparent'; body.output_format = 'png' }
    res = await fetch(`${API}/images/generations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } else {
    const fd = new FormData()
    fd.append('model', model)
    fd.append('prompt', prompt)
    fd.append('size', size)
    fd.append('quality', quality)
    if (bg === 'transparent') { fd.append('background', 'transparent'); fd.append('output_format', 'png') }
    for (const r of refs) {
      const p = path.isAbsolute(r) ? r : path.join(GAME, r)
      fd.append('image[]', new Blob([fs.readFileSync(p)], { type: 'image/png' }), path.basename(p))
    }
    if (model === 'gpt-image-1') fd.append('input_fidelity', 'high')
    res = await fetch(`${API}/images/edits`, { method: 'POST', headers: { Authorization: `Bearer ${KEY}` }, body: fd })
  }
  const text = await res.text()
  if (!res.ok) {
    let msg = text.slice(0, 400)
    try { msg = JSON.parse(text).error?.message ?? msg } catch {}
    return { ok: false, status: res.status, error: msg, ms: Date.now() - t0 }
  }
  const j = JSON.parse(text)
  const b64 = j.data?.[0]?.b64_json
  if (!b64) return { ok: false, status: res.status, error: 'no image in response', ms: Date.now() - t0 }
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'))
  return { ok: true, ms: Date.now() - t0, usage: j.usage ?? null }
}

let r
for (let attempt = 0; attempt < 4; attempt++) {
  try {
    r = await call()
  } catch (e) {
    r = { ok: false, status: 0, error: String(e?.message ?? e) }
  }
  if (r.ok || ![0, 429, 500, 502, 503, 504].includes(r.status)) break
  await new Promise((s) => setTimeout(s, 15000 * (attempt + 1)))
}
console.log(JSON.stringify({ id, out: path.relative(GAME, outPath).replace(/\\/g, '/'), model, size, bg, quality, refs, ...r }))
process.exit(r.ok ? 0 : 1)
