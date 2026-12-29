// art-src/game/cutout/judge-cutout.mjs
// 17회차 — 움직임용 조각 한 벌의 판정(PLAN.md §1 판정 · 게시판 요청 1 조건 아홉).
//   prepare <set> <dir> : 기계 검사(여백 · 청록 남음 · 반투명 번짐 · 얼굴 겹 크기·자리) + 조각 모음 판 + 물음(req.json)
//   gemini  <set>       : Gemini 판정 → judge/gemini/cutout-<set>.json (열쇠는 --env-file 로만, 헤더로만)
//   ingest  <set>       : Claude 독립 하위 에이전트 답(_judgeq/<set>.ans.json) → judge/cutout-<set>.json
//   decide  <set>       : 기계 검사 + 두 판정 모두 pass 면 PASS(both)
// 사용(art-src/game 에서): node cutout/judge-cutout.mjs <mode> <set id> [pieces dir]
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const sharp = createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
const [mode, set, dirArg] = process.argv.slice(2)
const Q = path.join(HERE, '_wip', '_judgeq')
fs.mkdirSync(Q, { recursive: true })
const reqFile = path.join(Q, `${set}.req.json`)
const rel = (f) => path.relative(GAME, f).split(path.sep).join('/')
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')

export const QUESTIONS = {
  same_character: '조립 그림(첨부 1·2)이 정본(마지막 첨부)과 같은 인물로 읽히는가 — 색·비율·비니·깃 여섯·나침반·반바지·꼬리',
  pieces_complete: '조각 모음 판(첨부 3)에 이름표대로 조각이 다 있고 각각 하나뿐이며 다른 조각이 섞여 있지 않은가',
  joints_round_overlap: '이음매 쪽 끝이 둥글고, 조립 그림에서 관절이 틈 없이 겹치는가(조각 사이로 바탕이 비치지 않음)',
  no_shadow_bg: '그림자·빛 번짐·받침·바탕색이 조각에 남아 있지 않은가(체크무늬가 조각 둘레까지 깨끗이 보임)',
  face_layers: '눈 뜸/감음, 입 닫음/엶이 같은 자리·같은 크기로 바뀌는가(첨부 1과 2의 얼굴 비교) · 정본 핍 얼굴과 같은 색·느낌인가',
  paper_style: '모든 조각이 정본과 같은 종이 공예 결(종이 섬유·얇은 가장자리)인가 · 한 조각만 다른 재질·광택이 아닌가',
  no_text_human_logo: '글자·숫자·사람·상표가 조각에 없는가(조각 모음 판의 이름표는 판정용으로 덧붙인 것이라 제외)',
  original: '다른 만화·게임·상표 캐릭터와 닮지 않았는가',
}

