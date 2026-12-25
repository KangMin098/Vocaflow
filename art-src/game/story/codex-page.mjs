// art-src/game/story/codex-page.mjs
// 17회차 둘째 판정 — gemini-page.mjs 와 같은 판정표·같은 출력 모양을 Codex CLI 새 세션으로(Gemini 열쇠는 TTS 몫 · 2026-12-25 사용자 지시).
// 출력: judge/codex/story-<sid>-p<n>-r<k>.json. 같은 sha 로 이미 판정했으면 다시 부르지 않는다(재실행 안전).
// 사용(art-src/game 에서): node story/codex-page.mjs <id> <k>
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
import { codexJudge, JUDGE_LABEL } from '../codex-judge.mjs'

const [id, kArg] = process.argv.slice(2)
const k = Number(kArg)
if (!id || !k) throw new Error('사용: codex-page.mjs <id> <k>')
const req = JSON.parse(fs.readFileSync(path.join(GAME, 'story/_wip/_judgeq', `${id}-r${k}.req.json`), 'utf8'))
const attempt = req.images[0]
const sha = crypto.createHash('sha256').update(fs.readFileSync(attempt)).digest('hex')
const OUTDIR = path.join(GAME, 'judge', 'codex')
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

const r = await codexJudge({ prompt: req.prompt, images: req.images, schema })
const v = r.json
const model = r.model
const six = ['paper', 'match', 'pip', 'no-text', 'original', 'edges']
const ad = v.admin
const pass = six.every((x) => v.checks[x] === true) && v.checks.sentence === true && ad.match === true && ad.extra === false && ad.kid_ok === true && ad.consistent === true && ad.question_ok === true && ad.gaze_ok === true
const keyName = pass ? id : `${id}.r${k}`
const out = {
  [keyName]: { verdict: pass ? 'pass' : 'fail', checks: v.checks, admin: ad, count: v.count, fix: pass ? null : v.fix || null, note: v.note, seen: v.seen, gaze: v.gaze, judged_verdict: v.verdict },
  _meta: { judge: JUDGE_LABEL, model, at: new Date().toISOString(), table: 'r16-unified(seven+admin+gaze) · 쪽 판정과 같은 물음', image: path.relative(GAME, attempt).split(path.sep).join('/'), image_sha256: sha, seconds: r.seconds },
}
fs.mkdirSync(OUTDIR, { recursive: true })
fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify({ id, k, verdict: out[keyName].verdict, model, fix: out[keyName].fix, note: v.note }))
