// art-src/game/cutout/judge-symbol.mjs
// 17회차 — 섬 상징물 조각 30(assemble-symbol.mjs 결과)의 판정. judge-cutout.mjs 와 같은 흐름(prepare · gemini · ingest · decide).
//   prepare <set> <dir> : 기계 검사(30장 · 2048² · 청록 남음 · 반투명 번짐) + 완성·진행 띠·조각 모음 판 + 물음(req.json)
//   gemini  <set>       : Gemini 판정 → judge/gemini/symbol-<set>.json (열쇠는 --env-file 로만, 헤더로만)
//   ingest  <set>       : Claude 독립 하위 에이전트 답(_judgeq/<set>.ans.json) → judge/symbol-<set>.json
//   decide  <set>       : 기계 검사 + 두 판정 모두 pass · 같은 바이트면 PASS(both)
// 사용(art-src/game 에서): node cutout/judge-symbol.mjs <mode> <set id> [dir] [--ref F/prop-conch.png]
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const sharp = createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
const [mode, set, dirArg] = process.argv.slice(2)
const ri = process.argv.indexOf('--ref')
const REF = ri > 0 ? process.argv[ri + 1] : 'F/prop-conch.png'
const Q = path.join(HERE, '_wip', '_judgeq')
fs.mkdirSync(Q, { recursive: true })
const reqFile = path.join(Q, `${set}.req.json`)
const rel = (f) => path.relative(GAME, f).split(path.sep).join('/')
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')

export const QUESTIONS = {
  reads_as_symbol: '완성 그림(첨부 1)이 하나의 상징물로 읽히는가 — 부분 다섯이 서로 붙어 있고 허공에 떠 있는 조각이 없는가',
  progress_ok: '진행 띠(첨부 2: 6·12·18·24·30 조각)의 각 단계가 「짓는 중」으로 자연스러운가 — 중간 단계에서 조각이 떠 있거나 뒤 조각이 앞 조각을 이상하게 가리지 않는가',
  pieces_complete: '조각 모음 판(첨부 3)에 30 조각이 다 있고(레벨 5 × 유닛 6), 같은 레벨 조각끼리 차례(크기가 줄거나 늘어남 등)가 맞는가',
  joints_overlap: '이어지는 조각(쌓는 층·고리·마디)이 틈 없이 겹치는가',
  no_shadow_bg: '그림자·빛 번짐·바탕색(청록 포함)이 조각에 남아 있지 않은가(체크무늬가 조각 둘레까지 깨끗이 보임)',
  paper_style: '모든 조각이 첨부 4(같은 세계의 기준 그림)와 같은 종이 공예 결인가',
  no_text_human_logo: '글자·숫자·사람·상표·종(bell)이 없는가(조각 모음 판 이름표는 판정용이라 제외)',
  original: '다른 만화·게임·상표의 물건·캐릭터를 닮지 않았는가',
}
const B = { type: 'boolean' }
const schema = { type: 'object', required: ['verdict', 'checks', 'fix', 'note', 'seen'], properties: { verdict: { type: 'string', enum: ['pass', 'fail'] }, checks: { type: 'object', required: Object.keys(QUESTIONS), properties: Object.fromEntries(Object.keys(QUESTIONS).map((k) => [k, B])) }, fix: { type: 'string' }, note: { type: 'string' }, seen: { type: 'array', items: { type: 'string' } } } }

async function mech(dir, rig) {
  const out = { pieces: {}, problems: [] }
  if (rig.order.length !== 30) out.problems.push(`조각 수 ${rig.order.length}`)
  for (const f of rig.order) {
    const { data, info } = await sharp(path.join(dir, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    let cyan = 0, soft = 0, solid = 0
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]
      if (a > 200) solid++
      else if (a > 8) soft++
      if (a > 8 && Math.min(data[i + 1], data[i + 2]) - data[i] > 90) cyan++
    }
    const m = { size: [info.width, info.height], solid, soft_ratio: +(soft / Math.max(1, solid)).toFixed(3), cyan_px: cyan }
    out.pieces[f] = m
    if (m.size.join() !== '2048,2048') out.problems.push(`${f}: 캔버스 ${m.size}`)
    if (solid < 500) out.problems.push(`${f}: 거의 빈 조각`)
    if (m.soft_ratio > 0.15) out.problems.push(`${f}: 반투명 번짐 많음 ${m.soft_ratio}`)
    if (cyan > 50) out.problems.push(`${f}: 청록 남음 ${cyan}px`)
  }
  out.pass = out.problems.length === 0
  return out
}