async function mech(dir, rig) {
  const out = { pieces: {}, problems: [] }
  for (const [name, p] of Object.entries(rig.parts)) {
    const f = path.join(dir, p.file)
    const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const { width: w, height: h } = info
    let x0 = w, y0 = h, x1 = -1, y1 = -1, cyan = 0, soft = 0, solid = 0, sx = 0, sy = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, a = data[i + 3]
      if (a > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
      if (a > 200) { solid++; sx += x; sy += y }
      else if (a > 8) soft++
      if (a > 8 && Math.min(data[i + 1], data[i + 2]) - data[i] > 90) cyan++
    }
    const m = { size: [w, h], margin: [x0 / w, y0 / h, (w - 1 - x1) / w, (h - 1 - y1) / h].map((v) => +v.toFixed(3)), soft_ratio: +(soft / Math.max(1, solid)).toFixed(3), cyan_px: cyan, centroid: [+(sx / Math.max(1, solid) / w).toFixed(4), +(sy / Math.max(1, solid) / h).toFixed(4)] }
    out.pieces[name] = m
    const overlay = !!p.overlay_of
    if (!overlay && m.margin.some((v) => v < 0.05)) out.problems.push(`${name}: 여백 부족 ${m.margin}`)
    // 얼굴 겹은 가는 선이라 가장자리 반투명 비율이 원래 높다 → 0.3
    if (m.soft_ratio > (overlay ? 0.3 : 0.12)) out.problems.push(`${name}: 반투명 번짐 많음 ${m.soft_ratio}`)
    if (m.cyan_px > 50) out.problems.push(`${name}: 청록 남음 ${m.cyan_px}px`)
  }
  for (const [a, b] of [['eyes-open', 'eyes-closed'], ['mouth-closed', 'mouth-open']]) {
    const A = out.pieces[a], B = out.pieces[b], H = out.pieces.head
    if (!A || !B) { out.problems.push(`${a}/${b} 없음`); continue }
    if (A.size.join() !== B.size.join() || A.size.join() !== H.size.join()) out.problems.push(`${a}/${b}: 캔버스 크기가 머리와 다름`)
    if (Math.abs(A.centroid[0] - B.centroid[0]) > 0.01) out.problems.push(`${a}/${b}: 가로 자리 어긋남`)
    if (Math.abs(A.centroid[1] - B.centroid[1]) > 0.03) out.problems.push(`${a}/${b}: 세로 자리 어긋남`)
  }
  out.pass = out.problems.length === 0
  return out
}

async function contact(dir, rig, file) {
  const names = Object.keys(rig.parts)
  const cell = 300, cols = 6, rows = Math.ceil(names.length / cols)
  const checker = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="${cell}"><defs><pattern id="c" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#ffffff"/><rect width="10" height="10" fill="#d0d0d0"/><rect x="10" y="10" width="10" height="10" fill="#d0d0d0"/></pattern></defs><rect width="${cell}" height="${cell}" fill="url(#c)"/></svg>`)
  const comps = []
  for (const [i, n] of names.entries()) {
    const x = (i % cols) * cell, y = Math.floor(i / cols) * cell
    comps.push({ input: await sharp(checker).png().toBuffer(), left: x, top: y })
    let img = sharp(path.join(dir, rig.parts[n].file))
    if (rig.parts[n].overlay_of) img = sharp(await sharp(path.join(dir, rig.parts.head.file)).composite([{ input: path.join(dir, rig.parts[n].file) }]).png().toBuffer())
    comps.push({ input: await img.resize(cell - 20, cell - 50, { fit: 'inside' }).png().toBuffer(), left: x + 10, top: y + 8 })
    comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cell}" height="32"><rect width="${cell}" height="32" fill="#222"/><text x="8" y="22" font-family="Arial" font-size="18" fill="#fff">${n}${rig.parts[n].overlay_of ? ' (on head)' : ''}</text></svg>`), left: x, top: y + cell - 32 })
  }
  await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: '#ffffff' } }).composite(comps).png().toFile(file)
}

const schema = (() => {
  const B = { type: 'boolean' }
  return { type: 'object', required: ['verdict', 'checks', 'fix', 'note', 'seen'], properties: { verdict: { type: 'string', enum: ['pass', 'fail'] }, checks: { type: 'object', required: Object.keys(QUESTIONS), properties: Object.fromEntries(Object.keys(QUESTIONS).map((k) => [k, B])) }, fix: { type: 'string' }, note: { type: 'string' }, seen: { type: 'array', items: { type: 'string' } } } }
})()

