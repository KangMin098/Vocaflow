// art-src/game/cutout/judge-generic.mjs
// 17회차 — 물음표를 바꿔 쓰는 두 판정(친구 정본·친구 조각 등). judge-symbol.mjs 와 같은 흐름.
//   prepare <set> <spec.json> : spec { images:[판정 첨부 경로], prompt, questions:{키:물음}, files:[판정 대상 파일] } → req.json(파일 SHA 고정)
//   codex   <set>             : Codex 새 세션 → judge/codex/<prefix>-<set>.json (17회차 기본 · Gemini 열쇠는 TTS 몫)
//   gemini  <set>             : Gemini → judge/gemini/<prefix>-<set>.json (열쇠는 --env-file 로만, 헤더로만)
//   ingest  <set>             : Claude 독립 답(_judgeq/<set>.ans.json) → judge/<prefix>-<set>.json
//   decide  <set>             : 두 판정 pass · 같은 바이트면 PASS(both)
// 사용(art-src/game 에서): node cutout/judge-generic.mjs <mode> <set> [spec] — prefix 는 spec.prefix(기본 'cutout')
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const sharp = createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
const [mode, set, specArg] = process.argv.slice(2)
const Q = path.join(HERE, '_wip', '_judgeq')
fs.mkdirSync(Q, { recursive: true })
const reqFile = path.join(Q, `${set}.req.json`)
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const B = { type: 'boolean' }
const schemaFor = (qs) => ({ type: 'object', required: ['verdict', 'checks', 'fix', 'note', 'seen'], properties: { verdict: { type: 'string', enum: ['pass', 'fail'] }, checks: { type: 'object', required: Object.keys(qs), properties: Object.fromEntries(Object.keys(qs).map((k) => [k, B])) }, fix: { type: 'string' }, note: { type: 'string' }, seen: { type: 'array', items: { type: 'string' } } } })
const outName = (req) => `${req.prefix || 'cutout'}-${set}.json`

if (mode === 'prepare') {
  const spec = JSON.parse(fs.readFileSync(specArg, 'utf8'))
  const lines = Object.entries(spec.questions).map(([k, v]) => `- ${k}: ${v}`).join('\n')
  const prompt = `${spec.prompt}\n물음마다 참/거짓:\n${lines}\n하나라도 거짓이면 fail. fail 이면 fix 에 고칠 점을 영어로. seen 에 실제로 본 것을 적는다.`
  const req = { set, prefix: spec.prefix || 'cutout', images: spec.images.map((f) => path.resolve(GAME, f)), prompt, questions: spec.questions, files: Object.fromEntries(spec.files.map((f) => [f, sha(path.resolve(GAME, f))])) }
  fs.writeFileSync(reqFile, JSON.stringify(req, null, 2) + '\n')
  console.log(JSON.stringify({ req: path.relative(GAME, reqFile).split(path.sep).join('/'), files: spec.files.length }))
}

if (mode === 'gemini') {
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const MAIN = 'D:/workspace/Vocaflow-main-serving/scripts/play/gemini-judge/gemini.mjs'
  const { buildRequest, generate, imagePart, resolveModel, validate } = await import(pathToFileURL(MAIN).href)
  const parts = []
  for (const f of req.images) parts.push(imagePart(f, await sharp(f).flatten({ background: '#e8e4dc' }).resize({ width: 1536, height: 1536, fit: 'inside' }).jpeg({ quality: 90 }).toBuffer(), 'image/jpeg'))
  const schema = schemaFor(req.questions)
  const key = process.env.GEMINI_API_KEY
  const model = await resolveModel({ key })
  const t0 = Date.now()
  const r = await generate({ key, model, body: buildRequest({ prompt: req.prompt + '\n(다른 판정자의 결과는 없다. 한국어 note · 영어 fix.)', images: parts, schema }) })
  const errs = validate(r.json, schema)
  if (errs.length) throw new Error(`출력 모양 어긋남: ${errs.slice(0, 3).join('; ')}`)
  const v = r.json
  const pass = Object.keys(req.questions).every((k) => v.checks[k] === true)
  const out = { _meta: { judge: 'gemini (ai_review · 만들지 않은 판정 · 다른 판정 안 봄)', model, modelVersion: r.modelVersion, at: new Date().toISOString(), questions: Object.keys(req.questions), files: req.files, seconds: Math.round((Date.now() - t0) / 1000) }, ...v, verdict: pass ? 'pass' : 'fail' }
  fs.mkdirSync(path.join(GAME, 'judge/gemini'), { recursive: true })
  fs.writeFileSync(path.join(GAME, 'judge/gemini', outName(req)), JSON.stringify(out, null, 2) + '\n')
  console.log(JSON.stringify({ set, verdict: out.verdict, model, fix: v.fix, note: v.note }))
}

if (mode === 'codex') {
  // 17회차: 둘째 판정을 Codex 새 세션으로(Gemini 열쇠는 TTS 몫) → judge/codex/<prefix>-<set>.json
  const { codexJudge, writeCodex, JUDGE_LABEL } = await import('../codex-judge.mjs')
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const r = await codexJudge({ prompt: req.prompt, images: req.images, schema: schemaFor(req.questions) })
  const v = r.json
  const pass = Object.keys(req.questions).every((k) => v.checks?.[k] === true)
  const out = { _meta: { judge: JUDGE_LABEL, model: r.model, at: new Date().toISOString(), questions: Object.keys(req.questions), files: req.files, seconds: r.seconds }, ...v, verdict: pass ? 'pass' : 'fail' }
  writeCodex(outName(req), out)
  console.log(JSON.stringify({ set, verdict: out.verdict, fix: v.fix, note: v.note }))
}

if (mode === 'ingest') {
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const v = JSON.parse(fs.readFileSync(path.join(Q, `${set}.ans.json`), 'utf8'))
  const pass = Object.keys(req.questions).every((k) => v.checks?.[k] === true)
  const out = { _meta: { judge: 'claude-subagent-independent (ai_review · 만들지 않은 판정 · 다른 판정 안 봄)', model: process.env.JUDGE_MODEL || 'claude-opus-5-5', at: new Date().toISOString(), questions: Object.keys(req.questions), files: req.files }, ...v, verdict: pass ? 'pass' : 'fail' }
  fs.writeFileSync(path.join(GAME, 'judge', outName(req)), JSON.stringify(out, null, 2) + '\n')
  console.log(JSON.stringify({ set, verdict: out.verdict, fix: v.fix }))
}

if (mode === 'decide') {
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const rd = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null)
  const c = rd(path.join(GAME, 'judge', outName(req))), g = rd(path.join(GAME, 'judge/codex', outName(req))) || rd(path.join(GAME, 'judge/gemini', outName(req)))
  const same = (j) => !!j && JSON.stringify(j._meta.files) === JSON.stringify(req.files)
  const pass = c?.verdict === 'pass' && g?.verdict === 'pass' && same(c) && same(g)
  console.log(JSON.stringify({ set, decision: pass ? 'PASS(both)' : 'FAIL', claude: c?.verdict ?? null, second: g?.verdict ?? null, second_by: g?._meta?.judge?.split(' ')[0] ?? null, fix_c: c?.verdict === 'fail' ? c.fix : undefined, fix_2: g?.verdict === 'fail' ? g.fix : undefined, same_bytes: [same(c), same(g)] }))
}