async function contact(dir, rig, file) {
  const cell = 300, cols = 6, rows = 5
  const checker = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="${cell}"><defs><pattern id="c" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#ffffff"/><rect width="10" height="10" fill="#d0d0d0"/><rect x="10" y="10" width="10" height="10" fill="#d0d0d0"/></pattern></defs><rect width="${cell}" height="${cell}" fill="url(#c)"/></svg>`)).png().toBuffer()
  const comps = []
  for (const [i, f] of rig.order.entries()) {
    const x = (i % cols) * cell, y = Math.floor(i / cols) * cell
    const [l, t, w, h] = rig.pieces[f].box
    const L = Math.max(0, l), T = Math.max(0, t)
    const crop = await sharp(path.join(dir, f)).extract({ left: L, top: T, width: Math.min(w - (L - l), 2048 - L), height: Math.min(h - (T - t), 2048 - T) }).png().toBuffer()
    comps.push({ input: checker, left: x, top: y })
    // 같은 레벨은 같은 배율(가장 큰 조각이 칸에 맞게) — 칸마다 따로 맞추면 크기 차례가 사라진다
    const lv = rig.pieces[f].level
    const big = Math.max(...rig.order.filter((g) => rig.pieces[g].level === lv).map((g) => Math.max(rig.pieces[g].box[2] / (cell - 20), rig.pieces[g].box[3] / (cell - 50))))
    const rs = await sharp(crop).resize(Math.max(1, Math.round(w / big)), Math.max(1, Math.round(h / big)), { fit: 'fill' }).png().toBuffer()
    comps.push({ input: rs, left: x + 10, top: y + 8 })
    comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="32"><rect width="${cell}" height="32" fill="#222"/><text x="8" y="22" font-family="Arial" font-size="18" fill="#fff">${f.replace('.png', '')}</text></svg>`), left: x, top: y + cell - 32 })
  }
  await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: '#ffffff' } }).composite(comps).png().toFile(file)
}

if (mode === 'prepare') {
  const dir = path.resolve(dirArg)
  const rig = JSON.parse(fs.readFileSync(path.join(dir, 'rig.json'), 'utf8'))
  const m = await mech(dir, rig)
  const imgs = [path.join(Q, `${set}.a1.png`), path.join(Q, `${set}.a2.png`), path.join(Q, `${set}.a3.png`), path.join(GAME, REF)]
  await sharp(path.join(dir, '_assembled.png')).flatten({ background: '#e8e4dc' }).resize(1400).png().toFile(imgs[0])
  fs.copyFileSync(path.join(dir, '_progress.png'), imgs[1])
  await contact(dir, rig, imgs[2])
  const lines = Object.entries(QUESTIONS).map(([k, v]) => `- ${k}: ${v}`).join('\n')
  const prompt = `섬 상징물 조각 원화 판정(${rig.symbol} · 레벨 5 × 유닛 6 = 30 조각 · 유닛을 하나 마칠 때마다 조각 하나가 같은 캔버스의 제자리에 붙는다).\n설계: ${rig.design || ''}\n첨부: 1) 30 조각 완성 그림(회색 바탕은 판정용) 2) 진행 띠 6·12·18·24·30 조각 3) 조각 모음 판(체크무늬 = 투명, 이름표 u<레벨>-<유닛>은 판정용) 4) 같은 세계의 기준 그림.\n물음마다 참/거짓:\n${lines}\n하나라도 거짓이면 fail. fail 이면 fix 에 다시 그릴 조각이나 바꿀 배치를 영어로. seen 에 실제로 본 것을 적는다.`
  const req = { set, dir: rel(dir), images: imgs, prompt, mech: m, files: Object.fromEntries(rig.order.map((f) => [f, sha(path.join(dir, f))])) }
  fs.writeFileSync(reqFile, JSON.stringify(req, null, 2) + '\n')
  console.log(JSON.stringify({ req: rel(reqFile), mech_pass: m.pass, problems: m.problems }))
}

if (mode === 'gemini') {
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const MAIN = 'D:/workspace/Vocaflow-main-serving/scripts/play/gemini-judge/gemini.mjs'
  const { buildRequest, generate, imagePart, resolveModel, validate } = await import(pathToFileURL(MAIN).href)
  const parts = []
  for (const f of req.images) parts.push(imagePart(f, await sharp(f).flatten({ background: '#ffffff' }).resize({ width: 1536, height: 1536, fit: 'inside' }).jpeg({ quality: 90 }).toBuffer(), 'image/jpeg'))
  const key = process.env.GEMINI_API_KEY
  const model = await resolveModel({ key })
  const t0 = Date.now()
  const r = await generate({ key, model, body: buildRequest({ prompt: req.prompt + '\n(다른 판정자의 결과는 없다. 한국어 note · 영어 fix.)', images: parts, schema }) })
  const errs = validate(r.json, schema)
  if (errs.length) throw new Error(`출력 모양 어긋남: ${errs.slice(0, 3).join('; ')}`)
  const v = r.json
  const pass = Object.keys(QUESTIONS).every((k) => v.checks[k] === true)
  const out = { _meta: { judge: 'gemini (ai_review · 만들지 않은 판정 · 다른 판정 안 봄)', model, modelVersion: r.modelVersion, at: new Date().toISOString(), table: 'r17-symbol(8)', files: req.files, seconds: Math.round((Date.now() - t0) / 1000) }, ...v, verdict: pass ? 'pass' : 'fail' }
  fs.mkdirSync(path.join(GAME, 'judge/gemini'), { recursive: true })
  fs.writeFileSync(path.join(GAME, 'judge/gemini', `symbol-${set}.json`), JSON.stringify(out, null, 2) + '\n')
  console.log(JSON.stringify({ set, verdict: out.verdict, model, fix: v.fix, note: v.note }))
}

if (mode === 'codex') {
  // 17회차: 둘째 판정을 Codex 새 세션으로(Gemini 열쇠는 TTS 몫) → judge/codex/symbol-<set>.json
  const { codexJudge, writeCodex, JUDGE_LABEL } = await import('../codex-judge.mjs')
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const r = await codexJudge({ prompt: req.prompt, images: req.images, schema })
  const v = r.json
  const pass = Object.keys(QUESTIONS).every((k) => v.checks?.[k] === true)
  const out = { _meta: { judge: JUDGE_LABEL, model: r.model, at: new Date().toISOString(), table: 'r17-symbol(8)', files: req.files, seconds: r.seconds }, ...v, verdict: pass ? 'pass' : 'fail' }
  writeCodex(`symbol-${set}.json`, out)
  console.log(JSON.stringify({ set, verdict: out.verdict, fix: v.fix, note: v.note }))
}

if (mode === 'ingest') {
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const v = JSON.parse(fs.readFileSync(path.join(Q, `${set}.ans.json`), 'utf8'))
  const pass = Object.keys(QUESTIONS).every((k) => v.checks?.[k] === true)
  const out = { _meta: { judge: 'claude-subagent-independent (ai_review · 만들지 않은 판정 · 다른 판정 안 봄)', model: process.env.JUDGE_MODEL || 'claude-opus-5-5', at: new Date().toISOString(), table: 'r17-symbol(8)', files: req.files }, ...v, verdict: pass ? 'pass' : 'fail' }
  fs.writeFileSync(path.join(GAME, 'judge', `symbol-${set}.json`), JSON.stringify(out, null, 2) + '\n')
  console.log(JSON.stringify({ set, verdict: out.verdict, fix: v.fix }))
}

if (mode === 'decide') {
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const rd = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null)
  const c = rd(path.join(GAME, 'judge', `symbol-${set}.json`)), g = rd(path.join(GAME, 'judge/codex', `symbol-${set}.json`)) || rd(path.join(GAME, 'judge/gemini', `symbol-${set}.json`))
  const same = (j) => !!j && JSON.stringify(j._meta.files) === JSON.stringify(req.files)
  const pass = req.mech.pass && c?.verdict === 'pass' && g?.verdict === 'pass' && same(c) && same(g)
  console.log(JSON.stringify({ set, decision: pass ? 'PASS(both)' : 'FAIL', mech: req.mech.pass, claude: c?.verdict ?? null, second: g?.verdict ?? null, second_by: g?._meta?.judge?.split(' ')[0] ?? null, same_bytes: [same(c), same(g)] }))
}