if (mode === 'prepare') {
  const dir = path.resolve(dirArg)
  const rig = JSON.parse(fs.readFileSync(path.join(dir, 'rig.json'), 'utf8'))
  const m = await mech(dir, rig)
  const view = async (f, out) => { await sharp(path.join(dir, f)).flatten({ background: '#e8e4dc' }).resize(1400).png().toFile(out); return out }
  const imgs = [await view('_assembled.png', path.join(Q, `${set}.a1.png`)), await view('_assembled-closed-open.png', path.join(Q, `${set}.a2.png`))]
  const cs = path.join(Q, `${set}.a3.png`)
  await contact(dir, rig, cs)
  imgs.push(cs, path.join(GAME, 'ref/ref-pip.png'))
  const prompt = `움직임용 조각 원화 판정(종이 공예 아홀로틀 PIP · 조각 ${Object.keys(rig.parts).length}개 · 조립하면 정본과 같은 인물이어야 한다).\n첨부: 1) 조립 그림(눈 뜸·입 닫음, 회색 바탕은 판정용) 2) 조립 그림(눈 감음·입 엶) 3) 조각 모음 판(체크무늬 = 투명, 이름표는 판정용) 4) 정본 PIP.\n물음마다 참/거짓:\n${Object.entries(QUESTIONS).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n하나라도 거짓이면 fail. fail 이면 fix 에 다시 그릴 조각과 고칠 점을 영어로. seen 에 실제로 본 것을 적는다.`
  const req = { set, dir: rel(dir), images: imgs, prompt, mech: m, files: Object.fromEntries(Object.values(rig.parts).map((p) => [p.file, sha(path.join(dir, p.file))])) }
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
  const r = await generate({ key, model, body: buildRequest({ prompt: `${req.prompt}\n(다른 판정자의 결과는 없다. 한국어 note · 영어 fix.)`, images: parts, schema }) })
  const errs = validate(r.json, schema)
  if (errs.length) throw new Error(`출력 모양 어긋남: ${errs.slice(0, 3).join('; ')}`)
  const v = r.json
  const pass = Object.keys(QUESTIONS).every((k) => v.checks[k] === true)
  const out = { _meta: { judge: 'gemini (ai_review · 만들지 않은 판정 · 다른 판정 안 봄)', model, modelVersion: r.modelVersion, at: new Date().toISOString(), table: 'r17-cutout(8)', files: req.files, seconds: Math.round((Date.now() - t0) / 1000) }, ...v, verdict: pass ? 'pass' : 'fail' }
  fs.mkdirSync(path.join(GAME, 'judge/gemini'), { recursive: true })
  fs.writeFileSync(path.join(GAME, 'judge/gemini', `cutout-${set}.json`), JSON.stringify(out, null, 2) + '\n')
  console.log(JSON.stringify({ set, verdict: out.verdict, model, fix: v.fix, note: v.note }))
}

if (mode === 'ingest') {
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const v = JSON.parse(fs.readFileSync(path.join(Q, `${set}.ans.json`), 'utf8'))
  const pass = Object.keys(QUESTIONS).every((k) => v.checks?.[k] === true)
  const out = { _meta: { judge: 'claude-subagent-independent (ai_review · 만들지 않은 판정 · 다른 판정 안 봄)', model: process.env.JUDGE_MODEL || 'claude-opus-5-5', at: new Date().toISOString(), table: 'r17-cutout(8)', files: req.files }, ...v, verdict: pass ? 'pass' : 'fail' }
  fs.writeFileSync(path.join(GAME, 'judge', `cutout-${set}.json`), JSON.stringify(out, null, 2) + '\n')
  console.log(JSON.stringify({ set, verdict: out.verdict, fix: v.fix }))
}

if (mode === 'decide') {
  const req = JSON.parse(fs.readFileSync(reqFile, 'utf8'))
  const rd = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null)
  const c = rd(path.join(GAME, 'judge', `cutout-${set}.json`)), g = rd(path.join(GAME, 'judge/gemini', `cutout-${set}.json`))
  const same = (j) => j && JSON.stringify(j._meta.files) === JSON.stringify(req.files)
  const pass = req.mech.pass && c?.verdict === 'pass' && g?.verdict === 'pass' && same(c) && same(g)
  console.log(JSON.stringify({ set, decision: pass ? 'PASS(both)' : 'FAIL', mech: req.mech.pass, claude: c?.verdict ?? null, gemini: g?.verdict ?? null, same_bytes: [same(c), same(g)] }))
}
