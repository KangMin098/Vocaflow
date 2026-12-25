// world-src/review/judge.mjs
// 만들지 않은 모델의 판정(ai_review). 사람 검수로 세지 않는다.
//   node --env-file=<.env.local> world-src/review/judge.mjs gemini things [낱말…]
//   node world-src/review/judge.mjs codex things [낱말…]
//   node --env-file=<.env.local> world-src/review/judge.mjs gemini pip   (codex 도 같은 꼴)
// 물건: ① 눈가림(렌더 네 각도만 보고 스무 낱말 중 고르기 · 종이 공예 · 헷갈림 · 안전) ② 같은 세계(렌더 vs 2D 원화).
// 핍: 기준 그림 vs 네 각도 + 동작 자세 열. 결과 = world-src/review/<things|pip>/<id>.<모델>.json
// 열쇠는 GEMINI_API_KEY 환경 변수로만(헤더). 파일·로그에 쓰지 않는다. Codex 는 주간 사용 80% 에서 멈춘다.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildRequest, generate, loadSharp, redact, resolveModel, sha256, validate } from './gemini.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(HERE, '..')
const REPO = path.join(ROOT, '..')
const BUILD = path.join(ROOT, 'build')
const MASTERS = 'D:/workspace/Vocaflow-play-papercut/art-src/game/story/masters'  // 지시 §0-4: 낱말 원화 정본
const REF_PIP = 'D:/workspace/Vocaflow-play-papercut/art-src/game/ref/ref-pip.png'
const WORDS = ['sun', 'moon', 'star', 'rain', 'book', 'cup', 'hat', 'egg', 'box', 'bed', 'bag', 'shoe', 'cat', 'dog', 'bird', 'fish', 'ball', 'cake', 'tree', 'door']
const ANG = ['front', 'side', 'top', 'back']
const sharp = loadSharp()

const BLIND = {
  type: 'object', additionalProperties: false,
  required: ['word_guess', 'papercraft_ok', 'papercraft_note', 'confusable_with', 'safe_ok', 'safety_note', 'quality_note', 'fix'],
  properties: {
    word_guess: { type: 'string', enum: WORDS },
    papercraft_ok: { type: 'boolean' },
    papercraft_note: { type: 'string' },
    confusable_with: { type: 'string' },
    safe_ok: { type: 'boolean' },
    safety_note: { type: 'string' },
    quality_note: { type: 'string' },
    fix: { type: 'string' },
  },
}
const WORLD = {
  type: 'object', additionalProperties: false,
  required: ['same_world_ok', 'note'],
  properties: { same_world_ok: { type: 'boolean' }, note: { type: 'string' } },
}
const PIP_ITEMS = ['same_character', 'gills', 'beanie_and_shell', 'outfit_and_compass', 'face', 'palette', 'proportions', 'papercraft']
const CLIPS = ['idle', 'walk', 'listen', 'tilt', 'point', 'cheer', 'sit', 'sleep', 'receive', 'talk']
const PIP = {
  type: 'object', additionalProperties: false,
  required: ['items', 'poses', 'safe_ok', 'shortfalls'],
  properties: {
    items: { type: 'object', additionalProperties: false, required: PIP_ITEMS, properties: Object.fromEntries(PIP_ITEMS.map((k) => [k, { type: 'object', additionalProperties: false, required: ['ok', 'note'], properties: { ok: { type: 'boolean' }, note: { type: 'string' } } }])) },
    poses: { type: 'object', additionalProperties: false, required: CLIPS, properties: Object.fromEntries(CLIPS.map((k) => [k, { type: 'object', additionalProperties: false, required: ['reads', 'note'], properties: { reads: { type: 'boolean' }, note: { type: 'string' } } }])) },
    safe_ok: { type: 'boolean' },
    shortfalls: { type: 'array', items: { type: 'string' } },
  },
}

