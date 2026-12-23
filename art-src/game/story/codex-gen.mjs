// art-src/game/story/codex-gen.mjs
// 9회차 — 이야기 쪽 그림을 Codex CLI 내장 이미지 생성(image_generation 기능)으로 그리고(기본 경로, ChatGPT 웹은 예비),
// 작은 모델로 쪽 판정까지 이어 돌리는 실행기. 기준 그림 석 장·낱말 원화·같은 책 앞 쪽은 파일 경로(-i)로 넘기고,
// 프롬프트는 8회차와 같은 promptFor(공통 스타일 문단 + 쪽 문장 + 장면)를 그대로 쓴다.
// 사용(art-src/game 에서): node story/codex-gen.mjs <page id>[,<page id>...] [--conc 3] [--max 5]
//   쪽마다: 생성 → 판정(JUDGE_MODEL, 기본 gpt-6-luna) → 실패면 그 판정의 fix 를 붙여 다시(최대 --max 번).
// 기록: story/codex-runs.jsonl(시도마다 생성 시간·그림 크기·사용량 전후) · 판정은 judge/story-<sid>-p<n>-r<k>.json(judge.mjs).
// 한도: Codex 세션 기록의 rate_limits 로 사용량을 읽는다(/status 와 같은 값). 5시간 창이 보고되면 70% 이상에서,
//   주간 창은 경고 문구가 나오거나 75% 이상이면 새 생성을 멈춘다(진행 중 시도는 마친다). 계정·프로젝트 추가·크레딧 구매 없음.
// 재실행 안전: 이미 통과한 쪽·이미 있는 시도 그림은 건너뛰고 다음 번호부터 이어 간다.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { ALL_PAGES, pageId, refsFor, promptFor } from './story-prompts.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const CX = process.env.CODEX_HOME || path.join(process.env.USERPROFILE || '', '.codex')
const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d }
const ids = (argv.find((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--conc' && argv[argv.indexOf(a) - 1] !== '--max') || '').split(',').filter(Boolean)
const CONC = Number(opt('--conc', 1))
const MAX = Number(opt('--max', 5))
const JUDGE_MODEL = process.env.JUDGE_MODEL ?? 'gpt-6-luna'
const LOG = path.join(HERE, 'codex-runs.jsonl')
let stopReason = null

const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [])

/** 가장 최근 Codex 세션 기록의 마지막 rate_limits(= /status 사용량) */
export function usage(since = 0) {
  const files = walk(path.join(CX, 'sessions')).filter((f) => f.endsWith('.jsonl')).map((f) => ({ f, t: fs.statSync(f).mtimeMs })).filter((x) => x.t >= since).sort((a, b) => b.t - a.t)
  for (const { f } of files.slice(0, 5)) {
    const m = [...fs.readFileSync(f, 'utf8').matchAll(/"rate_limits":(\{"limit_id".*?"rate_limit_reached_type":[^}]*\})/g)].pop()
    if (m) { try { const r = JSON.parse(m[1]); return { primary: r.primary, secondary: r.secondary, plan: r.plan_type, reached: r.rate_limit_reached_type, session: path.basename(f) } } catch { /* 다음 파일 */ } }
  }
  return null
}
const pct = (u) => {
  const w = [u?.primary, u?.secondary].filter(Boolean)
  return { five: w.find((x) => x.window_minutes <= 300)?.used_percent ?? null, week: w.find((x) => x.window_minutes >= 10000)?.used_percent ?? null }
}
function limitCheck(u, text = '') {
  const { five, week } = pct(u)
  if (u?.reached) return `한도 도달(${u.reached})`
  if (five !== null && five >= 70) return `5시간 한도 ${five}% ≥ 70%`
  if (/weekly limit|usage limit|rate limit|한도/i.test(text)) return '사용 한도 경고 문구'
  if (week !== null && week >= 75) return `주간 한도 ${week}% ≥ 75%(경고 구간)`
  return null
}

function run(cmd, args, input) {
  return new Promise((resolve) => {
    const ch = spawn(cmd, args, { cwd: GAME, shell: true })
    let out = ''
    ch.stdout.on('data', (d) => { out += d })
    ch.stderr.on('data', (d) => { out += d })
    if (input !== undefined) { ch.stdin.write(input); ch.stdin.end() }
    ch.on('close', (code) => resolve({ code, out }))
  })
}

async function generate(p, k, fix) {
  const [sid, , n] = p
  const refs = refsFor(p)
  const rel = `story/${sid}/p${n}.r${k}.png`
  const names = refs.map((r, i) => `${i + 1}) ${path.basename(r)}`).join(', ')
  const prompt = `Use your built-in image generation tool exactly ONCE to create the picture described below. The attached images are the references, in this order: ${names}. Do not write code, do not run shell commands, do not create or edit any files yourself. After the image is generated, reply with the single word DONE.\n\n${promptFor(p, fix)}`
  const t0 = Date.now()
  const before = usage()
  const r = await run('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', GAME, ...refs.flatMap((f) => ['-i', path.join(GAME, f)]), '-'], prompt)
  const t1 = Date.now()
  // 생성 그림은 CODEX_HOME/generated_images/<세션>/ 에 남는다 — 이 시도가 시작된 뒤 생긴 가장 새 그림을 가져온다
  const imgs = walk(path.join(CX, 'generated_images')).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => ({ f, t: fs.statSync(f).mtimeMs })).filter((x) => x.t >= t0).sort((a, b) => b.t - a.t)
  const after = usage(t0)
  let saved = null
  if (imgs.length) {
    const sharp = (await import('node:module')).createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
    const meta = await sharp(imgs[0].f).metadata()
    await sharp(imgs[0].f).png().toFile(path.join(GAME, rel))
    saved = { rel, w: meta.width, h: meta.height, src: path.relative(CX, imgs[0].f), images_made: imgs.length }
  }
  const row = { at: new Date(t0).toISOString(), id: pageId(p), k, engine: 'codex-cli image_generation', gen_sec: +((t1 - t0) / 1000).toFixed(1), exit: r.code, saved, fix: fix || null, usage_before: pct(before), usage_after: pct(after), plan: after?.plan ?? before?.plan ?? null }
  fs.appendFileSync(LOG, JSON.stringify(row) + '\n')
  return { row, out: r.out, after }
}

