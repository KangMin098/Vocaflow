// art-src/game/story/gemini-page.mjs
// 15회차 둘째 판정 — 이야기 쪽 그림을 Gemini 로 본다(ai_review · 그림을 만들지 않은 모델 · 첫 판정을 보지 않음).
// 호출 층은 main 의 scripts/play/gemini-judge/gemini.mjs 를 그대로 쓴다(열쇠는 GEMINI_API_KEY 만 · 헤더로만 보냄 · 출력·파일에 안 남김).
// 판정표는 쪽 판정과 같은 것(judge.mjs prepare 가 쓴 _wip/_judgeq/<id>-r<k>.req.json 의 물음·첨부) — gemini-judge 의 art-intake 표는
// 낱말 카드용(style = 「검은 외곽선 없는 납작한 벡터」)이라 종이 공예 이야기 쪽(보완 3: 그림체 둘)에 쓰면 모든 쪽이 style 로 떨어진다.
// 출력: judge/gemini/story-<sid>-p<n>-r<k>.json — 쪽 판정과 같은 모양({ [id 또는 id.rK]: { verdict, checks, admin, fix, note, … }, _meta }).
//   그림 sha256 을 적는다. 같은 sha 로 이미 판정했으면 다시 부르지 않는다(재실행 안전).
// 사용(art-src/game 에서): node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local story/gemini-page.mjs <id> <k> [--model m]
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MAIN = 'D:/workspace/Vocaflow-main-serving/scripts/play/gemini-judge/gemini.mjs'
const { buildRequest, generate, imagePart, loadSharp, resolveModel, validate } = await import(pathToFileURL(MAIN).href)

const [id, kArg] = process.argv.slice(2)
const k = Number(kArg)
const mi = process.argv.indexOf('--model')
if (!id || !k) throw new Error('사용: gemini-page.mjs <id> <k>')
const req = JSON.parse(fs.readFileSync(path.join(GAME, 'story/_wip/_judgeq', `${id}-r${k}.req.json`), 'utf8'))
const attempt = req.images[0]
const sha = crypto.createHash('sha256').update(fs.readFileSync(attempt)).digest('hex')
const OUTDIR = path.join(GAME, 'judge', 'gemini')
const outFile = path.join(OUTDIR, `${id}-r${k}.json`)
if (fs.existsSync(outFile)) {
  const prev = JSON.parse(fs.readFileSync(outFile, 'utf8'))
  if (prev._meta?.image_sha256 === sha && String(prev._meta?.table || '').startsWith('r16')) { const v = Object.entries(prev).find(([x]) => x !== '_meta')[1]; console.log(JSON.stringify({ id, k, cached: true, verdict: v.verdict })); process.exit(0) }
}

const B = { type: 'boolean' }
const schema = {
  type: 'object',
  required: ['verdict', 'checks', 'admin', 'count', 'fix', 'note', 'seen', 'gaze'],
  properties: {
    verdict: { type: 'string', enum: ['pass', 'fail'] },
    checks: { type: 'object', required: ['paper', 'match', 'pip', 'no-text', 'original', 'edges', 'sentence'], properties: { paper: B, match: B, pip: B, 'no-text': B, original: B, edges: B, sentence: B } },
    admin: { type: 'object', required: ['match', 'extra', 'kid_ok', 'consistent', 'question_ok', 'gaze_ok'], properties: { match: B, extra: B, kid_ok: B, consistent: B, question_ok: B, gaze_ok: B } },
    gaze: { type: 'string' },
    count: { type: 'string' },
    fix: { type: 'string' },
    note: { type: 'string' },
    seen: { type: 'array', items: { type: 'string' } },
  },
}

// 첨부를 줄여 보낸다(긴 변 1024 · JPEG 90) — 원본 다섯 장은 인라인 한도(14MB)를 넘는다. 판정 대상 첫 장만 긴 변 1536.
const sharp = loadSharp()
if (!sharp) throw new Error('sharp 를 못 읽음')
const parts = []
for (const [i, f] of req.images.entries()) {
  const buf = await sharp(fs.readFileSync(f)).flatten({ background: '#ffffff' }).resize({ width: i === 0 ? 1536 : 1024, height: i === 0 ? 1536 : 1024, fit: 'inside' }).jpeg({ quality: 90 }).toBuffer()
  parts.push(imagePart(f, buf, 'image/jpeg'))
}
const prompt = `${req.prompt}\n\n(첨부 순서는 위 설명과 같다. 첫째 첨부가 판정할 그림이다. 다른 판정자의 결과는 없다. 한국어 note · 영어 fix.)`
const key = process.env.GEMINI_API_KEY
const model = await resolveModel({ key, model: mi > 0 ? process.argv[mi + 1] : undefined })
const t0 = Date.now()
const r = await generate({ key, model, body: buildRequest({ prompt, images: parts, schema }) })
const errs = validate(r.json, schema)
if (errs.length) throw new Error(`출력 모양 어긋남: ${errs.slice(0, 3).join('; ')}`)
const v = r.json
const six = ['paper', 'match', 'pip', 'no-text', 'original', 'edges']
const ad = v.admin
const pass = six.every((x) => v.checks[x] === true) && v.checks.sentence === true && ad.match === true && ad.extra === false && ad.kid_ok === true && ad.consistent === true && ad.question_ok === true && ad.gaze_ok === true
const keyName = pass ? id : `${id}.r${k}`
const out = {
  [keyName]: { verdict: pass ? 'pass' : 'fail', checks: v.checks, admin: ad, count: v.count, fix: pass ? null : v.fix || null, note: v.note, seen: v.seen, gaze: v.gaze, judged_verdict: v.verdict },
  _meta: { judge: 'gemini (ai_review · 만들지 않은 판정 · 첫 판정 안 봄)', model, modelVersion: r.modelVersion, at: new Date().toISOString(), table: 'r16-unified(seven+admin+gaze) · 쪽 판정과 같은 물음', image: path.relative(GAME, attempt).split(path.sep).join('/'), image_sha256: sha, seconds: Math.round((Date.now() - t0) / 1000), tokens: r.usage?.totalTokenCount ?? null },
}
fs.mkdirSync(OUTDIR, { recursive: true })
fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify({ id, k, verdict: out[keyName].verdict, model, fix: out[keyName].fix, note: v.note }))