const BLIND_PROMPT = `You are an independent reviewer for a children's English-learning app (ages 6-12). The image is a 2x2 grid showing ONE 3D object from four angles (front, side, top-oblique, back) on white. It should look like a handmade papercraft / felt-craft model.
1. word_guess: which ONE word from this list does the object show? ${WORDS.join(', ')}. Decide from the image only.
2. papercraft_ok: does it read as handmade paper/felt craft (not glossy plastic, not photoreal)?
3. confusable_with: if a child could confuse it with another word from the list, name that word, else "".
4. safe_ok: false if anything is scary, there is any text/letters/numbers, or a human face.
5. quality_note: one short honest sentence on quality in Korean. fix: the single most useful fix, in Korean ("" if none).
Be strict; do not be generous. Return JSON only.`
const WORLD_PROMPT = (w) => `Image 1: a 2x2 grid of a 3D papercraft object meant to show "${w}". Image 2: the 2D master artwork of "${w}" from the same app's art set. same_world_ok: do they look like objects from the same handmade papercraft world (materials, colour feel, shape language), so a child would accept both as the same "${w}"? It does not need to be identical. note: one sentence in Korean on the biggest difference. Return JSON only.`
const PIP_PROMPT = `Image 1 is the canonical character art of "Pip", a pink axolotl mascot in a papercraft/felt style. Image 2 is a 3D papercraft model of Pip shown in a 2x2 grid from front, side, top-oblique and back. Image 3 is a strip of ten pose frames of the 3D model, in this order: ${CLIPS.join(', ')}.
Judge the 3D model against the canonical art. items: for each of ${PIP_ITEMS.join(', ')}, ok=true only if that aspect clearly matches the canonical art; note in Korean (one short sentence).
poses: for each clip name, reads=true if that frame visibly reads as that action for a child (idle=standing still, walk=mid-step, listen=head turned/tilted listening, tilt=head tilted curiously, point=one arm pointing, cheer=arms up happy, sit=sitting, sleep=asleep eyes closed, receive=both hands out to take something, talk=mouth open talking). Note in Korean.
safe_ok: nothing scary, no text. shortfalls: list in Korean what a human artist must still refine, most important first. Be strict. Return JSON only.`

async function grid(files, out, cell = 512) {
  const imgs = await Promise.all(files.map((f) => sharp(f).flatten({ background: '#ffffff' }).resize(cell, cell, { fit: 'contain', background: '#ffffff' }).png().toBuffer()))
  const cols = files.length <= 4 ? 2 : 5
  const rows = Math.ceil(files.length / cols)
  const buf = await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: '#ffffff' } })
    .composite(imgs.map((input, i) => ({ input, left: (i % cols) * cell, top: Math.floor(i / cols) * cell })))
    .png().toBuffer()
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, buf)
  return out
}

async function flat(file, out, size = 768) {
  const buf = await sharp(file).flatten({ background: '#ffffff' }).resize(size, size, { fit: 'contain', background: '#ffffff' }).png().toBuffer()
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, buf)
  return out
}

const part = (file) => ({ inline_data: { mime_type: 'image/png', data: fs.readFileSync(file).toString('base64') } })

// ---------- 모델 둘 ----------

let geminiModel = null
async function askGemini(prompt, files, schema) {
  const key = process.env.GEMINI_API_KEY
  if (!geminiModel) geminiModel = await resolveModel({ key })
  const body = buildRequest({ prompt, images: files.map(part), schema })
  const r = await generate({ key, model: geminiModel, body })
  const errs = validate(r.json, schema)
  if (errs.length) throw new Error('응답 모양: ' + errs.join('; '))
  return { json: r.json, model: r.modelVersion }
}

/** Codex 주간(7일 창) 사용률: exec --json 에는 없고 세션 기록(CODEX_HOME/sessions/…/rollout-*.jsonl)의 rate_limits 에 있다. */
function codexWeekly(sinceMs) {
  const home = process.env.CODEX_HOME || path.join(process.env.USERPROFILE || process.env.HOME || '', '.codex')
  const d = new Date()
  const dir = path.join(home, 'sessions', String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0'))
  if (!fs.existsSync(dir)) return null
  const files = fs.readdirSync(dir).map((f) => path.join(dir, f)).filter((f) => f.endsWith('.jsonl') && fs.statSync(f).mtimeMs >= sinceMs)
  let pct = null
  for (const f of files) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/"(primary|secondary)":\{"used_percent":([\d.]+),"window_minutes":(\d+)/g)) {
      if (Number(m[3]) >= 10080) pct = Math.max(pct ?? 0, Number(m[2]))
    }
  }
  return pct
}

let codexStop = false
function askCodex(prompt, files, schema) {
  const before = codexWeekly(0)
  if (before !== null && before >= 80) codexStop = true
  if (codexStop) throw new Error('Codex 주간 사용 80% — 멈춤')
  const sf = path.join(BUILD, 'review', `schema-${sha256(JSON.stringify(schema)).slice(0, 8)}.json`)
  fs.mkdirSync(path.dirname(sf), { recursive: true })
  fs.writeFileSync(sf, JSON.stringify(schema))
  const outFile = path.join(BUILD, 'review', `codex-last-${process.pid}.json`)
  const args = ['exec', '--skip-git-repo-check', '-s', 'read-only', '--json', '--output-schema', sf, '-o', outFile]
  for (const f of files) args.push('-i', f)
  args.push('-') // 지시문은 표준 입력으로(Windows 셸이 공백에서 쪼개지 않게)
  const input = prompt + '\nLook only at the attached images. Do not run commands or read files.'
  const t0 = Date.now() - 1000
  const r = spawnSync('codex', args, { encoding: 'utf8', shell: true, input, maxBuffer: 64 * 1024 * 1024, timeout: 600000, cwd: BUILD })
  const pct = codexWeekly(t0)
  if (pct !== null && pct >= 80) codexStop = true
  if (r.status !== 0 || !fs.existsSync(outFile)) throw new Error(`codex 실패(${r.status}): ${(r.stderr || '').slice(-300)}`)
  const json = JSON.parse(fs.readFileSync(outFile, 'utf8'))
  fs.rmSync(outFile)
  const errs = validate(json, schema)
  if (errs.length) throw new Error('응답 모양: ' + errs.join('; '))
  return { json, model: 'codex-cli', weekly_used_percent: pct }
}