const verdictOf = (sid, n, k) => { try { const d = JSON.parse(fs.readFileSync(path.join(GAME, 'judge', `story-${sid}-p${n}-r${k}.json`), 'utf8')); return Object.entries(d).find(([x]) => x !== '_meta')[1] } catch { return null } }

async function page(id) {
  const p = ALL_PAGES.find((x) => pageId(x) === id)
  if (!p) throw new Error(`없는 쪽: ${id}`)
  const [sid, , n] = p
  fs.mkdirSync(path.join(HERE, sid), { recursive: true })
  const t0 = Date.now()
  let fix = ''
  let k = 1
  const ks = walk(path.join(HERE, sid)).map((f) => path.basename(f).match(new RegExp(`^p${n}\\.r(\\d+)\\.png$`))).filter(Boolean).map((m) => Number(m[1]))
  const done = []
  for (const kk of ks.sort((a, b) => a - b)) { const v = verdictOf(sid, n, kk); if (v?.verdict === 'pass') return { id, skipped: 'already-passed' }; if (v) { fix = v.fix || ''; k = kk + 1; done.push(kk) } }
  // 같은 책 앞 쪽·새 원화가 아직 없으면(다른 줄에서 그리는 중) 생길 때까지 기다린다(최대 90분) — 없으면 이 쪽은 이번에 건너뛴다
  for (let w = 0; refsFor(p).some((f) => !fs.existsSync(path.join(GAME, f))); w++) {
    if (w >= 270 || stopReason) return { id, skipped: 'ref-missing', refs: refsFor(p).filter((f) => !fs.existsSync(path.join(GAME, f))) }
    await new Promise((r) => setTimeout(r, 20000))
  }
  const tries = []
  for (; k <= MAX; k++) {
    if (stopReason) return { id, stopped: stopReason, tries, sec: (Date.now() - t0) / 1000 }
    const rel = path.join(HERE, sid, `p${n}.r${k}.png`)
    if (!fs.existsSync(rel)) {
      const g = await generate(p, k, fix)
      const lc = limitCheck(g.after, g.out)
      if (lc) stopReason = lc
      if (!g.row.saved) { tries.push({ k, gen_sec: g.row.gen_sec, saved: false }); continue }
      tries.push({ k, gen_sec: g.row.gen_sec })
    }
    const tj = Date.now()
    const j = await run('node', ['story/judge.mjs', id, String(k)])
    const v = verdictOf(sid, n, k)
    tries[tries.length - 1] = { ...(tries[tries.length - 1] || { k }), judge_sec: +((Date.now() - tj) / 1000).toFixed(1), verdict: v?.verdict ?? `error ${j.code}`, checks: v?.checks ?? null }
    if (v?.verdict === 'pass') break
    fix = v?.fix || ''
  }
  return { id, tries, sec: +((Date.now() - t0) / 1000).toFixed(1), pass: tries.some((t) => t.verdict === 'pass') }
}

if (ids.length) {
  process.env.JUDGE_MODEL = JUDGE_MODEL
  const start = usage()
  console.log(JSON.stringify({ start_usage: pct(start), plan: start?.plan, judge_model: JUDGE_MODEL, conc: CONC }))
  const queue = [...ids]
  const results = []
  await Promise.all(Array.from({ length: CONC }, async () => { while (queue.length && !stopReason) { const id = queue.shift(); const r = await page(id); results.push(r); console.log(JSON.stringify(r)) } }))
  const end = usage()
  const summary = { start_usage: pct(start), end_usage: pct(end), stopped: stopReason, left: queue }
  console.log(JSON.stringify(summary))
  fs.appendFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), batch: ids, ...summary }) + '\n')
}