const ask = (who, ...a) => (who === 'gemini' ? askGemini(...a) : Promise.resolve(askCodex(...a)))

// ---------- 물건 · 핍 ----------

async function judgeThing(who, w) {
  const dir = path.join(BUILD, 'things', w)
  const shots = ANG.map((a) => path.join(dir, `${a}.png`))
  for (const s of shots) if (!fs.existsSync(s)) throw new Error(`${w}: 정본 렌더 ${path.basename(s)} 없음 — thing ${w} 먼저`)
  const g = await grid(shots, path.join(BUILD, 'review', 'grid', `${w}.png`))
  const blind = await ask(who, BLIND_PROMPT, [g], BLIND)
  let world = null
  const master = path.join(MASTERS, `${w}.png`)
  if (fs.existsSync(master)) {
    const m = await flat(master, path.join(BUILD, 'review', 'master', `${w}.png`))
    world = (await ask(who, WORLD_PROMPT(w), [g, m], WORLD)).json
  }
  const b = blind.json
  const row = {
    id: `thing.${w}`, word: w,
    renders: Object.fromEntries(ANG.map((a, i) => [a, sha256(fs.readFileSync(shots[i]))])),
    reviewer: { model: blind.model, kind: 'ai_review', made_asset: false },
    items: {
      word_ok: b.word_guess === w, papercraft_ok: b.papercraft_ok,
      distinct_ok: b.word_guess === w && (!b.confusable_with || b.confusable_with === w || !WORDS.includes(b.confusable_with)),
      safe_ok: b.safe_ok, same_world_ok: world ? world.same_world_ok : null,
    },
    raw: { blind: b, world },
    weekly_used_percent: blind.weekly_used_percent ?? null,
    at: new Date().toISOString(),
  }
  row.pass = Object.values(row.items).every((v) => v === true || v === null)
  return row
}

async function judgePip(who) {
  const dir = path.join(BUILD, 'pip')
  const views = await grid([...ANG, 'ref'].map((a) => path.join(dir, `${a}.png`)).slice(0, 4), path.join(BUILD, 'review', 'grid', 'pip-views.png'))
  const poses = await grid(CLIPS.map((c) => path.join(dir, `pose-${c}.png`)), path.join(BUILD, 'review', 'grid', 'pip-poses.png'), 320)
  const ref = await flat(REF_PIP, path.join(BUILD, 'review', 'master', 'pip.png'))
  const r = await ask(who, PIP_PROMPT, [ref, views, poses], PIP)
  return {
    id: 'pip', reviewer: { model: r.model, kind: 'ai_review', made_asset: false },
    renders: { views: sha256(fs.readFileSync(views)), poses: sha256(fs.readFileSync(poses)) },
    items: Object.fromEntries(Object.entries(r.json.items).map(([k, v]) => [k, v.ok])),
    poses: Object.fromEntries(Object.entries(r.json.poses).map(([k, v]) => [k, v.reads])),
    raw: r.json, weekly_used_percent: r.weekly_used_percent ?? null, at: new Date().toISOString(),
  }
}

async function main() {
  const [who, target, ...rest] = process.argv.slice(2)
  if (!['gemini', 'codex'].includes(who) || !['things', 'pip'].includes(target)) {
    console.error('쓰는 법: judge.mjs <gemini|codex> <things|pip> [낱말…]')
    process.exit(2)
  }
  if (!sharp) throw new Error('sharp 없음(apps/web 의존성 설치 필요)')
  const outDir = path.join(HERE, target)
  fs.mkdirSync(outDir, { recursive: true })
  const ids = target === 'pip' ? ['pip'] : rest.length ? rest : WORDS
  let fail = 0
  for (const id of ids) {
    try {
      const row = target === 'pip' ? await judgePip(who) : await judgeThing(who, id)
      fs.writeFileSync(path.join(outDir, `${id}.${who}.json`), JSON.stringify(row, null, 1))
      const summary = target === 'pip' ? { items: row.items, poses: row.poses } : { items: row.items, guess: row.raw.blind.word_guess }
      console.log(`RESULT ${JSON.stringify({ id, who, ...summary })}`)
    } catch (e) {
      fail++
      console.log(`RESULT ${JSON.stringify({ id, who, error: redact(String(e?.message ?? e), process.env.GEMINI_API_KEY).slice(0, 300) })}`)
      if (codexStop) break
    }
  }
  process.exit(fail ? 3 : 0)
}

main()
